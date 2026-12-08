/* First paint uses only Three.js, OrbitControls and the two breadboards. */
(function () {
  'use strict';

  const status = document.getElementById('startup-status');
  function progress(value, text) {
    status.querySelector('progress').value = value;
    status.querySelector('span').textContent = text;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(new Error('Could not load ' + src));
      script.src = src;
      document.head.appendChild(script);
    });
  }

  // The timeout starts a new task after the animation frame has been painted.
  const afterPaint = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

  function buildWorkbench() {
    const viewport = document.getElementById('viewport');
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, viewport.clientWidth / viewport.clientHeight, 1, 3000);
    camera.position.set(0, 390, 470);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewport.clientWidth, viewport.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    viewport.insertBefore(renderer.domElement, viewport.firstChild);

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 40;
    controls.maxDistance = 1280;
    controls.target.set(0, 18, 12);
    controls.update();

    // Studio 3-point lighting
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x263147, 0.72);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.92);
    dirLight.position.set(180, 420, 260);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.left = -640;
    dirLight.shadow.camera.right = 380;
    dirLight.shadow.camera.top = 360;
    dirLight.shadow.camera.bottom = -360;
    dirLight.shadow.camera.near = 60;
    dirLight.shadow.camera.far = 1250;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.34);
    fillLight.position.set(-240, 200, -180);
    scene.add(fillLight);

    // Workbench cutting-mat table
    function makeTableTexture(isLight) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 1024;
      const ctx = c.getContext('2d');
      ctx.fillStyle = isLight ? '#cfd9e6' : '#131b2b';
      ctx.fillRect(0, 0, 1024, 1024);

      // 10 mm minor & 50 mm major drafting grid
      ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 1024; i += 32) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
      }
      ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.18)' : 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 1024; i += 160) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4.2, 3.0);
      tex.anisotropy = 8;
      return tex;
    }

    const tableMat = new THREE.MeshStandardMaterial({
      roughness: 0.85,
      metalness: 0.05
    });
    const tableMesh = new THREE.Mesh(new THREE.BoxGeometry(1020, 14, 620), tableMat);
    tableMesh.position.set(-140, -7.1, 10);
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // =========================================================================
    // Build 2 × 830-Point Breadboards (Front-Left = Board 1, Front-Right = Board 2)
    // =========================================================================
    const BB1 = window.BREADBOARD.createBreadboard({
      id: 'BB1',
      x: -142,
      z: 92,
      rotY: -Math.PI / 2,
      title: 'BOARD 1 · PIC1 AUTH (830-pt)',
      topRailLabelA: '+5V LOGIC / GND (bridged 31↔33)',
      topRailLabelB: '+5V LOGIC (PSU col 58) / GND',
      botRailLabelA: '+3.3V AMS1117 / GND',
      botRailLabelB: '+3.3V (bridged 31↔33) / GND',
      botRailColor: '#ea580c',
      topEdgeTag: '+5 V LOGIC RAIL  ·  COMMON GND',
      topEdgeSub: 'Fed by 5V PSU (col 58) · Split bridged 31↔33',
      topEdgeColor: '#dc2626',
      botEdgeTag: '+3.3 V (AMS1117)  ·  COMMON GND',
      botEdgeSub: 'Fed by AMS1117 VOUT (col 4) · Split bridged 31↔33',
      botEdgeColor: '#ea580c',
      edgeTextFlip: false,
      plaqueTitle: 'BOARD 1 · PIC1 (AUTH)',
      plaqueSub: 'Front-Left · 830-pt [ASSUMPTION]',
      accent: '#38bdf8'
    });

    const BB2 = window.BREADBOARD.createBreadboard({
      id: 'BB2',
      x: 142,
      z: 92,
      rotY: -Math.PI / 2,
      title: 'BOARD 2 · PIC2 LOT & GATES (830-pt)',
      topRailLabelA: '+5V LOGIC (PSU col 3) / GND',
      topRailLabelB: '+5V LOGIC (bridged 31↔33) / GND',
      botRailLabelA: 'UNUSED (+rail open) / COMMON GND',
      botRailLabelB: '+5V SERVO ONLY (col 60) / GND',
      botRailColorA: '#64748b',
      botRailColor: '#9333ea',
      botRailDashed: true,
      topEdgeTag: '+5 V LOGIC RAIL  ·  COMMON GND',
      topEdgeSub: 'PIC2, LCD, AT24C256, DFPlayer, 8×FC-51, 2×HC-SR04 · 31↔33 bridge',
      topEdgeColor: '#dc2626',
      botEdgeTag: '+5 V SERVO ONLY (cols 33–61)  ·  COMMON GND',
      botEdgeSub: 'Separate Servo PSU (col 60 + 1000µF) · ONLY SG90 ×2 on +rail',
      botEdgeColor: '#9333ea',
      edgeTextFlip: true,
      plaqueTitle: 'BOARD 2 · PIC2 (GATES/LOT)',
      plaqueSub: 'Front-Right under LCD · 830-pt [ASSUMPTION]',
      accent: '#a855f7'
    });

    scene.add(BB1.group, BB2.group);
    const bbs = { BB1, BB2 };

    const themeBtn = document.getElementById('btn-theme');
    function applyTheme(t) {
      document.documentElement.setAttribute('data-theme', t);
      const isLight = t === 'light';
      scene.background = new THREE.Color(isLight ? 0xe2e8f0 : 0x0c111d);
      hemiLight.intensity = isLight ? 0.84 : 0.72;
      dirLight.intensity = isLight ? 0.94 : 0.92;
      if (tableMat.map) tableMat.map.dispose();
      tableMat.map = makeTableTexture(isLight);
      tableMat.needsUpdate = true;
      themeBtn.textContent = isLight ? '☾ Dark' : '☀ Light';
    }
    applyTheme(matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    return { viewport, scene, renderer, camera, controls, bbs, applyTheme };
  }

  async function start() {
    const bench = buildWorkbench();
    const { renderer, scene, camera, controls, bbs } = bench;
    const draw = () => renderer.render(scene, camera);
    controls.addEventListener('change', draw);
    draw();
    performance.mark('wiring-boards');
    progress(30, 'Loading components and wiring…');
    const boardsPainted = afterPaint();
    const electronics = ['js/netlist.js', 'js/modules.js', 'js/wires.js'];
    const remaining = ['vendor/STLLoader.js', 'js/garage_meshes.js', 'js/programming.js', 'js/app.js'];
    let wiredTimer, wiredFrame;
    const wired = Promise.all([boardsPainted, ...electronics.map(loadScript)]).then(() => {
      const registry = MODULES_3D.buildAllModules(scene, bbs);
      const wires = WIRES_3D.buildAllWires(scene, bbs, registry);
      renderer.shadowMap.needsUpdate = true;
      // While the garage is downloading, show the wired boards. Coalesce this
      // draw with the full assembly when both are already available locally.
      wiredTimer = setTimeout(() => {
        wiredFrame = requestAnimationFrame(() => {
          draw();
          performance.mark('wiring-wired-frame');
        });
      }, 100);
      performance.mark('wiring-components');
      progress(65, 'Loading garage and programming station…');
      return { registry, wires };
    });
    // Decode the laptop image in parallel with the garage and electronics.
    const screenSource = location.protocol === 'file:'
      ? loadScript('js/programming_assets.js').then(() => PROGRAMMING_ASSETS.screenDataUri)
      : Promise.resolve('assets/dark-programming.png');
    const screenReady = screenSource.then(src => new THREE.TextureLoader().loadAsync(src)).catch(error => {
      console.warn('Laptop screen image unavailable; showing the station label.', error);
      return null;
    });
    const [components] = await Promise.all([wired, ...remaining.map(loadScript)]);
    clearTimeout(wiredTimer);
    cancelAnimationFrame(wiredFrame);

    const garage = MODULES_3D.buildGarageAssembly(scene);
    const programming = PROGRAMMING_3D.buildProgrammingStation(scene, bbs, components.registry, screenReady);
    controls.removeEventListener('change', draw);
    progress(90, 'Checking connections…');
    renderer.shadowMap.needsUpdate = true;
    window.startWiringApp(bench, components, garage, programming);
    document.getElementById('toolbar').inert = false;
    document.getElementById('sidebar').inert = false;
    await screenReady;
    await afterPaint();
    performance.mark('wiring-ready');
    status.hidden = true;
  }

  start().catch(error => {
    status.querySelector('span').textContent = error.message || 'Could not load the wiring model.';
    status.querySelector('progress').hidden = true;
    console.error(error);
  });
})();
