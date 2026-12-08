/* Classic scripts keep all model data available when the presentation opens from disk. */
(() => {
  'use strict';
  const factories = new Map(), instances = new Map(), geometryCache = new Map();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer, active, raf = 0, width = 0, height = 0, shownAt = 0, builtAt = 0, step = 0, previousStep = 0;
  let previousSample = 0;
  const metrics = { frames: 0, samples: [], lastScene: null };

  function parseSTL(name, base64) {
    if (geometryCache.has(name)) return geometryCache.get(name);
    const bytes = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    const count = view.getUint32(80, true);
    if (84 + 50 * count > bytes.length) throw new Error('Incomplete binary STL ' + name);
    const positions = new Float32Array(count * 9);
    for (let i = 0; i < count; i++) {
      const start = 84 + 50 * i + 12;
      for (let j = 0; j < 9; j++) positions[i * 9 + j] = view.getFloat32(start + 4 * j, true);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometryCache.set(name, geometry);
    return geometry;
  }

  function studio(scene) {
    const hemi = new THREE.HemisphereLight(0xfff2de, 0x34434b, .82);
    const key = new THREE.DirectionalLight(0xffdfbb, 1.42);
    key.position.set(-3, 6, 4);
    const rim = new THREE.DirectionalLight(0x98d4e1, .93);
    rim.position.set(4, 3, -5);
    scene.add(hemi, key, rim);
  }

  // Project the original socket instances onto the board texture. Even distant boards
  // retain their terminal pattern without rendering 830 tiny boxes per board.
  function board(options) {
    const bb = BREADBOARD.createBreadboard(options);
    const sockets = bb.group.children.find(o => o.isInstancedMesh);
    const top = bb.group.children.find(o => Array.isArray(o.material)).material.find(m => m.map).map;
    const ctx = top.image.getContext('2d');
    const {width,height} = ctx.canvas;
    const matrix = new THREE.Matrix4();
    ctx.fillStyle = '#5c5953';
    for(let i=0;i<sockets.count;i++) {
      sockets.getMatrixAt(i,matrix);
      const x = (matrix.elements[12]/BREADBOARD.BB_LEN+.5)*width;
      const y = (matrix.elements[14]/BREADBOARD.BB_WID+.5)*height;
      const size = 1.18*width/BREADBOARD.BB_LEN;
      ctx.fillRect(x-size/2,y-size/2,size,size);
    }
    top.needsUpdate = true;
    bb.group.remove(sockets);
    sockets.geometry.dispose(); sockets.material.dispose(); sockets.dispose();
    return bb;
  }
  // Move along the optical axis only as far as needed to keep the plinth in frame.
  function frameCorners(camera, corners, margin = .94) {
    camera.updateMatrixWorld();
    const projected = new THREE.Vector3();
    let retreat = 0;
    for (const point of corners) {
      const depth = -projected.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
      projected.copy(point).project(camera);
      const extent = Math.max(Math.abs(projected.x), Math.abs(projected.y)) / margin;
      retreat = Math.max(retreat, depth * (extent - 1));
    }
    if (retreat > 0) camera.translateZ(retreat);
  }
  const helpers = {
    board, frameCorners,
    parseSTL, studio,
    material: (color, roughness = .56, metalness = .12) => new THREE.MeshStandardMaterial({color, roughness, metalness}),
    invalidate: requestPaint
  };

  function getRenderer() {
    if (renderer) return renderer;
    renderer = new THREE.WebGLRenderer({alpha: true, antialias: true, powerPreference: 'high-performance'});
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const softwareGL = info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, softwareGL ? 1 : 2));
    renderer.setClearColor(0x18191b, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.domElement.className = 'scene-surface';
    renderer.domElement.setAttribute('aria-hidden','true');
    return renderer;
  }

  function resize(w,h,entering = false) {
    w = Math.max(1,Math.round(w)); h = Math.max(1,Math.round(h));
    if (w === width && h === height && !entering) return;
    if (w !== width || h !== height) renderer.setSize(w,h,false);
    width = w; height = h;
    active.camera.aspect = w/h;
    active.camera.updateProjectionMatrix();
    active.rig.resize?.(w,h);
    requestPaint();
  }
  const observer = new ResizeObserver(entries => {
    const entry = entries.find(e => e.target === active?.host);
    if (entry) resize(entry.contentRect.width,entry.contentRect.height);
  });

  function paint(now) {
    raf = 0;
    if (!active || document.hidden) return;
    active.frame = {step, previousStep, time: active.firstPaint ? 0 : Math.max(0,(now-shownAt)/1000),
      phase: active.firstPaint ? 0 : Math.max(0,(now-builtAt)/1000),
      reduced: motion.matches, width, height};
    const repeat = active.rig.update(active.frame);
    if(active.rig.shadowDirty){renderer.shadowMap.needsUpdate=true;active.rig.shadowDirty=false;}
    renderer.render(active.scene,active.camera);
    if (active.firstPaint) {
      // Shader upload may be slow on software GL. Start the assembly after its first visible frame.
      shownAt = builtAt = performance.now();
      active.firstPaint = false;
      if (!performance.getEntriesByName('deck-first-model').length) performance.mark('deck-first-model');
    }
    active.host.classList.add('scene-ready');
    metrics.frames++;
    if (previousSample) {
      const interval = now - previousSample;
      if (interval > 0 && interval < 1500) {
        metrics.samples.push(interval);
        if (metrics.samples.length > 180) metrics.samples.shift();
      }
    }
    previousSample = now;
    if (!motion.matches && repeat) requestPaint();
    else previousSample = 0;
  }

  function requestPaint() {
    if (!active || document.hidden) return;
    if (!raf) raf = requestAnimationFrame(paint);
  }

  function setSlide(slide, build) {
    const host = slide.querySelector('[data-scene]');
    const now = performance.now();
    if (!active || active.host !== host) {
      cancelAnimationFrame(raf); raf = 0;
      observer.disconnect();
      active?.rig.leave?.();
      if (active) active.host.classList.remove('scene-ready');
      active = null;
      renderer?.domElement.remove();
      if (!host || !factories.has(host.dataset.scene)) return;
      try {
        getRenderer();
        if (!instances.has(host)) {
          const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38,1,2,1400);
          studio(scene);
          const context = {THREE, scene, camera, host, helpers};
          const rig = factories.get(host.dataset.scene)(context);
          scene.traverse(object => {
            for (const m of [object.material].flat()) {
              if (m?.map?.isCanvasTexture) m.map.encoding = THREE.sRGBEncoding;
            }
          });
          instances.set(host,{...context,rig,firstPaint:true});
        }
        active = instances.get(host);
        host.prepend(renderer.domElement);
        active.rig.enter?.();
        const saved = active.frame;
        const activated = performance.now();
        shownAt = activated - (saved?.time || 0)*1000;
        builtAt = activated - (saved?.step===build ? saved.phase : 0)*1000;
        previousStep = saved?.step===build ? saved.previousStep : (saved?.step ?? build);
        step = build; previousSample = 0;
        if (saved && saved.step!==build) active.rig.changeStep?.();
        resize(host.clientWidth,host.clientHeight,true);
        observer.observe(host);
        metrics.lastScene = host.dataset.scene; metrics.samples = [];
      } catch (error) {
        host.classList.add('scene-fallback');
        console.error('Scene initialization failed',host.dataset.scene,error);
        return;
      }
    } else if (build !== step) {
      active.rig.changeStep?.();
      previousStep = step; step = build; builtAt = now; previousSample = 0;
    }
    requestPaint();
  }

  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf); raf = 0; previousSample = 0;
    if (!document.hidden && active) {
      const now = performance.now();
      shownAt = now - (active.frame?.time || 0)*1000;
      builtAt = now - (active.frame?.phase || 0)*1000;
      requestPaint();
    }
  });
  motion.addEventListener('change', requestPaint);
  window.EmberScenes = {
    register: (id,factory) => factories.set(id,factory), setSlide, helpers, metrics,
    get current() { return active; }, get renderer() { return renderer; }
  };
})();
