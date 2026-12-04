/**
 * Smart Parking Interactive 3D Wiring Explorer — Main Application Controller
 */
(function (global) {
  'use strict';

  const { WIRE_COLORS, BUILD_STEPS, MODULES, NETLIST, runNetlistSelfCheck } = global.PARKING_DATA;

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    theme: window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark',
    boardFilter: 'all',       // 'all' | 'Board 1' | 'Board 2'
    catFilter: 'all',         // 'all' | 'signal' | 'power'
    garageMode: 'xray',       // 'xray' | 'solid' | 'hidden'
    showLabels: true,
    stepMode: false,
    stepIndex: 0,             // index into BUILD_STEPS
    programmingMode: false,
    showICSP: false,
    searchQuery: '',
    hoveredWireId: null,
    selectedWireId: null,
    selectedModuleId: null
  };

  // =========================================================================
  // Three.js Scene, Camera, Renderer, Lights & Workbench Table
  // =========================================================================
  const viewport = document.getElementById('viewport');
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, viewport.clientWidth / viewport.clientHeight, 1, 3000);
  camera.position.set(0, 390, 470);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(viewport.clientWidth, viewport.clientHeight);
  renderer.shadowMap.enabled = true;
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
    map: makeTableTexture(false),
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
  const BB1 = global.BREADBOARD.createBreadboard({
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

  const BB2 = global.BREADBOARD.createBreadboard({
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

  // =========================================================================
  // Load Real 3D-Printed Garage STL Assembly + All Electronic Modules + All Wires
  // =========================================================================
  const garage = global.MODULES_3D.buildGarageAssembly(scene);
  const registry = global.MODULES_3D.buildAllModules(scene, bbs);
  const wires = global.WIRES_3D.buildAllWires(scene, bbs, registry);
  const programming = global.PROGRAMMING_3D ? global.PROGRAMMING_3D.buildProgrammingStation(scene, bbs, registry) : null;

  // Run automated console self-check!
  const selfCheck = runNetlistSelfCheck(wires.wireMap.size);
  const badgeEl = document.getElementById('self-check-badge');
  if (selfCheck.ok) {
    badgeEl.className = 'check-pill ok';
    badgeEl.textContent = `✓ ${selfCheck.counts.total} wires · 0 PIC conflicts · Rails OK`;
    badgeEl.title = `Sec4: ${selfCheck.counts.sec4Count} · Sec5: ${selfCheck.counts.sec5Count} · MinSys: ${selfCheck.counts.sec2Count} · Power: ${selfCheck.counts.sec3Count} · All used rail halves powered & isolated · Garage STLs: ${garage.partCount}/9`;
  } else {
    badgeEl.className = 'check-pill err';
    badgeEl.textContent = `✗ Self-check: ${selfCheck.errors.length} error(s)`;
    badgeEl.title = selfCheck.errors.join('\n');
  }

  // =========================================================================
  // Theme Switch (Light / Dark)
  // =========================================================================
  const themeBtn = document.getElementById('btn-theme');
  function applyTheme(t) {
    state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    const isLight = t === 'light';
    scene.background = new THREE.Color(isLight ? 0xe2e8f0 : 0x0c111d);
    hemiLight.intensity = isLight ? 0.84 : 0.72;
    dirLight.intensity = isLight ? 0.94 : 0.92;
    tableMat.map = makeTableTexture(isLight);
    tableMat.needsUpdate = true;
    themeBtn.textContent = isLight ? '☾ Dark' : '☀ Light';
  }
  applyTheme(state.theme);
  themeBtn.addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'));

  // =========================================================================
  // Smooth Camera Preset Transitions
  // =========================================================================
  const CAM_PRESETS = {
    assembly:    { pos: [0, 390, 470],     target: [0, 18, 12],    garage: 'xray' },
    breadboards: { pos: [0, 340, 470],     target: [0, 10, 96],    garage: 'hidden' },
    board1:      { pos: [-235, 175, 245],  target: [-135, 14, 92], garage: null },
    board2:      { pos: [235, 175, 245],   target: [135, 20, 86],  garage: null },
    top:         { pos: [0, 620, 14],      target: [0, 0, 8],      garage: null }
  };

  let camAnim = null;
  function animateCameraTo(posArr, targetArr, durationMs) {
    camAnim = {
      startTime: performance.now(),
      duration: durationMs || 650,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(targetArr[0], targetArr[1], targetArr[2])
    };
  }

  function focusWire(wireId) {
    const w = wires.wireMap.get(wireId);
    if (!w) return;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    w.bbox.getCenter(center);
    w.bbox.getSize(size);
    const span = Math.max(85, size.length() * 1.35);
    const offset = new THREE.Vector3(span * 0.42, span * 0.78, span * 0.85);
    const destPos = center.clone().add(offset);
    animateCameraTo([destPos.x, destPos.y, destPos.z], [center.x, center.y, center.z], 600);
  }

  function focusModule(modId) {
    const m = registry.modules[modId];
    if (!m || !m.anchor) return;
    const c = m.anchor;
    animateCameraTo([c.x + 85, c.y + 125, c.z + 135], [c.x, c.y, c.z], 550);
  }

  // =========================================================================
  // 3D-Projected Floating HTML Labels (with 2D Anti-Overlap Solver & Leaders)
  // =========================================================================
  const labelsLayer = document.getElementById('labels-layer');
  const leadersSvg = document.getElementById('labels-leaders');
  const toolbarEl = document.getElementById('toolbar');
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const labelEls = new Map();
  const labelDims = new Map();

  Object.keys(MODULES).forEach((modId) => {
    const mod = MODULES[modId];
    const reg = registry.modules[modId];
    if (!reg || !reg.anchor) return;
    const el = document.createElement('div');
    el.className = 'pin-label';
    el.textContent = mod.shortName;
    el.dataset.moduleId = modId;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      selectModule(modId);
      focusModule(modId);
    });
    labelsLayer.appendChild(el);
    labelEls.set(modId, el);
  });

  // Floating labels for the K150 Programmer & Tanta Burners Laptop
  const STATION_LABELS = {
    K150:   { shortName: 'K150 Programmer' },
    LAPTOP: { shortName: 'Tanta Burners (PC)' }
  };
  if (programming) {
    Object.keys(STATION_LABELS).forEach((sid) => {
      if (!programming.anchors[sid]) return;
      const el = document.createElement('div');
      el.className = 'pin-label';
      el.textContent = STATION_LABELS[sid].shortName;
      el.dataset.moduleId = sid;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setProgrammingMode(true);
      });
      labelsLayer.appendChild(el);
      labelEls.set(sid, el);
    });
  }

  // Floating ICSP callout labels for the 10 kΩ MCLR +5 V leg (shown when "Show ICSP" is active)
  const ICSP_CALLOUTS = {};
  if (registry.icspOverlay && registry.icspOverlay.anchors) {
    registry.icspOverlay.anchors.forEach((an) => {
      ICSP_CALLOUTS[an.id] = an;
      const el = document.createElement('div');
      el.className = 'pin-label icsp-callout';
      el.textContent = an.text;
      el.dataset.moduleId = an.id;
      el.style.display = 'none';
      el.addEventListener('mouseenter', (e) => {
        const rect = viewport.getBoundingClientRect();
        tooltip.style.left = `${Math.min(rect.width - 300, Math.max(12, e.clientX - rect.left + 14))}px`;
        tooltip.style.top = `${Math.max(64, e.clientY - rect.top - 10)}px`;
        tooltip.innerHTML = `
          <div class="tt-title">10 kΩ MCLR Pull-Up (+5 V leg · ${an.board})</div>
          <div class="tt-sub">Unplug this leg from +5 V before ICSP programming; plug it back after. (No protection diode — prevents K150 ~13 V VPP back-feeding +5 V.)</div>
        `;
        tooltip.style.display = 'block';
        state.hoveredWireId = an.board === 'Board 2' ? 'B2-MIN-MCLR' : 'B1-MIN-MCLR';
        refreshSceneVisuals();
      });
      el.addEventListener('mouseleave', () => {
        tooltip.style.display = 'none';
        if (state.hoveredWireId === 'B1-MIN-MCLR' || state.hoveredWireId === 'B2-MIN-MCLR') {
          state.hoveredWireId = null;
          refreshSceneVisuals();
        }
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        selectWire(an.board === 'Board 2' ? 'B2-MIN-MCLR' : 'B1-MIN-MCLR', true);
      });
      labelsLayer.appendChild(el);
      labelEls.set(an.id, el);
    });
  }

  const projVec = new THREE.Vector3();
  function updateFloatingLabels() {
    if (!state.showLabels && !state.showICSP) {
      labelsLayer.style.display = 'none';
      leadersSvg.style.display = 'none';
      return;
    }
    labelsLayer.style.display = 'block';
    leadersSvg.style.display = 'block';
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    const activeStep = state.stepMode ? BUILD_STEPS[state.stepIndex].step : 99;
    const topSafe = (toolbarEl ? toolbarEl.offsetTop + toolbarEl.offsetHeight : 96) + 28;
    const botSafe = h - (state.stepMode ? 110 : state.programmingMode ? 310 : 48);
    const items = [];

    labelEls.forEach((el, modId) => {
      let anchor = null;
      if (ICSP_CALLOUTS[modId]) {
        const an = ICSP_CALLOUTS[modId];
        const boardOk = state.boardFilter === 'all' || an.board === state.boardFilter;
        if (!state.showICSP || !boardOk) {
          el.style.display = 'none';
          return;
        }
        anchor = an.pos;
      } else if (!state.showLabels) {
        el.style.display = 'none';
        return;
      } else if (STATION_LABELS[modId]) {
        anchor = programming && programming.anchors[modId];
        if (!anchor) {
          el.style.display = 'none';
          return;
        }
      } else {
        const reg = registry.modules[modId];
        const mod = MODULES[modId];
        const boardOk = state.boardFilter === 'all' || mod.board === state.boardFilter || mod.board === 'Power' || mod.board === 'Inter-Board';
        const stepOk = !state.stepMode || reg.step <= activeStep;

        if (!boardOk || !stepOk) {
          el.style.display = 'none';
          return;
        }
        anchor = reg.anchor;
      }

      projVec.copy(anchor).project(camera);
      if (projVec.z > 1 || projVec.x < -1.02 || projVec.x > 1.02 || projVec.y < -1.02 || projVec.y > 1.02) {
        el.style.display = 'none';
        return;
      }

      const ax = (projVec.x * 0.5 + 0.5) * w;
      const ay = (-projVec.y * 0.5 + 0.5) * h;

      // Hide labels whose 3D anchor is behind the floating toolbar or out of safe viewport
      if (ay < topSafe - 24 || ay > botSafe + 22 || ax < 10 || ax > w - 10) {
        el.style.display = 'none';
        return;
      }

      el.style.display = 'block';
      let dim = labelDims.get(modId);
      if (!dim) {
        dim = { w: Math.max(48, el.offsetWidth || 84), h: Math.max(18, el.offsetHeight || 20) };
        labelDims.set(modId, dim);
      }

      items.push({
        modId,
        el,
        ax,
        ay,
        x: Math.max(dim.w / 2 + 8, Math.min(w - dim.w / 2 - 8, ax)),
        y: Math.max(topSafe, Math.min(botSafe, ay)),
        w: dim.w,
        h: dim.h,
        depth: projVec.z
      });
    });

    // Iterative 2D AABB repulsion to prevent overlapping labels
    const padX = 6;
    const padY = 4;
    for (let iter = 0; iter < 10; iter++) {
      let moved = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const overlapX = (a.w + b.w) / 2 + padX - Math.abs(dx);
          const overlapY = (a.h + b.h) / 2 + padY - Math.abs(dy);
          if (overlapX > 0 && overlapY > 0) {
            moved = true;
            // Prefer vertical separation when boxes are mostly stacked; horizontal otherwise
            if (overlapY <= overlapX * 0.85) {
              const sign = dy === 0 ? (a.ay <= b.ay ? 1 : -1) : Math.sign(dy);
              const push = overlapY * 0.52;
              a.y -= sign * push;
              b.y += sign * push;
            } else {
              const sign = dx === 0 ? (a.ax <= b.ax ? 1 : -1) : Math.sign(dx);
              const push = overlapX * 0.52;
              a.x -= sign * push;
              b.x += sign * push;
            }
            a.x = Math.max(a.w / 2 + 8, Math.min(w - a.w / 2 - 8, a.x));
            b.x = Math.max(b.w / 2 + 8, Math.min(w - b.w / 2 - 8, b.x));
            a.y = Math.max(topSafe, Math.min(botSafe, a.y));
            b.y = Math.max(topSafe, Math.min(botSafe, b.y));
          }
        }
      }
      if (!moved) break;
    }

    // Apply solved positions + draw subtle leader lines where offset > 10 px
    while (leadersSvg.firstChild) leadersSvg.removeChild(leadersSvg.firstChild);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.el.style.left = `${it.x.toFixed(1)}px`;
      it.el.style.top = `${it.y.toFixed(1)}px`;

      const isActive = state.selectedModuleId === it.modId;
      const isDimmed = state.selectedModuleId && !isActive;
      it.el.classList.toggle('active', isActive);
      it.el.classList.toggle('dimmed', !!isDimmed);

      const dist = Math.hypot(it.x - it.ax, it.y - it.ay);
      if (dist > 10 && !isDimmed) {
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', it.ax.toFixed(1));
        line.setAttribute('y1', it.ay.toFixed(1));
        line.setAttribute('x2', it.x.toFixed(1));
        line.setAttribute('y2', (it.y - it.h * 0.35).toFixed(1));
        leadersSvg.appendChild(line);

        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', it.ax.toFixed(1));
        dot.setAttribute('cy', it.ay.toFixed(1));
        dot.setAttribute('r', '2.5');
        leadersSvg.appendChild(dot);
      }
    }
  }

  // =========================================================================
  // Visibility, Filtering & Highlight Engine
  // =========================================================================
  function isWireVisibleByFilters(entry) {
    if (state.boardFilter !== 'all') {
      if (entry.board !== state.boardFilter && entry.board !== 'Inter-Board' && entry.board !== 'Power') {
        return false;
      }
      if (entry.board === 'Power') {
        if (state.boardFilter === 'Board 1' && entry.id.includes('BB2')) return false;
        if (state.boardFilter === 'Board 2' && entry.id.includes('BB1')) return false;
      }
    }
    if (state.catFilter !== 'all' && entry.category !== state.catFilter) {
      return false;
    }
    if (state.stepMode) {
      const activeStep = BUILD_STEPS[state.stepIndex].step;
      if (entry.step > activeStep) return false;
    }
    return true;
  }

  function getHighlightedWireIds() {
    const set = new Set();
    if (state.showICSP && !state.selectedWireId && !state.selectedModuleId) {
      NETLIST.forEach((entry) => {
        if (
          entry.id.includes('-ICSP-') ||
          entry.id.includes('-MIN-MCLR') ||
          entry.id.includes('-MIN-VDD') ||
          entry.id.includes('-MIN-VSS')
        ) {
          set.add(entry.id);
        }
      });
      return set;
    }
    if (state.hoveredWireId) {
      set.add(state.hoveredWireId);
      return set;
    }
    if (state.selectedWireId) {
      set.add(state.selectedWireId);
      return set;
    }
    if (state.selectedModuleId) {
      NETLIST.forEach((entry) => {
        if (entry.module === state.selectedModuleId) set.add(entry.id);
        else if (state.selectedModuleId === 'PIC1' && (entry.picBoard === 'PIC1' || entry.picBoard === 'BOTH')) set.add(entry.id);
        else if (state.selectedModuleId === 'PIC2' && (entry.picBoard === 'PIC2' || entry.picBoard === 'BOTH')) set.add(entry.id);
        else if (state.selectedModuleId === 'DIVIDERS' && entry.via && entry.via.includes('3.3 kΩ')) set.add(entry.id);
        else if (state.selectedModuleId === 'LS245' && entry.via && entry.via.includes('SN74LS245N')) set.add(entry.id);
      });
    }
    return set;
  }

  function refreshSceneVisuals() {
    const activeStep = state.stepMode ? BUILD_STEPS[state.stepIndex].step : 99;
    const hlSet = getHighlightedWireIds();
    const hasHighlight = hlSet.size > 0;

    // Update module visibility for Step Mode & Board Filter
    const hiddenBoardPic = programming ? programming.getHiddenBoardPicId() : null;
    Object.keys(registry.modules).forEach((modId) => {
      const reg = registry.modules[modId];
      const stepVis = !state.stepMode || reg.step <= activeStep;
      const boardVis = state.boardFilter === 'all' || reg.board === state.boardFilter || reg.board === 'Power' || reg.board === 'Inter-Board';
      const visible = stepVis && boardVis;
      reg.groups.forEach((g, idx) => {
        if (idx === 0 && modId === hiddenBoardPic) {
          g.visible = false;
        } else {
          g.visible = visible;
        }
      });
    });

    // Update breadboard visibility subtly
    BB1.group.visible = state.boardFilter === 'all' || state.boardFilter === 'Board 1';
    BB2.group.visible = state.boardFilter === 'all' || state.boardFilter === 'Board 2';

    // Update garage mode in Step Mode (translucent ghost during steps 0-12, solid on step 13-14!)
    if (state.stepMode) {
      const stepGarageMode = activeStep >= 13 ? 'solid' : 'xray';
      garage.setMode(stepGarageMode);
      document.querySelectorAll('[data-garage]').forEach((b) => b.classList.toggle('active', b.dataset.garage === stepGarageMode));
    } else {
      garage.setMode(state.garageMode);
      document.querySelectorAll('[data-garage]').forEach((b) => b.classList.toggle('active', b.dataset.garage === state.garageMode));
    }

    // Update wires visibility + highlight / dimming
    let visibleCount = 0;
    wires.wireMap.forEach((w, id) => {
      const vis = isWireVisibleByFilters(w.entry);
      w.group.visible = vis;
      if (!vis) return;
      visibleCount++;

      const isHL = hlSet.has(id);
      const isNewInStep = state.stepMode && w.entry.step === activeStep;

      if (hasHighlight) {
        if (isHL) {
          w.wireMat.opacity = 1.0;
          w.wireMat.depthWrite = true;
          w.wireMat.emissive.copy(w.baseColor.getHex() === 0x262930 ? new THREE.Color(0x38bdf8) : w.baseColor);
          w.wireMat.emissiveIntensity = 0.55;
          w.bootMat.opacity = 1.0;
        } else {
          w.wireMat.opacity = 0.09;
          w.wireMat.depthWrite = false;
          w.wireMat.emissive.setHex(0x000000);
          w.wireMat.emissiveIntensity = 0;
          w.bootMat.opacity = 0.14;
        }
      } else if (state.stepMode && activeStep < 14) {
        if (isNewInStep) {
          w.wireMat.opacity = 1.0;
          w.wireMat.depthWrite = true;
          w.wireMat.emissive.copy(w.baseColor.getHex() === 0x262930 ? new THREE.Color(0xf59e0b) : w.baseColor);
          w.wireMat.emissiveIntensity = 0.35;
          w.bootMat.opacity = 1.0;
        } else {
          w.wireMat.opacity = 0.38;
          w.wireMat.depthWrite = true;
          w.wireMat.emissive.setHex(0x000000);
          w.wireMat.emissiveIntensity = 0;
          w.bootMat.opacity = 0.5;
        }
      } else {
        w.wireMat.opacity = 0.96;
        w.wireMat.depthWrite = true;
        w.wireMat.emissive.setHex(0x000000);
        w.wireMat.emissiveIntensity = 0;
        w.bootMat.opacity = 1.0;
      }
    });

    document.getElementById('visible-count').textContent = `${visibleCount} / ${NETLIST.length} wires shown`;
  }

  // =========================================================================
  // Side Panel: Netlist Rendering + Search + Color Legend
  // =========================================================================
  const legendEl = document.getElementById('color-legend');
  Object.keys(WIRE_COLORS).forEach((k) => {
    const c = WIRE_COLORS[k];
    const item = document.createElement('span');
    item.className = 'legend-item';
    item.innerHTML = `<span class="swatch" style="background:${c.css}"></span>${c.label}`;
    legendEl.appendChild(item);
  });

  const GROUP_ORDER = [
    { key: 'Power',      label: 'Power Rails & Regulators (Sec 3)', test: (e) => e.section === 'sec3' },
    { key: 'B1-Min',     label: 'Board 1 · PIC1 MinSys & ICSP (Sec 2)', test: (e) => e.section === 'sec2' && e.board === 'Board 1' },
    { key: 'B1-RC522',   label: 'Board 1 · RC522 RFID & SN74LS245N (Sec 4)', test: (e) => e.section === 'sec4' && (e.module === 'RC522' || e.module === 'LS245') },
    { key: 'B1-R307',    label: 'Board 1 · R307 Fingerprint (Sec 4)', test: (e) => e.section === 'sec4' && e.module === 'R307' },
    { key: 'B1-UI',      label: 'Board 1 · Buttons & Status LEDs (Sec 4)', test: (e) => e.section === 'sec4' && e.module === 'B1_UI' },
    { key: 'Link',       label: 'Inter-Board UART Link + GND (Sec 4 & 5)', test: (e) => e.section === 'sec4+sec5' },
    { key: 'B2-Min',     label: 'Board 2 · PIC2 MinSys & ICSP (Sec 2)', test: (e) => e.section === 'sec2' && e.board === 'Board 2' },
    { key: 'B2-LCD',     label: 'Board 2 · 16×2 LCD & 10 kΩ Pot (Sec 5)', test: (e) => e.section === 'sec5' && e.module === 'LCD1602' },
    { key: 'B2-Servos',  label: 'Board 2 · SG90 Barrier Servos ×2 (Sec 5)', test: (e) => e.section === 'sec5' && (e.module === 'SERVO_ENTRY' || e.module === 'SERVO_EXIT') },
    { key: 'B2-US',      label: 'Board 2 · HC-SR04 Gate Sensors ×2 (Sec 5)', test: (e) => e.section === 'sec5' && (e.module === 'HCSR04_ENTRY' || e.module === 'HCSR04_EXIT') },
    { key: 'B2-FC51',    label: 'Board 2 · FC-51 Spot Sensors ×8 (Sec 5)', test: (e) => e.section === 'sec5' && e.module === 'FC51_ARRAY' },
    { key: 'B2-DFP',     label: 'Board 2 · DFPlayer Mini & Speaker (Sec 5)', test: (e) => e.section === 'sec5' && e.module === 'DFPLAYER' },
    { key: 'B2-EEP',     label: 'Board 2 · AT24C256 EEPROM & Log Btn (Sec 5)', test: (e) => e.section === 'sec5' && (e.module === 'AT24C256' || e.module === 'B2_LOG_BTN') }
  ];

  const paneNetlist = document.getElementById('pane-netlist');
  const rowElMap = new Map();

  function renderNetlistPanel() {
    paneNetlist.innerHTML = '';
    rowElMap.clear();

    const q = state.searchQuery.trim().toLowerCase();
    let totalShown = 0;

    GROUP_ORDER.forEach((grp) => {
      const entries = NETLIST.filter((e) => {
        if (!grp.test(e)) return false;
        if (!isWireVisibleByFilters(e)) return false;
        if (q) {
          const hay = `${e.id} ${e.board} ${e.moduleLabel} ${e.modulePin} ${e.via} ${e.picPinName} ${e.picPinNum || ''} ${e.color} ${e.note} ${e.assumption ? 'assumption' : ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (entries.length === 0) return;
      totalShown += entries.length;

      const box = document.createElement('div');
      box.className = 'net-group';

      const hdr = document.createElement('div');
      hdr.className = 'net-group-hdr';
      hdr.innerHTML = `<span>${grp.label}</span><span class="net-group-count">${entries.length}</span>`;
      hdr.addEventListener('click', () => box.classList.toggle('collapsed'));
      box.appendChild(hdr);

      const rowsWrap = document.createElement('div');
      rowsWrap.className = 'net-rows';

      entries.forEach((e) => {
        const col = WIRE_COLORS[e.color] || WIRE_COLORS.white;
        const row = document.createElement('div');
        row.className = 'net-row' + (state.selectedWireId === e.id ? ' selected' : '');
        row.dataset.wireId = e.id;

        const picDisplay = e.picPinNum
          ? (e.picBoard === 'BOTH' ? e.picPinName : `${e.picBoard} ${e.picPinName} (pin ${e.picPinNum})`)
          : e.picPinName;

        const viaText = e.via && e.via !== '—' ? ` via ${e.via}` : '';
        const assumpBadge = e.assumption ? ' <span class="badge badge-assumption">ASSUMPTION</span>' : '';

        row.innerHTML = `
          <span class="swatch" style="background:${col.css}; margin-top:3px" title="${col.label}"></span>
          <div class="net-row-main">
            <div class="net-row-top">
              <span>${e.moduleLabel} · ${e.modulePin}</span>
              <span class="net-row-arrow">→</span>
              <span class="net-row-pic">${picDisplay}</span>
            </div>
            <div class="net-row-meta">${viaText ? `<strong>${viaText.trim()}</strong> · ` : ''}${e.note}${assumpBadge}</div>
          </div>
          <span class="badge badge-step">S${e.step}</span>
        `;

        row.addEventListener('mouseenter', () => {
          state.hoveredWireId = e.id;
          refreshSceneVisuals();
        });
        row.addEventListener('mouseleave', () => {
          if (state.hoveredWireId === e.id) {
            state.hoveredWireId = null;
            refreshSceneVisuals();
          }
        });
        row.addEventListener('click', () => {
          selectWire(e.id, true);
        });

        rowsWrap.appendChild(row);
        rowElMap.set(e.id, row);
      });

      box.appendChild(rowsWrap);
      paneNetlist.appendChild(box);
    });

    document.getElementById('tab-count').textContent = String(totalShown);
    if (totalShown === 0) {
      paneNetlist.innerHTML = '<div class="inspector-empty">No connections match the current filter or search query.</div>';
    }
  }

  // =========================================================================
  // Side Panel: Module Inspector Tab
  // =========================================================================
  const paneInspector = document.getElementById('pane-inspector');

  function switchSideTab(tabName) {
    document.querySelectorAll('.side-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    document.getElementById('pane-netlist').classList.toggle('active', tabName === 'netlist');
    document.getElementById('pane-inspector').classList.toggle('active', tabName === 'inspector');
    document.getElementById('netlist-controls').style.display = tabName === 'netlist' ? 'flex' : 'none';
  }

  function renderInspector(modId) {
    const mod = MODULES[modId];
    if (!mod) {
      paneInspector.innerHTML = '<div class="inspector-empty">Click any 3D module to view its pinout table and highlight all of its wires.</div>';
      return;
    }

    const relatedWires = NETLIST.filter((e) => {
      if (e.module === modId) return true;
      if (modId === 'PIC1' && (e.picBoard === 'PIC1' || e.picBoard === 'BOTH')) return true;
      if (modId === 'PIC2' && (e.picBoard === 'PIC2' || e.picBoard === 'BOTH')) return true;
      if (modId === 'DIVIDERS' && e.via && e.via.includes('3.3 kΩ')) return true;
      if (modId === 'LS245' && e.via && e.via.includes('SN74LS245N')) return true;
      return false;
    });

    const assumpHtml = (mod.assumptions || [])
      .map((a) => `<div class="insp-assumption">⚠ ${a}</div>`)
      .join('');

    let rowsHtml = '';
    relatedWires.forEach((w) => {
      const col = WIRE_COLORS[w.color] || WIRE_COLORS.white;
      const isPic = modId === 'PIC1' || modId === 'PIC2';
      const col1 = isPic
        ? (w.picBoard === 'BOTH'
            ? (modId === 'PIC1' ? `${w.pic1PinName} (#${w.pic1PinNum})` : `${w.pic2PinName} (#${w.pic2PinNum})`)
            : `${w.picPinName} (#${w.picPinNum})`)
        : `${w.moduleLabel !== mod.shortName ? w.moduleLabel + ' · ' : ''}${w.modulePin}`;
      const col2 = isPic
        ? `${w.moduleLabel} · ${w.modulePin}`
        : (w.picPinNum ? `${w.picBoard} ${w.picPinName} (#${w.picPinNum})` : w.picPinName);

      rowsHtml += `
        <tr class="wire-linked ${state.selectedWireId === w.id ? 'selected' : ''}" data-wire-id="${w.id}">
          <td><span class="swatch" style="background:${col.css}; vertical-align:middle; margin-right:5px"></span><strong>${col1}</strong></td>
          <td>${w.via !== '—' ? w.via : 'Direct'}</td>
          <td>${col2}${w.assumption ? ' <span class="badge badge-assumption">ASSUMPTION</span>' : ''}</td>
        </tr>
      `;
    });

    (mod.extraPins || []).forEach((ep) => {
      rowsHtml += `
        <tr style="opacity:0.7">
          <td><strong>${ep.pin}</strong></td>
          <td>—</td>
          <td>${ep.target} <span style="color:var(--text-muted)">(${ep.note})</span></td>
        </tr>
      `;
    });

    paneInspector.innerHTML = `
      <div class="insp-card">
        <h2>${mod.name}</h2>
        <div class="insp-meta">${mod.board} · Build Step ${mod.step} · ${mod.size}</div>
        <div class="insp-desc">${mod.desc}</div>
        ${assumpHtml}
        <button class="insp-clear-btn" id="btn-clear-sel">Clear Selection (Show All Wires)</button>
      </div>
      <div class="insp-card">
        <div style="font-size:11.5px; font-weight:700; margin-bottom:4px;">Pin Table (${relatedWires.length} wired connections)</div>
        <table class="pin-table">
          <thead>
            <tr>
              <th>${modId === 'PIC1' || modId === 'PIC2' ? 'PIC Pin' : 'Module Pin'}</th>
              <th>Via</th>
              <th>Connected To</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;

    document.getElementById('btn-clear-sel').addEventListener('click', clearSelection);
    paneInspector.querySelectorAll('tr.wire-linked').forEach((tr) => {
      const wid = tr.dataset.wireId;
      tr.addEventListener('mouseenter', () => { state.hoveredWireId = wid; refreshSceneVisuals(); });
      tr.addEventListener('mouseleave', () => { state.hoveredWireId = null; refreshSceneVisuals(); });
      tr.addEventListener('click', () => { selectWire(wid, true); });
    });
  }

  function selectWire(wireId, doFocus) {
    state.selectedWireId = state.selectedWireId === wireId ? null : wireId;
    if (state.selectedWireId) {
      rowElMap.forEach((el, id) => el.classList.toggle('selected', id === state.selectedWireId));
      const row = rowElMap.get(state.selectedWireId);
      if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (doFocus) focusWire(state.selectedWireId);
    } else {
      rowElMap.forEach((el) => el.classList.remove('selected'));
    }
    refreshSceneVisuals();
  }

  function selectModule(modId) {
    state.selectedModuleId = modId;
    state.selectedWireId = null;
    renderInspector(modId);
    switchSideTab('inspector');
    document.getElementById('sidebar').classList.remove('collapsed');
    document.getElementById('btn-sidebar').classList.add('active');
    refreshSceneVisuals();
  }

  function clearSelection() {
    state.selectedModuleId = null;
    state.selectedWireId = null;
    state.hoveredWireId = null;
    rowElMap.forEach((el) => el.classList.remove('selected'));
    renderInspector(null);
    refreshSceneVisuals();
  }

  // =========================================================================
  // 3D Raycasting (Click Module / Click Wire / Hover Tooltip)
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tooltip = document.getElementById('hover-tooltip');
  let pointerDownPos = { x: 0, y: 0 };

  function getInteractiveMeshes() {
    const list = [];
    Object.keys(registry.modules).forEach((id) => {
      registry.modules[id].groups.forEach((g) => {
        if (!g.visible) return;
        g.traverse((o) => { if (o.isMesh) list.push(o); });
      });
    });
    if (programming && programming.root && programming.root.visible) {
      programming.root.traverse((o) => { if (o.isMesh) list.push(o); });
    }
    wires.wireMap.forEach((w) => {
      if (!w.group.visible) return;
      w.segmentMeshes.forEach((m) => list.push(m));
    });
    return list;
  }

  function setPointerFromEvent(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    camAnim = null; // user grabbed camera
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0) {
      tooltip.style.display = 'none';
      return;
    }
    setPointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(getInteractiveMeshes(), false);

    if (hits.length > 0) {
      const obj = hits[0].object;
      renderer.domElement.style.cursor = 'pointer';
      const rect = viewport.getBoundingClientRect();
      tooltip.style.left = `${Math.min(rect.width - 280, e.clientX - rect.left + 14)}px`;
      tooltip.style.top = `${Math.max(64, e.clientY - rect.top - 10)}px`;

      if (obj.userData.wireId) {
        const w = wires.wireMap.get(obj.userData.wireId);
        const entry = w.entry;
        const col = WIRE_COLORS[entry.color] || WIRE_COLORS.white;
        const dst = entry.picPinNum ? `${entry.picBoard} ${entry.picPinName} (pin ${entry.picPinNum})` : entry.picPinName;
        tooltip.innerHTML = `
          <div class="tt-title"><span class="swatch" style="background:${col.css}"></span>${entry.moduleLabel} · ${entry.modulePin} → ${dst}</div>
          <div class="tt-sub">${entry.via !== '—' ? `Via ${entry.via} · ` : ''}${entry.note}</div>
        `;
        tooltip.style.display = 'block';
        if (state.hoveredWireId !== entry.id) {
          state.hoveredWireId = entry.id;
          refreshSceneVisuals();
        }
        return;
      }

      if (obj.userData.customTooltip) {
        const ct = obj.userData.customTooltip;
        const targetWire = obj.userData.hoverWireId || null;
        if (state.hoveredWireId !== targetWire) {
          state.hoveredWireId = targetWire;
          refreshSceneVisuals();
        }
        tooltip.innerHTML = `
          <div class="tt-title">${ct.title}</div>
          <div class="tt-sub">${ct.sub}</div>
        `;
        tooltip.style.display = 'block';
        return;
      }

      if (obj.userData.moduleId) {
        if (obj.userData.moduleId === 'K150' || obj.userData.moduleId === 'LAPTOP') {
          if (state.hoveredWireId) {
            state.hoveredWireId = null;
            refreshSceneVisuals();
          }
          const isK150 = obj.userData.moduleId === 'K150';
          tooltip.innerHTML = `
            <div class="tt-title">${isK150 ? 'K150 PIC Programmer (40-pin ZIF)' : 'Tanta Burners · K150 Programming App'}</div>
            <div class="tt-sub">${isK150 ? 'PIC16F877A (Pin 1 at lever) · USB-B · Config 0x3F72 · Click to Program' : 'Auto-detected K150 (P18A) · board1.hex / board2.hex · Click to open'}</div>
          `;
          tooltip.style.display = 'block';
          return;
        }
        const mod = MODULES[obj.userData.moduleId];
        if (!mod) return;
        if (state.hoveredWireId) {
          state.hoveredWireId = null;
          refreshSceneVisuals();
        }
        tooltip.innerHTML = `
          <div class="tt-title">${mod.name}</div>
          <div class="tt-sub">${mod.size} · Click to inspect pin table & highlight wires</div>
        `;
        tooltip.style.display = 'block';
        return;
      }
    }

    renderer.domElement.style.cursor = 'grab';
    tooltip.style.display = 'none';
    if (state.hoveredWireId) {
      state.hoveredWireId = null;
      refreshSceneVisuals();
    }
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved > 5) return; // ignore orbit drags

    setPointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(getInteractiveMeshes(), false);
    if (hits.length === 0) {
      clearSelection();
      return;
    }

    const obj = hits[0].object;
    if (obj.userData.wireId) {
      state.selectedModuleId = null;
      switchSideTab('netlist');
      selectWire(obj.userData.wireId, false);
    } else if (obj.userData.moduleId === 'K150' || obj.userData.moduleId === 'LAPTOP') {
      setProgrammingMode(true);
    } else if (obj.userData.moduleId) {
      selectModule(obj.userData.moduleId);
    }
  });

  // =========================================================================
  // Toolbar, Filter & Step Mode Bindings
  // =========================================================================
  document.querySelectorAll('[data-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-board]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.boardFilter = btn.dataset.board;
      renderNetlistPanel();
      refreshSceneVisuals();
    });
  });

  document.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-cat]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.catFilter = btn.dataset.cat;
      renderNetlistPanel();
      refreshSceneVisuals();
    });
  });

  function setGarageModeUI(mode) {
    state.garageMode = mode;
    document.querySelectorAll('[data-garage]').forEach((b) => b.classList.toggle('active', b.dataset.garage === mode));
    garage.setMode(mode);
  }

  document.querySelectorAll('[data-garage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setGarageModeUI(btn.dataset.garage);
    });
  });

  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const preset = CAM_PRESETS[btn.dataset.cam];
      if (preset) {
        if (preset.garage && !state.stepMode) setGarageModeUI(preset.garage);
        animateCameraTo(preset.pos, preset.target, 700);
      }
    });
  });

  document.getElementById('btn-labels').addEventListener('click', (e) => {
    state.showLabels = !state.showLabels;
    e.currentTarget.classList.toggle('active', state.showLabels);
  });

  document.getElementById('btn-sidebar').addEventListener('click', (e) => {
    const sb = document.getElementById('sidebar');
    sb.classList.toggle('collapsed');
    e.currentTarget.classList.toggle('active', !sb.classList.contains('collapsed'));
    setTimeout(onResize, 220);
  });

  document.querySelectorAll('.side-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchSideTab(btn.dataset.tab));
  });

  document.getElementById('search-input').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderNetlistPanel();
  });

  // =========================================================================
  // Programming Station ("Program the PICs" Toggle, Info Card & Chip Transfer)
  // =========================================================================
  const controlsHint = document.getElementById('controls-hint');
  const progCard = document.getElementById('programming-card');
  const progBtn = document.getElementById('btn-program-pics');
  const progStatusEl = document.getElementById('prog-status');
  const btnShowIcsp = document.getElementById('btn-show-icsp');

  function setShowICSP(enabled, skipCam) {
    state.showICSP = !!enabled;
    if (registry.icspOverlay) {
      registry.icspOverlay.group.visible = state.showICSP;
    }
    if (btnShowIcsp) {
      btnShowIcsp.classList.toggle('active', state.showICSP);
      btnShowIcsp.textContent = state.showICSP ? 'Hide ICSP' : 'Show ICSP';
    }
    if (state.showICSP && !skipCam) {
      if (state.garageMode === 'solid') setGarageModeUI('xray');
      if (state.boardFilter === 'Board 2') {
        animateCameraTo([218, 122, 165], [134, 12, 68], 650);
      } else {
        animateCameraTo([-218, 122, 165], [-134, 12, 72], 650);
      }
    }
    refreshSceneVisuals();
  }

  if (btnShowIcsp) {
    btnShowIcsp.addEventListener('click', () => setShowICSP(!state.showICSP));
  }

  function updateProgStatus(text, phase) {
    if (!progStatusEl) return;
    progStatusEl.textContent = text;
    progStatusEl.className = 'prog-status' + (phase ? ` phase-${phase}` : '');
  }

  if (programming) {
    programming.onStatus(updateProgStatus);
  }

  function setHexPillUI(which) {
    document.querySelectorAll('[data-hex]').forEach((b) => {
      b.classList.toggle('active', b.dataset.hex === which);
    });
  }

  function setProgrammingMode(enabled) {
    if (!programming) return;
    state.programmingMode = !!enabled;

    if (state.programmingMode) {
      // Close step bar if open so the two bottom overlays never stack
      if (state.stepMode) {
        state.stepMode = false;
        updateStepUI();
      }
      document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
      animateCameraTo(programming.CAM_PRESET.pos, programming.CAM_PRESET.target, 750);
    } else {
      setShowICSP(false, true);
      programming.resetToZIF(true);
      refreshSceneVisuals();
    }

    if (progCard) progCard.classList.toggle('visible', state.programmingMode);
    if (progBtn) progBtn.classList.toggle('prog-active', state.programmingMode);
    controlsHint.classList.toggle('hidden', state.stepMode || state.programmingMode);
  }

  if (progBtn) {
    progBtn.addEventListener('click', () => setProgrammingMode(!state.programmingMode));
  }

  const progCloseBtn = document.getElementById('prog-close');
  if (progCloseBtn) {
    progCloseBtn.addEventListener('click', () => setProgrammingMode(false));
  }

  document.querySelectorAll('[data-hex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!programming) return;
      const which = btn.dataset.hex;
      setHexPillUI(which);
      programming.selectHex(which);
      refreshSceneVisuals();
    });
  });

  const btnProgVerify = document.getElementById('btn-prog-verify');
  if (btnProgVerify) {
    btnProgVerify.addEventListener('click', () => {
      if (!programming) return;
      if (programming.getState().currentLocation !== 'ZIF') {
        programming.resetToZIF(true);
        refreshSceneVisuals();
        animateCameraTo(programming.CAM_PRESET.pos, programming.CAM_PRESET.target, 650);
      }
      programming.triggerVerifyPulse();
    });
  }

  function triggerChipMove(targetPic) {
    if (!programming) return;
    const isB2 = targetPic === 'PIC2';
    setHexPillUI(isB2 ? 'board2' : 'board1');

    // Make sure destination breadboard is visible (reset conflicting board filter)
    if ((isB2 && state.boardFilter === 'Board 1') || (!isB2 && state.boardFilter === 'Board 2')) {
      state.boardFilter = 'all';
      document.querySelectorAll('[data-board]').forEach((b) => b.classList.toggle('active', b.dataset.board === 'all'));
      renderNetlistPanel();
    }
    if (state.garageMode === 'solid') {
      setGarageModeUI('xray');
    }

    // Start viewing the K150 ZIF lift, then glide camera smoothly to target breadboard!
    animateCameraTo(programming.CAM_PRESET.pos, programming.CAM_PRESET.target, 380);
    programming.startTransferTo(targetPic, (landedId) => {
      const cam = programming.BOARD_LANDING_CAMS[landedId];
      if (cam) animateCameraTo(cam.pos, cam.target, 1450);
    });
    refreshSceneVisuals();
  }

  const btnMoveB1 = document.getElementById('btn-move-board1');
  if (btnMoveB1) btnMoveB1.addEventListener('click', () => triggerChipMove('PIC1'));

  const btnMoveB2 = document.getElementById('btn-move-board2');
  if (btnMoveB2) btnMoveB2.addEventListener('click', () => triggerChipMove('PIC2'));

  const btnSeatZif = document.getElementById('btn-seat-zif');
  if (btnSeatZif) {
    btnSeatZif.addEventListener('click', () => {
      if (!programming) return;
      programming.resetToZIF(false);
      refreshSceneVisuals();
      animateCameraTo(programming.CAM_PRESET.pos, programming.CAM_PRESET.target, 700);
    });
  }

  // Step Mode (Section 8 Build Order)
  const stepBar = document.getElementById('step-bar');
  const stepBtn = document.getElementById('btn-step-mode');

  function updateStepUI() {
    if (state.stepMode && state.programmingMode) {
      state.programmingMode = false;
      setShowICSP(false, true);
      if (progCard) progCard.classList.remove('visible');
      if (progBtn) progBtn.classList.remove('prog-active');
      if (programming) programming.resetToZIF(true);
    }
    stepBar.classList.toggle('visible', state.stepMode);
    controlsHint.classList.toggle('hidden', state.stepMode || state.programmingMode);
    stepBtn.classList.toggle('step-active', state.stepMode);

    if (state.stepMode) {
      const s = BUILD_STEPS[state.stepIndex];
      const addedHere = NETLIST.filter((e) => e.step === s.step).length;
      const addedLabel = addedHere > 0 ? `+${addedHere} wires` : 'prep / software / verification';
      document.getElementById('step-title').textContent = `${s.title}  (${state.stepIndex + 1} / ${BUILD_STEPS.length} · ${addedLabel})`;
      document.getElementById('step-desc').textContent = s.desc;
      document.getElementById('step-prev').disabled = state.stepIndex === 0;
      document.getElementById('step-next').disabled = state.stepIndex === BUILD_STEPS.length - 1;

      const prog = document.getElementById('step-progress');
      prog.innerHTML = '';
      BUILD_STEPS.forEach((bs, idx) => {
        const dot = document.createElement('div');
        dot.className = 'step-dot' + (idx < state.stepIndex ? ' done' : idx === state.stepIndex ? ' current' : '');
        dot.title = bs.title;
        dot.addEventListener('click', () => {
          state.stepIndex = idx;
          updateStepUI();
        });
        prog.appendChild(dot);
      });
    }
    renderNetlistPanel();
    refreshSceneVisuals();
  }

  stepBtn.addEventListener('click', () => {
    state.stepMode = !state.stepMode;
    if (state.stepMode) state.stepIndex = 0;
    updateStepUI();
  });
  document.getElementById('step-prev').addEventListener('click', () => {
    if (state.stepIndex > 0) { state.stepIndex--; updateStepUI(); }
  });
  document.getElementById('step-next').addEventListener('click', () => {
    if (state.stepIndex < BUILD_STEPS.length - 1) { state.stepIndex++; updateStepUI(); }
  });
  document.getElementById('step-exit').addEventListener('click', () => {
    state.stepMode = false;
    updateStepUI();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      clearSelection();
      if (state.showICSP) setShowICSP(false, true);
      if (state.programmingMode) setProgrammingMode(false);
    }
    if (state.stepMode && e.key === 'ArrowRight' && state.stepIndex < BUILD_STEPS.length - 1) {
      state.stepIndex++; updateStepUI();
    }
    if (state.stepMode && e.key === 'ArrowLeft' && state.stepIndex > 0) {
      state.stepIndex--; updateStepUI();
    }
  });

  // =========================================================================
  // Resize & Render Loop
  // =========================================================================
  function onResize() {
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(onResize).observe(viewport);
  }

  renderNetlistPanel();
  refreshSceneVisuals();

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const elapsed = clock.getElapsedTime();

    if (camAnim) {
      const t = Math.min(1, (now - camAnim.startTime) / camAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, ease);
      controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, ease);
      if (t >= 1) camAnim = null;
    }

    if (programming) {
      programming.update(now, elapsed);
    }
    if (registry.icspOverlay) {
      registry.icspOverlay.update(elapsed);
    }

    controls.update();
    wires.updateBeacons(getHighlightedWireIds(), elapsed);
    renderer.render(scene, camera);
    updateFloatingLabels();
  }
  animate();

  // Expose debug handle for console inspection
  global.WIRING_APP = {
    state,
    selfCheck,
    selectModule,
    selectWire,
    setGarageModeUI,
    animateCameraTo,
    programming,
    setProgrammingMode,
    setShowICSP,
    triggerChipMove,
    camera,
    controls,
    registry,
    bbs
  };
})(window);
