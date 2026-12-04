(() => {
  const T = THREE;
  T.ColorManagement.legacyMode = false;
  const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const lerp = T.MathUtils.lerp;
  const smooth = x => {
    const t = T.MathUtils.clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const mat = (color, roughness = .56, metalness = .12) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const box = (group, w, h, d, x, y, z, material) =>
    addMesh(group, new T.BoxGeometry(w, h, d), material, x, y, z);
  const cylinder = (group, top, bottom, h, x, y, z, material, segments = 24) =>
    addMesh(group, new T.CylinderGeometry(top, bottom, h, segments), material, x, y, z);
  function addMesh(group, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // Static meshes sharing a material can render in one draw call. Keep textured
  // multi-material meshes, glass, and explicitly animated children separate.
  function batchStatic(root, skip = new Set()) {
    const batches = new Map();
    root.updateMatrixWorld(true);
    const inverse = root.matrixWorld.clone().invert();
    root.traverse(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh || skip.has(mesh) || Array.isArray(mesh.material) || mesh.material.transparent) return;
      const matrix = inverse.clone().multiply(mesh.matrixWorld);
      if (matrix.determinant() < 0) return;
      const { position, normal, uv } = mesh.geometry.attributes;
      if (!position || !normal || !uv) return;
      const key = [mesh.material.id, mesh.castShadow, mesh.receiveShadow].join("/");
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push({ mesh, matrix });
    });
    for (const batch of batches.values()) {
      if (batch.length < 2) continue;
      const positions = [], normals = [], uvs = [];
      for (const { mesh, matrix } of batch) {
        const normalsMatrix = new T.Matrix3().getNormalMatrix(matrix);
        const { position, normal, uv } = mesh.geometry.attributes;
        const { index } = mesh.geometry;
        const p = v(), n = v();
        for (let i = 0; i < (index?.count ?? position.count); i++) {
          const j = index ? index.getX(i) : i;
          p.fromBufferAttribute(position, j).applyMatrix4(matrix);
          n.fromBufferAttribute(normal, j).applyNormalMatrix(normalsMatrix);
          positions.push(p.x, p.y, p.z);
          normals.push(n.x, n.y, n.z);
          uvs.push(uv.getX(j), uv.getY(j));
        }
        mesh.removeFromParent();
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
      const sample = batch[0].mesh;
      const mesh = addMesh(root, geometry, sample.material);
      mesh.castShadow = sample.castShadow;
      mesh.receiveShadow = sample.receiveShadow;
    }
  }

  function disposeTree(root) {
    const materials = new Set(), geometries = new Set(), textures = new Set();
    root.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) {
        for (const material of [object.material].flat()) materials.add(material);
      }
      object.shadow?.dispose();
      if (object.isInstancedMesh) object.dispose();
    });
    for (const material of materials) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      material.dispose();
    }
    for (const geometry of geometries) geometry.dispose();
    for (const map of textures) map.dispose();
  }

  function texture(width, height, paint) {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const context = canvas.getContext("2d");
    paint(context, width, height);
    const map = new T.CanvasTexture(canvas);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = 8;
    return { map, context };
  }

  function floorText(group, text, size, x, z, color, y = 3.1) {
    const { map } = texture(512, 128, (ctx, w, h) => {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.font = "700 64px monospace";
      ctx.fillText(text, w / 2, h / 2);
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(size, size / 4),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }

  function environment(renderer) {
    const { map } = texture(512, 256, (ctx, w, h) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, "#bccbde");
      gradient.addColorStop(.55, "#334558");
      gradient.addColorStop(1, "#1a212d");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      for (const [x, y, sx, sy, color] of [
        [144, 76, 100, 55, "#fff1dd"], [382, 99, 61, 42, "#b9d6ff"]
      ]) {
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 20;
        ctx.fillRect(x, y, sx, sy);
      }
    });
    map.mapping = T.EquirectangularReflectionMapping;
    const pmrem = new T.PMREMGenerator(renderer);
    const target = pmrem.fromEquirectangular(map);
    pmrem.dispose();
    map.dispose();
    return target;
  }

  function world(size, env) {
    const scene = new T.Scene();
    scene.environment = env;
    const ground = new T.Mesh(new T.PlaneGeometry(size * 18, size * 18), mat(0x152332, .91, .025));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -.8;
    ground.material.envMapIntensity = .22;
    ground.receiveShadow = true;
    scene.add(ground);
    const grid = new T.GridHelper(size * 4, 64, 0x516782, 0x354759);
    grid.material.transparent = true;
    grid.material.opacity = .32;
    grid.position.y = -.68;
    scene.add(grid);
    scene.add(new T.HemisphereLight(0xe6f1ff, 0x405776, 1.18));
    const key = new T.DirectionalLight(0xfff0df, 2.05);
    key.position.set(-size * .69, size * 1.08, size * .56);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -size * .75;
    key.shadow.camera.right = size * .75;
    key.shadow.camera.top = size * .75;
    key.shadow.camera.bottom = -size * .75;
    key.shadow.camera.near = size * .13;
    key.shadow.camera.far = size * 3;
    key.shadow.normalBias = size * .0014;
    key.shadow.bias = -.0002;
    key.shadow.radius = 2.5;
    scene.add(key);
    const rim = new T.DirectionalLight(0x8fc8ff, 1.1);
    rim.position.set(size, size * .63, -size);
    scene.add(rim);
    scene.fog = new T.FogExp2(0x162232, .00047 * 440 / size);
    scene.background = scene.fog.color;
    return { scene, ground, grid, key };
  }

  function theme(world, light) {
    world.ground.material.color.setHex(light ? 0xcbd9e7 : 0x152332);
    world.scene.fog?.color.setHex(light ? 0xd8e2ed : 0x162232);
    world.grid.material.opacity = light ? .19 : .34;
  }

  function cameraPose(target, offset, span, shift = 0) {
    return { target: v(...target), offset: v(...offset), span, shift };
  }

  class Viewer {
    constructor(host, labels, options) {
      this.host = host;
      this.labelHost = labels;
      this.options = options;
      this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.outputEncoding = T.sRGBEncoding;
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.1;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.domElement.tabIndex = 0;
      this.renderer.domElement.setAttribute("aria-label", "Interactive 3D view. Drag to orbit, or use WASD. Scroll or use plus and minus to zoom.");
      host.prepend(this.renderer.domElement);
      this.envTarget = environment(this.renderer);
      this.env = this.envTarget.texture;
      this.camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 4000);
      this.motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.motionChange = () => this.restart();
      this.motion.addEventListener("change", this.motionChange);
      this.position = v();
      this.target = v();
      this.span = 1;
      this.shift = 0;
      this.azimuth = 0;
      this.pitch = 0;
      this.zoom = 1;
      this.frame = this.frame.bind(this);
      this.resizeObserver = new ResizeObserver(() => this.invalidate());
      this.resizeObserver.observe(host);
      this.controls();
    }

    dispose() {
      cancelAnimationFrame(this.frameId);
      this.resizeObserver.disconnect();
      this.motion.removeEventListener("change", this.motionChange);
      this.envTarget.dispose();
      this.renderer.domElement.remove();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.labelHost.replaceChildren();
    }

    load(view, slide, instant = false) {
      const same = view === this.view;
      this.view = view;
      this.model = slide;
      this.home = view.enter(slide);
      this.start = performance.now();
      this.resetCamera(instant || !same);
      this.renderer.shadowMap.needsUpdate = true;
      this.invalidate();
    }

    resetCamera(instant = false) {
      this.azimuth = 0;
      this.pitch = 0;
      this.zoom = 1;
      this.from = { target: this.target.clone(), offset: this.position.clone(), span: this.span, shift: this.shift };
      this.tweenStart = performance.now();
      this.tweenDuration = instant || this.motion.matches ? 0 : 820;
      this.invalidate();
    }

    restart() {
      if (!this.view) return;
      this.home = this.view.enter(this.model);
      this.start = performance.now();
      this.resetCamera(true);
    }

    invalidate() {
      if (!this.frameId) this.frameId = requestAnimationFrame(this.frame);
    }

    frame(time) {
      this.frameId = 0;
      const view = this.view;
      if (!view) return;
      const w = this.host.clientWidth, h = this.host.clientHeight;
      if (!w || !h) return;
      if (w !== this.w || h !== this.h) {
        this.w = w; this.h = h;
        this.renderer.setSize(w, h, false);
      }
      const tween = this.tweenDuration ? smooth((time - this.tweenStart) / this.tweenDuration) : 1;
      const desired = new T.Spherical().setFromVector3(this.home.offset);
      desired.theta += this.azimuth;
      desired.phi = T.MathUtils.clamp(desired.phi + this.pitch, .045, Math.PI * .49);
      this.target.lerpVectors(this.from.target, this.home.target, tween);
      this.position.lerpVectors(this.from.offset, v().setFromSpherical(desired), tween);
      this.span = lerp(this.from.span, this.home.span / this.zoom, tween);
      this.shift = lerp(this.from.shift, w < 660 ? 0 : this.home.shift, tween);
      const halfH = this.span / 2 * Math.max(1, 1.22 / (w / h));
      const halfW = halfH * w / h;
      this.camera.left = -halfW - this.shift * halfW;
      this.camera.right = halfW - this.shift * halfW;
      this.camera.top = halfH;
      this.camera.bottom = -halfH;
      this.camera.position.copy(this.target).add(this.position);
      this.camera.lookAt(this.target);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      const elapsed = this.motion.matches ? Infinity : (time - this.start) / 1000;
      const state = view.tick(elapsed);
      if (state.dynamicShadow) this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(view.scene, this.camera);
      if (state.inset) this.renderInset(view.scene, state.inset);

      this.showLabels(state.labels || []);
      this.options.status(state.status);
      if (tween < 1 || (!this.motion.matches && state.animate)) this.invalidate();
    }

    renderInset(scene, camera) {
      const inset = this.options.inset.getBoundingClientRect();
      const host = this.host.getBoundingClientRect();
      if (!inset.width || !inset.height) return;
      const x = inset.left - host.left;
      const y = host.bottom - inset.bottom;
      const renderer = this.renderer;
      const width = 40.5, height = width * inset.height / inset.width;
      camera.left = -width;
      camera.right = width;
      camera.top = height;
      camera.bottom = -height;
      camera.updateProjectionMatrix();
      renderer.setViewport(x, y, inset.width, inset.height);
      renderer.setScissor(x, y, inset.width, inset.height);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, this.w, this.h);
    }

    showLabels(labels) {
      const used = [];
      labels.forEach(([point, text, color, dx = 0, dy = 0], i) => {
        let el = this.labelHost.children[i];
        if (!el) {
          el = Object.assign(document.createElement("span"), { className: "scene-label" });
          this.labelHost.append(el);
        }
        if (el.textContent !== text) el.textContent = text;
        const p = point.clone().project(this.camera);
        let x = (p.x * .5 + .5) * this.w + dx;
        let y = (.5 - p.y * .5) * this.h + dy;
        el.hidden = false;
        if (color) el.style.setProperty("--tag", color);
        else el.style.removeProperty("--tag");
        if (!el.tagSize || el.tagSize.text !== text) {
          el.tagSize = { text, w: el.offsetWidth, h: el.offsetHeight };
        }
        const { w, h } = el.tagSize;
        const onScene = Math.abs(p.x) < 1.03 && Math.abs(p.y) < 1 && w < this.w - 14;
        if (!onScene) { el.hidden = true; return; }
        x = Math.max(w / 2 + 7, Math.min(this.w - w / 2 - 7, x));
        const overlaps = () => used.some(r => Math.abs(x - r.x) < (w + r.w) / 2 + 5 &&
          Math.abs(y - r.y) < (h + r.h) / 2 + 4);
        for (let row = 0; row < 3 && overlaps(); row++) y -= h + 5;
        el.hidden = y - h / 2 < 3 || y + h / 2 > this.h - 3 || overlaps();
        if (!el.hidden) {
          el.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y - h / 2)}px)`;
          used.push({ x, y, w, h });
        }
      });
      for (let i = labels.length; i < this.labelHost.children.length; i++) this.labelHost.children[i].hidden = true;
    }

    controls() {
      const canvas = this.renderer.domElement;
      let pointer;
      canvas.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        pointer = { x: event.clientX, y: event.clientY, dx: 0, dy: 0, dragged: false };
        canvas.setPointerCapture(event.pointerId);
      });
      canvas.addEventListener("pointermove", event => {
        if (!pointer) return;
        const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.dx += dx;
        pointer.dy += dy;
        if (!pointer.dragged && Math.hypot(pointer.dx, pointer.dy) < 5) return;
        pointer.dragged = true;
        this.azimuth -= dx * .008;
        this.pitch -= dy * .006;
        this.invalidate();
      });
      canvas.addEventListener("pointerup", () => {
        const click = pointer && !pointer.dragged;
        pointer = null;
        if (click) this.options.advance();
      });
      canvas.addEventListener("pointercancel", () => { pointer = null; });
      const zoom = step => {
        this.zoom = T.MathUtils.clamp(this.zoom * step, .55, 3.25);
        this.invalidate();
      };
      canvas.addEventListener("wheel", event => {
        event.preventDefault();
        zoom(Math.exp(-event.deltaY * .0014));
      }, { passive: false });
      canvas.addEventListener("keydown", event => {
        const rotations = { a: [.16, 0], d: [-.16, 0], w: [0, .12], s: [0, -.12] };
        const direction = rotations[event.key.toLowerCase()];
        if (direction) {
          this.azimuth += direction[0]; this.pitch += direction[1];
        } else if (event.key === "+" || event.key === "=") zoom(1.15);
        else if (event.key === "-") zoom(1 / 1.15);
        else return;
        event.preventDefault();
        this.invalidate();
      });
    }
  }

  window.ParkingScene = { T, v, lerp, smooth, mat, box, cylinder, addMesh, batchStatic, disposeTree, texture, floorText,
    world, theme, cameraPose, Viewer };
})();
