/**
 * Realistic Procedural 3D Models + Real 3D-Printed Garage STL Loader
 * All on-board parts attach in breadboard local space (so rotated BB1/BB2 align automatically).
 * All off-board modules sit in their exact millimeter pockets inside garage/asm/*.stl.
 */
(function (global) {
  'use strict';

  const PITCH = global.BREADBOARD.PITCH;

  const MAT = {
    silverMetal:  new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 }),
    goldPin:      new THREE.MeshStandardMaterial({ color: 0xe6b83a, roughness: 0.28, metalness: 0.82 }),
    blackPlastic: new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.55, metalness: 0.08 }),
    darkIC:       new THREE.MeshStandardMaterial({ color: 0x191b1f, roughness: 0.5,  metalness: 0.12 }),
    pcbBlue:      new THREE.MeshStandardMaterial({ color: 0x124788, roughness: 0.48, metalness: 0.12 }),
    pcbDarkBlue:  new THREE.MeshStandardMaterial({ color: 0x0d3669, roughness: 0.45, metalness: 0.15 }),
    pcbGreen:     new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.52, metalness: 0.1 }),
    pcbBlack:     new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.45, metalness: 0.15 }),
    copperLead:   new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3,  metalness: 0.8 }),
    capYellow:    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4,  metalness: 0.05 }),
    capTan:       new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.45, metalness: 0.05 }),
    servoBlue:    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.32, metalness: 0.08, transparent: true, opacity: 0.9 }),
    whitePlastic: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5,  metalness: 0.05 })
  };

  function tagModule(group, moduleId) {
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.moduleId = moduleId;
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  function setCustomTooltip(group, title, sub, extraData) {
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.customTooltip = { title, sub };
        if (extraData) {
          Object.assign(obj.userData, extraData);
        }
      }
    });
  }

  function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }

  // Helper: wrap local-space breadboard components in a group synced with bb's transform
  function makeBBAttachedGroup(bb, name) {
    const g = new THREE.Group();
    g.name = name || '';
    g.position.set(bb.originX, 0, bb.originZ);
    g.rotation.y = bb.rotY;
    return g;
  }

  // =========================================================================
  // 0. REAL 3D-PRINTED GARAGE STL LOADER (garage/asm/*.stl embedded base64)
  // =========================================================================
  function base64ToArrayBuffer(b64) {
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  function buildGarageAssembly(scene) {
    const group = new THREE.Group();
    group.name = 'Garage_3D_Printed_Model';
    const partMaterials = [];
    const edgeLines = [];

    if (!global.GARAGE_STL_BASE64 || typeof THREE.STLLoader === 'undefined') {
      console.warn('[Garage] Embedded STL data or STLLoader unavailable — running in breadboard-only fallback mode.');
      scene.add(group);
      return { group, setMode: () => {}, loaded: false, partCount: 0 };
    }

    const loader = new THREE.STLLoader();
    const PART_STYLES = {
      Hall_Left:          { color: 0x64748b, rough: 0.62 },
      Hall_Right:         { color: 0x64748b, rough: 0.62 },
      Gate_Tile:          { color: 0x475569, rough: 0.65 },
      Gate_Unit_Entry:    { color: 0x3b82f6, rough: 0.55 },
      Gate_Unit_Exit:     { color: 0x6366f1, rough: 0.55 },
      Barrier_Arm_Entry:  { color: 0xef4444, rough: 0.45 },
      Barrier_Arm_Exit:   { color: 0xef4444, rough: 0.45 },
      RFID_Kiosk:         { color: 0x0ea5e9, rough: 0.52 },
      Fingerprint_Tower:  { color: 0x14b8a6, rough: 0.52 }
    };

    let count = 0;
    Object.keys(global.GARAGE_STL_BASE64).forEach((name) => {
      try {
        const buf = base64ToArrayBuffer(global.GARAGE_STL_BASE64[name]);
        const geo = loader.parse(buf);
        geo.computeVertexNormals();

        const st = PART_STYLES[name] || { color: 0x64748b, rough: 0.6 };
        const mat = new THREE.MeshStandardMaterial({
          color: st.color,
          roughness: st.rough,
          metalness: 0.08,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        partMaterials.push({ mat, name });

        const mesh = new THREE.Mesh(geo, mat);
        // CAD Z-up (X in 0..384, Y in -180..186, Z up) -> Three.js Y-up centered at X=0, street=+Z
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(-192, 0, 0);
        mesh.receiveShadow = true;
        mesh.name = `STL_${name}`;
        group.add(mesh);

        // Crisp subtle CAD edge lines for X-ray legibility
        const edges = new THREE.EdgesGeometry(geo, 28);
        const lineMat = new THREE.LineBasicMaterial({
          color: st.color,
          transparent: true,
          opacity: 0.42
        });
        const line = new THREE.LineSegments(edges, lineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(-192, 0, 0);
        group.add(line);
        edgeLines.push(line);

        count++;
      } catch (err) {
        console.error(`[Garage] Failed to parse STL ${name}:`, err);
      }
    });

    scene.add(group);

    function setMode(mode) {
      if (mode === 'hidden') {
        group.visible = false;
      } else if (mode === 'solid') {
        group.visible = true;
        partMaterials.forEach(({ mat }) => {
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.depthWrite = true;
          mat.needsUpdate = true;
        });
        edgeLines.forEach((l) => {
          l.visible = true;
          l.material.opacity = 0.22;
        });
      } else {
        // 'xray' (default): translucent CAD shell showing all internal sensors & cable routes!
        group.visible = true;
        partMaterials.forEach(({ mat, name }) => {
          mat.transparent = true;
          mat.opacity = name.startsWith('Barrier_Arm') ? 0.78 : 0.30;
          mat.depthWrite = false;
          mat.needsUpdate = true;
        });
        edgeLines.forEach((l) => {
          l.visible = true;
          l.material.opacity = 0.42;
        });
      }
    }

    setMode('xray');
    return { group, setMode, loaded: count > 0, partCount: count };
  }

  // =========================================================================
  // 1. PIC16F877A (40-pin 0.6" DIP) — built in Breadboard local space!
  // =========================================================================
  function buildPIC16F877A(bb, startCol, moduleId, labelTitle) {
    const group = makeBBAttachedGroup(bb, moduleId);

    const p1 = bb.getHoleLocal('d', startCol);
    const p20 = bb.getHoleLocal('d', startCol + 19);
    const p40 = bb.getHoleLocal('h', startCol);
    const cx = (p1.x + p20.x) / 2;
    const cz = (p1.z + p40.z) / 2;
    const y0 = bb.topY;

    const bodyLen = 52.0;
    const bodyWid = 13.6;
    const bodyH = 4.2;

    const topTex = makeCanvasTex(1024, 280, (ctx, W, H) => {
      ctx.fillStyle = '#1b1d22';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0d0e11';
      ctx.beginPath();
      ctx.arc(0, H / 2, 34, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.strokeStyle = '#3f4450';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#d1d5db';
      ctx.beginPath();
      ctx.arc(44, H - 52, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PIC16F877A-I/P', W / 2, H / 2 - 18);

      ctx.fillStyle = '#9ca3af';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`${labelTitle}  •  20 MHz`, W / 2, H / 2 + 20);

      const pinout = global.PARKING_DATA.PIC_PINOUT;
      ctx.font = 'bold 14px monospace';
      const padX = 36;
      const stepX = (W - padX * 2) / 19;

      pinout.forEach((p) => {
        const px = padX + p.offset * stepX;
        const shortN = p.name.split('/')[0].replace(' (OD)', '');
        if (p.side === 'bottom') {
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(String(p.pin), px, H - 14);
          ctx.fillStyle = '#38bdf8';
          ctx.fillText(shortN, px, H - 34);
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(String(p.pin), px, 14);
          ctx.fillStyle = '#38bdf8';
          ctx.fillText(shortN, px, 34);
        }
      });
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, bodyH, bodyWid), [
      MAT.darkIC, MAT.darkIC,
      new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.45, metalness: 0.1 }),
      MAT.darkIC, MAT.darkIC, MAT.darkIC
    ]);
    body.position.set(cx, y0 + 2.6 + bodyH / 2, cz);
    group.add(body);

    const legGeo = new THREE.BoxGeometry(0.65, 3.6, 0.55);
    const shoulderGeo = new THREE.BoxGeometry(0.95, 0.7, 1.3);
    for (let i = 0; i < 20; i++) {
      const x = p1.x + i * PITCH;
      const legB = new THREE.Mesh(legGeo, MAT.silverMetal);
      legB.position.set(x, y0 + 1.8, p1.z);
      group.add(legB);
      const shB = new THREE.Mesh(shoulderGeo, MAT.silverMetal);
      shB.position.set(x, y0 + 3.4, p1.z - 0.5);
      group.add(shB);

      const legT = new THREE.Mesh(legGeo, MAT.silverMetal);
      legT.position.set(x, y0 + 1.8, p40.z);
      group.add(legT);
      const shT = new THREE.Mesh(shoulderGeo, MAT.silverMetal);
      shT.position.set(x, y0 + 3.4, p40.z + 0.5);
      group.add(shT);
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 11, cz) };
  }

  // =========================================================================
  // 2. Discrete Passives (built in local OR world space using endpoints pA, pB)
  // =========================================================================
  const BAND_COLORS = {
    black: 0x111111, brown: 0x7c3f1d, red: 0xdc2626, orange: 0xf97316,
    yellow: 0xeab308, green: 0x16a34a, blue: 0x2563eb, violet: 0x7c3aed,
    grey: 0x6b7280, white: 0xf8fafc, gold: 0xd4af37
  };

  function buildResistor(pA, pB, bands, moduleId, heightLift) {
    const group = new THREE.Group();
    const lift = heightLift || 3.4;
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const span = dir.length();

    const leadRad = 0.28;
    [pA, pB].forEach((pt) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(leadRad, leadRad, lift, 8), MAT.copperLead);
      leg.position.set(pt.x, pt.y + lift / 2, pt.z);
      group.add(leg);
    });

    const horiz = new THREE.Mesh(new THREE.CylinderGeometry(leadRad, leadRad, span, 8), MAT.copperLead);
    horiz.position.set(mid.x, pA.y + lift, mid.z);
    horiz.rotation.x = Math.PI / 2;
    horiz.rotation.z = -Math.atan2(dir.x, dir.z);
    group.add(horiz);

    const bodyLen = Math.min(6.2, span * 0.72);
    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(mid.x, pA.y + lift, mid.z);
    bodyGroup.rotation.y = Math.atan2(dir.x, dir.z);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe6cfa8, roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, bodyLen, 14), bodyMat);
    body.rotation.x = Math.PI / 2;
    bodyGroup.add(body);

    [-1, 1].forEach((s) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.16, 12, 8), bodyMat);
      cap.position.z = s * (bodyLen / 2);
      bodyGroup.add(cap);
    });

    const bandZ = [-0.32, -0.1, 0.12, 0.34];
    (bands || ['brown', 'black', 'red', 'gold']).forEach((bName, i) => {
      const bMat = new THREE.MeshStandardMaterial({ color: BAND_COLORS[bName] || 0x111111, roughness: 0.4 });
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.55, 14), bMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.z = bandZ[i] * bodyLen;
      bodyGroup.add(ring);
    });

    group.add(bodyGroup);
    if (moduleId) tagModule(group, moduleId);
    return group;
  }

  function buildCrystal20MHz(pA, pB, moduleId) {
    const group = new THREE.Group();
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    [pA, pB].forEach((pt) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 2.6, 8), MAT.silverMetal);
      leg.position.set(pt.x, pt.y + 1.3, pt.z);
      group.add(leg);
    });
    const canTex = makeCanvasTex(256, 96, (ctx, W, H) => {
      ctx.fillStyle = '#d8dde6';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1f2937';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('20.000M', W / 2, H / 2);
    });
    const canMatTop = new THREE.MeshStandardMaterial({ map: canTex, roughness: 0.22, metalness: 0.8 });
    const can = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.6, 3.8), [
      MAT.silverMetal, MAT.silverMetal, canMatTop, MAT.silverMetal, MAT.silverMetal, MAT.silverMetal
    ]);
    can.position.set(mid.x, pA.y + 4.0, mid.z);
    group.add(can);
    [-4.8, 4.8].forEach((dx) => {
      const end = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 3.6, 14), MAT.silverMetal);
      end.position.set(mid.x + dx, pA.y + 4.0, mid.z);
      group.add(end);
    });
    if (moduleId) tagModule(group, moduleId);
    return group;
  }

  function buildCeramicCap(pA, pB, is100nF, moduleId) {
    const group = new THREE.Group();
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(pB, pA);
    [pA, pB].forEach((pt) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 3.2, 8), MAT.copperLead);
      leg.position.set(pt.x, pt.y + 1.6, pt.z);
      group.add(leg);
    });
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 1.4, 16),
      is100nF ? MAT.capYellow : MAT.capTan
    );
    disc.position.set(mid.x, pA.y + 4.5, mid.z);
    disc.rotation.z = Math.PI / 2;
    disc.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI / 2;
    group.add(disc);
    if (moduleId) tagModule(group, moduleId);
    return group;
  }

  function buildElectrolyticCap(pPos, pNeg, label, sizeOpt, moduleId, customTooltip) {
    const group = new THREE.Group();
    const mid = new THREE.Vector3().addVectors(pPos, pNeg).multiplyScalar(0.5);
    const isLarge = sizeOpt === true || sizeOpt === 'large';
    const isMedium = sizeOpt === 'medium';
    const rad = isLarge ? 5.0 : isMedium ? 3.8 : 3.1;
    const h = isLarge ? 15.5 : isMedium ? 12.2 : 10.2;

    [pPos, pNeg].forEach((pt) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.5, 8), MAT.silverMetal);
      leg.position.set(pt.x, pt.y + 1.25, pt.z);
      group.add(leg);
    });

    const sideTex = makeCanvasTex(256, 128, (ctx, W, H) => {
      ctx.fillStyle = isLarge ? '#111827' : isMedium ? '#172554' : '#1e3a8a';
      ctx.fillRect(0, 0, W, H);
      // White negative stripe centered at x = 228 (u = 228/256)
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(W - 44, 0, 32, H);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('−', W - 28, 36);
      ctx.fillText('−', W - 28, 76);
      ctx.fillText('−', W - 28, 112);

      // Draw crisp label on two faces so capacitance is legible from every angle
      [44, 146].forEach((cx) => {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, cx, 54);
        ctx.font = 'bold 17px monospace';
        ctx.fillStyle = '#93c5fd';
        ctx.fillText('16V', cx, 86);
      });
    });

    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(rad, rad, h, 24),
      [
        new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.32, metalness: 0.25 }),
        MAT.silverMetal,
        MAT.blackPlastic
      ]
    );
    cyl.position.set(mid.x, pPos.y + 2.2 + h / 2, mid.z);
    // Align the white '−' stripe (canvas u = 228/256) directly onto the negative (pNeg) leg side
    const targetTheta = Math.atan2(pNeg.x - pPos.x, pNeg.z - pPos.z);
    const stripeTheta = (228 / 256) * Math.PI * 2;
    cyl.rotation.y = targetTheta - stripeTheta;
    group.add(cyl);
    if (moduleId) tagModule(group, moduleId);
    if (customTooltip) setCustomTooltip(group, customTooltip.title, customTooltip.sub, customTooltip.extra);
    return group;
  }

  function buildMCLRPullup(bb, mclrCol, vccCol, moduleId, boardLabel, wireId) {
    const group = new THREE.Group();
    const pMclr = bb.getHoleLocal('b', mclrCol);
    const pVcc = bb.getHoleLocal('b', vccCol);

    // Keep the exact 10 kΩ pull-up resistor (brown-black-orange-gold) from MCLR pin 1 to +5 V leg
    const res = buildResistor(pMclr, pVcc, ['brown', 'black', 'orange', 'gold'], moduleId, 3.6);
    group.add(res);

    // Visually identifiable amber sleeve + pull-tab flag on the +5 V leg (unplug before ICSP!)
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.1
    });
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.2, 14), amberMat);
    sleeve.position.set(pVcc.x, pVcc.y + 1.8, pVcc.z);
    group.add(sleeve);

    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.32, 10, 20), amberMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(pVcc.x, pVcc.y + 3.6, pVcc.z);
    group.add(collarRing);

    // Compact flag tag offset slightly toward the empty adjacent column (col-1) so the MCLR jumper never clips it
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.8, 8), amberMat);
    stem.position.set(pVcc.x - 1.1, pVcc.y + 5.7, pVcc.z);
    stem.rotation.z = 0.44;
    group.add(stem);

    const flagTex = makeCanvasTex(256, 96, (ctx, W, H) => {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('10k +5V LEG', W / 2, 36);
      ctx.fillStyle = '#fed7aa';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('UNPLUG FOR ICSP', W / 2, 72);
    });
    const flagMat = new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 4.4), flagMat);
    flag.position.set(pVcc.x - 3.6, pVcc.y + 9.2, pVcc.z + 1.8);
    flag.rotation.y = Math.PI * 0.36;
    group.add(flag);

    tagModule(group, moduleId);
    setCustomTooltip(
      group,
      `10 kΩ MCLR Pull-Up (+5 V leg · ${boardLabel})`,
      'Unplug this leg from +5 V before ICSP programming; plug it back after. (No protection diode — prevents K150 ~13 V VPP back-feeding +5 V.)',
      { hoverWireId: wireId, isMclrLeg: true }
    );
    return group;
  }

  function buildICSPHighlightOverlay(scene, bbs) {
    const group = new THREE.Group();
    group.name = 'ICSP_Highlight_Overlay';
    group.visible = false;

    const pulseItems = [];
    const anchors = [];

    const PIN_SPECS = [
      { pin: 1,  label: '1: MCLR/VPP', side: 'd', offset: 0,  color: 0xe879f9 },
      { pin: 11, label: '11: VDD',     side: 'd', offset: 10, color: 0xef4444 },
      { pin: 12, label: '12: VSS/GND', side: 'd', offset: 11, color: 0x38bdf8 },
      { pin: 31, label: '31: VSS/GND', side: 'h', offset: 9,  color: 0x38bdf8 },
      { pin: 32, label: '32: VDD',     side: 'h', offset: 8,  color: 0xef4444 },
      { pin: 39, label: '39: RB6/PGC', side: 'h', offset: 1,  color: 0x22c55e },
      { pin: 40, label: '40: RB7/PGD', side: 'h', offset: 0,  color: 0xeab308 }
    ];

    const boards = [
      { bb: bbs.BB1, startCol: 16, vccCol: 14, tag: 'B1', board: 'Board 1' },
      { bb: bbs.BB2, startCol: 14, vccCol: 12, tag: 'B2', board: 'Board 2' }
    ];

    boards.forEach(({ bb, startCol, vccCol, tag, board }) => {
      PIN_SPECS.forEach((sp) => {
        const pos = bb.getHoleWorld(sp.side, startCol + sp.offset);
        const marker = new THREE.Group();
        marker.position.set(pos.x, pos.y + 4.4, pos.z);

        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(1.55, 14, 10),
          new THREE.MeshBasicMaterial({ color: sp.color, transparent: true, opacity: 0.95, depthTest: false })
        );
        dot.renderOrder = 995;

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.9, 3.0, 20),
          new THREE.MeshBasicMaterial({ color: sp.color, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthTest: false })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.renderOrder = 995;

        marker.add(dot, ring);
        group.add(marker);
        pulseItems.push({ obj: marker, baseScale: 1.0, phase: sp.pin * 0.4 });
      });

      // Highlight the 10 kΩ MCLR pull-up's +5 V leg prominently!
      const legPos = bb.getHoleWorld('b', vccCol);
      const legBeacon = new THREE.Group();
      legBeacon.position.set(legPos.x, legPos.y + 4.2, legPos.z);

      const core = new THREE.Mesh(
        new THREE.SphereGeometry(2.3, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.96, depthTest: false })
      );
      core.renderOrder = 998;

      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(3.2, 4.9, 24),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false })
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.renderOrder = 998;

      legBeacon.add(core, outerRing);
      group.add(legBeacon);
      pulseItems.push({ obj: legBeacon, baseScale: 1.05, phase: 0 });

      anchors.push({
        id: `ICSP_LEG_${tag}`,
        board,
        text: `⚠ ${tag} 10k +5V leg (Unplug for ICSP)`,
        pos: new THREE.Vector3(legPos.x, legPos.y + 13.5, legPos.z)
      });
    });

    scene.add(group);
    return {
      group,
      anchors,
      update(elapsedSec) {
        if (!group.visible) return;
        for (let i = 0; i < pulseItems.length; i++) {
          const it = pulseItems[i];
          const s = it.baseScale * (1 + 0.18 * Math.sin(elapsedSec * 5.2 + it.phase));
          it.obj.scale.setScalar(s);
        }
      }
    };
  }

  function buildLED(pAnode, pCathode, colorHex, moduleId) {
    const group = new THREE.Group();
    const mid = new THREE.Vector3().addVectors(pAnode, pCathode).multiplyScalar(0.5);
    [pAnode, pCathode].forEach((pt) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 5.0, 8), MAT.silverMetal);
      leg.position.set(pt.x, pt.y + 2.5, pt.z);
      group.add(leg);
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: colorHex, emissive: colorHex, emissiveIntensity: 0.48,
      roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.92
    });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.0, 18), ledMat);
    rim.position.set(mid.x, pAnode.y + 5.2, mid.z);
    group.add(rim);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 5.0, 18), ledMat);
    body.position.set(mid.x, pAnode.y + 8.0, mid.z);
    group.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), ledMat);
    dome.position.set(mid.x, pAnode.y + 10.5, mid.z);
    group.add(dome);
    if (moduleId) tagModule(group, moduleId);
    return group;
  }

  function buildPushButton(bb, colLeft, colRight, capColor, label, moduleId) {
    const group = makeBBAttachedGroup(bb, `Btn_${label}`);
    const p1 = bb.getHoleLocal('e', colLeft);
    const p2 = bb.getHoleLocal('f', colRight);
    const cx = (p1.x + p2.x) / 2;
    const cz = (p1.z + p2.z) / 2;
    const y0 = bb.topY;

    [colLeft, colRight].forEach((c) => {
      ['e', 'f'].forEach((r) => {
        const pt = bb.getHoleLocal(r, c);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, 0.5), MAT.silverMetal);
        leg.position.set(pt.x, y0 + 1.2, pt.z);
        group.add(leg);
      });
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.6, 6.6), MAT.blackPlastic);
    base.position.set(cx, y0 + 2.4, cz);
    group.add(base);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.5, 6.2), MAT.silverMetal);
    plate.position.set(cx, y0 + 4.35, cz);
    group.add(plate);

    const capTex = makeCanvasTex(128, 128, (ctx, W, H) => {
      ctx.fillStyle = capColor;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, W / 2, H / 2);
    });
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.5, 2.4, 18),
      [
        new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.4 })
      ]
    );
    cap.position.set(cx, y0 + 5.7, cz);
    group.add(cap);

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 9, cz) };
  }

  function buildICSPHeader(bb, startCol, moduleId, labelText) {
    const group = makeBBAttachedGroup(bb, moduleId);
    const y0 = bb.topY;
    const pFirst = bb.getHoleLocal('j', startCol);
    const pLast = bb.getHoleLocal('j', startCol + 4);
    const cx = (pFirst.x + pLast.x) / 2;

    const housing = new THREE.Mesh(new THREE.BoxGeometry(5 * PITCH, 2.6, 2.6), MAT.blackPlastic);
    housing.position.set(cx, y0 + 1.3, pFirst.z);
    group.add(housing);

    const names = ['VPP', 'VDD', 'GND', 'PGD', 'PGC'];
    for (let i = 0; i < 5; i++) {
      const pt = bb.getHoleLocal('j', startCol + i);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 9.0, 0.64), MAT.goldPin);
      pin.position.set(pt.x, y0 + 4.5, pt.z);
      group.add(pin);
    }

    const tagTex = makeCanvasTex(256, 64, (ctx, W, H) => {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(labelText, W / 2, 22);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 16px monospace';
      names.forEach((n, i) => ctx.fillText(n, 26 + i * 51, 48));
    });
    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(5 * PITCH + 2, 3.8),
      new THREE.MeshBasicMaterial({ map: tagTex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    );
    tag.rotation.x = -Math.PI / 2;
    tag.position.set(cx, y0 + 0.15, pFirst.z - 3.2);
    group.add(tag);

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 18, pFirst.z - 10) };
  }

  // =========================================================================
  // 3. On-Board Breakout Modules (in Breadboard local space!)
  // =========================================================================
  function buildAMS1117(bb, startCol, moduleId) {
    const group = makeBBAttachedGroup(bb, moduleId);
    const p1 = bb.getHoleLocal('c', startCol);
    const p3 = bb.getHoleLocal('c', startCol + 2);
    const cx = (p1.x + p3.x) / 2;
    const cz = p1.z - 4.0;
    const y0 = bb.topY;

    const tex = makeCanvasTex(256, 160, (ctx, W, H) => {
      ctx.fillStyle = '#0f4c81';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('AMS1117', W / 2, 32);
      ctx.fillStyle = '#fb923c';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('3.3V', W / 2, 66);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('IN GND OUT', W / 2, H - 18);
    });
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 1.6, 11.5),
      [MAT.pcbBlue, MAT.pcbBlue, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }), MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue]
    );
    pcb.position.set(cx, y0 + 4.2, cz);
    group.add(pcb);

    const reg = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.6, 3.2), MAT.darkIC);
    reg.position.set(cx, y0 + 5.7, cz);
    group.add(reg);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 1.4), MAT.silverMetal);
    tab.position.set(cx, y0 + 5.3, cz - 2.0);
    group.add(tab);

    for (let i = 0; i < 3; i++) {
      const pt = bb.getHoleLocal('c', startCol + i);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 4.4, 0.64), MAT.goldPin);
      pin.position.set(pt.x, y0 + 2.2, pt.z);
      group.add(pin);
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 10, cz + 18) };
  }

  function buildSN74LS245N(bb, startCol, moduleId) {
    const group = makeBBAttachedGroup(bb, moduleId);
    const p1  = bb.getHoleLocal('e', startCol);
    const p10 = bb.getHoleLocal('e', startCol + 9);
    const p20 = bb.getHoleLocal('f', startCol);
    const cx = (p1.x + p10.x) / 2;
    const cz = (p1.z + p20.z) / 2;
    const y0 = bb.topY;

    // Standard 20-pin 0.300" DIP (straddles centre channel across rows e and f)
    const bodyLen = 25.4;
    const bodyWid = 6.5;
    const bodyH = 3.6;

    const topTex = makeCanvasTex(640, 220, (ctx, W, H) => {
      ctx.fillStyle = '#1b1d22';
      ctx.fillRect(0, 0, W, H);

      // Pin 1 semicircular orientation notch on left edge
      ctx.fillStyle = '#090a0d';
      ctx.beginPath();
      ctx.arc(0, H / 2, 26, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Pin 1 circular indent near bottom-left (DIR pin 1)
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(36, H - 56, 7, 0, Math.PI * 2);
      ctx.fill();

      // Laser-etched TI SN74LS245N marking
      ctx.fillStyle = '#f1f5f9';
      ctx.font = 'bold 30px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SN74LS245N', W / 2 + 6, H / 2 - 14);

      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 17px monospace';
      ctx.fillText('TI · 3.3V→5V (A→B)', W / 2 + 6, H / 2 + 16);

      // Top row (pins 20..11 left-to-right) and bottom row (pins 1..10 left-to-right)
      const topPins = [
        { n: '20', s: 'VCC', c: '#f87171' },
        { n: '19', s: '/OE', c: '#94a3b8' },
        { n: '18', s: 'B1',  c: '#38bdf8' },
        { n: '17', s: 'B2',  c: '#38bdf8' },
        { n: '16', s: 'B3',  c: '#475569' },
        { n: '15', s: 'B4',  c: '#475569' },
        { n: '14', s: 'B5',  c: '#475569' },
        { n: '13', s: 'B6',  c: '#475569' },
        { n: '12', s: 'B7',  c: '#475569' },
        { n: '11', s: 'B8',  c: '#475569' }
      ];
      const botPins = [
        { n: '1',  s: 'DIR', c: '#f87171' },
        { n: '2',  s: 'A1',  c: '#fbbf24' },
        { n: '3',  s: 'A2',  c: '#fbbf24' },
        { n: '4',  s: 'A3',  c: '#64748b' },
        { n: '5',  s: 'A4',  c: '#64748b' },
        { n: '6',  s: 'A5',  c: '#64748b' },
        { n: '7',  s: 'A6',  c: '#64748b' },
        { n: '8',  s: 'A7',  c: '#64748b' },
        { n: '9',  s: 'A8',  c: '#64748b' },
        { n: '10', s: 'GND', c: '#94a3b8' }
      ];

      const padX = 38;
      const stepX = (W - padX * 2) / 9;
      ctx.font = 'bold 14px monospace';
      for (let i = 0; i < 10; i++) {
        const px = padX + i * stepX;
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(topPins[i].n, px, 14);
        ctx.fillStyle = topPins[i].c;
        ctx.fillText(topPins[i].s, px, 32);

        ctx.fillStyle = '#94a3b8';
        ctx.fillText(botPins[i].n, px, H - 14);
        ctx.fillStyle = botPins[i].c;
        ctx.fillText(botPins[i].s, px, H - 32);
      }
    });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bodyLen, bodyH, bodyWid),
      [
        MAT.darkIC, MAT.darkIC,
        new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.44, metalness: 0.12 }),
        MAT.darkIC, MAT.darkIC, MAT.darkIC
      ]
    );
    body.position.set(cx, y0 + 2.4 + bodyH / 2, cz);
    group.add(body);

    // 20 DIP legs + shoulders straddling rows e (pins 1–10) and f (pins 20–11)
    const legGeo = new THREE.BoxGeometry(0.62, 3.4, 0.52);
    const shoulderGeo = new THREE.BoxGeometry(0.92, 0.65, 1.15);
    for (let i = 0; i < 10; i++) {
      const x = p1.x + i * PITCH;
      const legB = new THREE.Mesh(legGeo, MAT.silverMetal);
      legB.position.set(x, y0 + 1.7, p1.z);
      group.add(legB);
      const shB = new THREE.Mesh(shoulderGeo, MAT.silverMetal);
      shB.position.set(x, y0 + 3.2, p1.z - 0.45);
      group.add(shB);

      const legT = new THREE.Mesh(legGeo, MAT.silverMetal);
      legT.position.set(x, y0 + 1.7, p20.z);
      group.add(legT);
      const shT = new THREE.Mesh(shoulderGeo, MAT.silverMetal);
      shT.position.set(x, y0 + 3.2, p20.z + 0.45);
      group.add(shT);
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 11, cz) };
  }

  function buildContrastPot10k(bb, startCol, moduleId) {
    const group = makeBBAttachedGroup(bb, 'ContrastPot10k');
    const pMid = bb.getHoleLocal('g', startCol + 1);
    const y0 = bb.topY;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(9.5, 9.5, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    body.position.set(pMid.x, y0 + 5.2, pMid.z);
    group.add(body);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.0, 18), MAT.whitePlastic);
    dial.position.set(pMid.x, y0 + 10.1, pMid.z);
    group.add(dial);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.8), MAT.blackPlastic);
    slot.position.set(pMid.x, y0 + 10.6, pMid.z);
    group.add(slot);

    for (let i = 0; i < 3; i++) {
      const pt = bb.getHoleLocal('g', startCol + i);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.6, 0.45), MAT.silverMetal);
      pin.position.set(pt.x, y0 + 1.3, pt.z);
      group.add(pin);
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(pMid.x, y0 + 12, pMid.z) };
  }

  function buildAT24C256(bb, startCol, moduleId) {
    const group = makeBBAttachedGroup(bb, moduleId);
    const p1 = bb.getHoleLocal('g', startCol);
    const p4 = bb.getHoleLocal('g', startCol + 3);
    const cx = (p1.x + p4.x) / 2;
    const cz = p1.z + 4.5;
    const y0 = bb.topY;

    const tex = makeCanvasTex(256, 384, (ctx, W, H) => {
      ctx.fillStyle = '#0d4a8a';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('AT24C256', W / 2, 120);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('I2C EEPROM', W / 2, 154);
      ctx.fillText('0x50', W / 2, 186);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 20px monospace';
      ['VCC', 'GND', 'SCL', 'SDA'].forEach((n, i) => ctx.fillText(n, 36 + i * 61, 36));
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '16px monospace';
      ctx.fillText('A0 A1 A2 WP=GND', W / 2, H - 24);
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 1.6, 17.5),
      [MAT.pcbBlue, MAT.pcbBlue, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }), MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue]
    );
    pcb.position.set(cx, y0 + 4.4, cz);
    group.add(pcb);

    const ic = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 6.2), MAT.darkIC);
    ic.position.set(cx, y0 + 6.1, cz + 1.0);
    group.add(ic);

    for (let i = 0; i < 4; i++) {
      const pt = bb.getHoleLocal('g', startCol + i);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 4.6, 0.64), MAT.goldPin);
      pin.position.set(pt.x, y0 + 2.3, pt.z);
      group.add(pin);
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 10, cz) };
  }

  function buildDFPlayerMini(bb, startCol, moduleId) {
    const group = makeBBAttachedGroup(bb, moduleId);
    const p1 = bb.getHoleLocal('c', startCol);
    const p8 = bb.getHoleLocal('c', startCol + 7);
    const p16 = bb.getHoleLocal('h', startCol);
    const cx = (p1.x + p8.x) / 2;
    const cz = (p1.z + p16.z) / 2;
    const y0 = bb.topY;

    const tex = makeCanvasTex(320, 320, (ctx, W, H) => {
      ctx.fillStyle = '#181a1f';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DFPlayer Mini', W / 2, 46);

      const botPins = ['VCC', 'RX', 'TX', 'DR', 'DL', 'S1', 'GND', 'S2'];
      const topPins = ['BSY', 'U-', 'U+', 'K2', 'K1', 'I2', 'GND', 'I1'];
      ctx.font = 'bold 14px monospace';
      for (let i = 0; i < 8; i++) {
        const px = 26 + i * 38;
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(botPins[i], px, H - 16);
        ctx.fillStyle = '#9ca3af';
        ctx.fillText(topPins[i], px, 18);
      }
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(20.8, 1.8, 20.5),
      [MAT.pcbBlack, MAT.pcbBlack, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }), MAT.pcbBlack, MAT.pcbBlack, MAT.pcbBlack]
    );
    pcb.position.set(cx, y0 + 4.4, cz);
    group.add(pcb);

    const sdSlot = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.2, 12.0), MAT.silverMetal);
    sdSlot.position.set(cx + 1.5, y0 + 6.4, cz + 0.5);
    group.add(sdSlot);
    const sdCard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 9.5), MAT.darkIC);
    sdCard.position.set(cx + 9.2, y0 + 6.3, cz + 0.5);
    group.add(sdCard);

    for (let i = 0; i < 8; i++) {
      ['c', 'h'].forEach((r) => {
        const pt = bb.getHoleLocal(r, startCol + i);
        const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 4.6, 0.64), MAT.goldPin);
        pin.position.set(pt.x, y0 + 2.3, pt.z);
        group.add(pin);
      });
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 12, cz) };
  }

  // =========================================================================
  // 4. Off-Board Modules Placed Inside Their EXACT 3D-Printed Garage Pockets!
  // =========================================================================

  // RC522 upright portrait inside RFID_Kiosk at (0, 56, 66.3), antenna facing ±X, header pointing DOWN
  function buildRC522InKiosk(x, y, z, pinRegistry, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const H = 59.5, D = 39.0, T = 1.6;
    const faceTex = makeCanvasTex(420, 640, (ctx, w, h) => {
      ctx.fillStyle = '#0e4b94';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 5;
      const acx = w / 2, acy = h * 0.36;
      for (let r = 24; r <= 104; r += 22) {
        ctx.beginPath(); ctx.arc(acx, acy, r, -0.7, 0.7); ctx.stroke();
        ctx.beginPath(); ctx.arc(acx, acy, r, Math.PI - 0.7, Math.PI + 0.7); ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RFID-RC522', w / 2, h * 0.66);
      ctx.fillStyle = '#fb923c';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('3.3V ONLY!', w / 2, h * 0.74);
    });
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42 });

    const pcb = new THREE.Mesh(new THREE.BoxGeometry(T, H, D), [
      faceMat, faceMat, MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue
    ]);
    group.add(pcb);

    // 8-pin right-angle header at bottom edge pointing DOWN into median spine channel
    const pinNames = ['SDA', 'SCK', 'MOSI', 'MISO', 'IRQ', 'GND', 'RST', '3.3V'];
    pinRegistry.RC522 = {};
    const startZ = -((7 * PITCH) / 2);
    const pinY = -H / 2 - 2.5;
    pinNames.forEach((name, i) => {
      const lz = startZ + i * PITCH;
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 6.5, 0.64), MAT.goldPin);
      pin.position.set(0, pinY, lz);
      group.add(pin);
      pinRegistry.RC522[name] = new THREE.Vector3(x, y + pinY - 3.0, z + lz);
    });

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, y + 36, z) };
  }

  // R307 upright window-UP inside Fingerprint_Tower at (0, 34, 106.5), 6-wire lead dropping DOWN
  function buildR307InTower(x, y, z, pinRegistry, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    // 20 × 44.1 × 23.5 mm vertical (finger window on +Y top!)
    const housing = new THREE.Mesh(new THREE.BoxGeometry(19.2, 42.0, 22.8), MAT.blackPlastic);
    group.add(housing);

    const glassTex = makeCanvasTex(160, 200, (ctx, W, H) => {
      const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 95);
      g.addColorStop(0, '#38bdf8');
      g.addColorStop(0.55, '#1d4ed8');
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(224,242,254,0.5)';
      ctx.lineWidth = 3;
      for (let r = 14; r <= 56; r += 11) {
        ctx.beginPath();
        ctx.ellipse(W / 2, H / 2, r * 0.75, r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    const windowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(15.5, 2.0, 19.0),
      new THREE.MeshStandardMaterial({
        map: glassTex, emissive: 0x0ea5e9, emissiveIntensity: 0.45, roughness: 0.15
      })
    );
    windowMesh.position.set(0, 21.6, 0);
    group.add(windowMesh);

    // 6-wire JST plug at bottom pointing down into gate tile drop-through hole
    const jst = new THREE.Mesh(new THREE.BoxGeometry(14.5, 5.0, 4.2), MAT.whitePlastic);
    jst.position.set(0, -23.0, 0);
    group.add(jst);

    const pinNames = ['5V', 'GND', 'TXD', 'RXD', 'TOUCH', '3.3VT'];
    const leadColors = [0xd93838, 0x262930, 0xf8fafc, 0x94a3b8, 0x3b82f6, 0xf97316];
    pinRegistry.R307 = {};
    pinNames.forEach((name, i) => {
      const lx = -6.35 + i * PITCH;
      const stub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 6.0, 8),
        new THREE.MeshStandardMaterial({ color: leadColors[i], roughness: 0.5 })
      );
      stub.position.set(lx, -27.5, 0);
      group.add(stub);
      pinRegistry.R307[name] = new THREE.Vector3(x + lx, y - 30.0, z);
    });

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, y + 26, z) };
  }

  // 16×2 LCD mounted upright in Hall_Right front wall at (112, 55, -4) facing +Z!
  function buildLCDInWall(x, y, z, pinRegistry, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const W = 80.0, H = 36.0, T = 2.0;
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), MAT.pcbGreen);
    group.add(pcb);

    // Black bezel protruding slightly through the wall window toward +Z (street viewer)
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(71.3, 25.2, 7.5), MAT.blackPlastic);
    bezel.position.set(0.15, -1.1, 3.8);
    group.add(bezel);

    const lcdTex = makeCanvasTex(640, 200, (ctx, w, h) => {
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(20, 83, 45, 0.14)';
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 16; col++) {
          ctx.fillRect(20 + col * 37.5, 22 + row * 82, 32, 68);
        }
      }
      ctx.fillStyle = '#0f2912';
      ctx.font = 'bold 48px "Courier New", monospace';
      ctx.textBaseline = 'top';
      ctx.fillText('SMART PARKING   ', 22, 30);
      ctx.fillText('FREE: 8   14:30 ', 22, 112);
    });
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(64.5, 16.0),
      new THREE.MeshStandardMaterial({
        map: lcdTex, emissive: 0x65a30d, emissiveIntensity: 0.4, roughness: 0.25
      })
    );
    screen.position.set(0.15, -1.1, 7.65);
    group.add(screen);

    // 16-pin header along top-back edge (pointing -Z into hall interior, then routed to right corner)
    const pinNames = ['VSS', 'VDD', 'V0', 'RS', 'RW', 'E', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A', 'K'];
    pinRegistry.LCD1602 = {};
    const startX = -((15 * PITCH) / 2) - 8;
    const pinY = H / 2 - 2.5;

    const strip = new THREE.Mesh(new THREE.BoxGeometry(16 * PITCH + 1.5, 2.5, 2.5), MAT.blackPlastic);
    strip.position.set(startX + 7.5 * PITCH, pinY, -2.0);
    group.add(strip);

    pinNames.forEach((name, i) => {
      const lx = startX + i * PITCH;
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 6.0), MAT.goldPin);
      pin.position.set(lx, pinY, -4.5);
      group.add(pin);
      pinRegistry.LCD1602[name] = new THREE.Vector3(x + lx, y + pinY, z - 7.0);
    });

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, y + 24, z + 6) };
  }

  // HC-SR04 mounted FACE-DOWN on top of Gate Unit overhead portal!
  function buildHCSR04InPortal(x, y, z, rotY, pinRegistry, key, label, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const pcbTex = makeCanvasTex(512, 256, (ctx, W, H) => {
      ctx.fillStyle = '#15549c';
      ctx.fillRect(0, 0, W, H);
      if (Math.abs(rotY - Math.PI) < 0.01) {
        ctx.translate(W, H);
        ctx.rotate(Math.PI);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('HC-SR04', W / 2, H / 2 - 14);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(label, W / 2, H / 2 + 24);
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(45.0, 2.0, 20.0),
      [MAT.pcbBlue, MAT.pcbBlue, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.45 }), MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue]
    );
    group.add(pcb);

    // Twin ultrasonic cans pointing DOWN (-Y) through the portal teardrop holes!
    [-12.5, 12.5].forEach((dx) => {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.8, 11.5, 22), MAT.silverMetal);
      can.position.set(dx, -6.5, 0);
      group.add(can);
    });

    // 4-pin header pointing toward -Z in local frame (exact datasheet order: VCC, TRIG, ECHO, GND)
    const pinNames = ['VCC', 'TRIG', 'ECHO', 'GND'];
    pinRegistry[key] = {};
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    pinNames.forEach((name, i) => {
      const lx = -3.81 + i * PITCH;
      const lz = -12.5;
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 6.0), MAT.goldPin);
      pin.position.set(lx, 0, lz);
      group.add(pin);
      const tipX = x + lx * cosR + (lz - 2.6) * sinR;
      const tipZ = z - lx * sinR + (lz - 2.6) * cosR;
      pinRegistry[key][name] = new THREE.Vector3(tipX, y, tipZ);
    });

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, y + 10, z) };
  }

  // SG90 Servo seated inside Gate Unit pillar pocket!
  function buildSG90InPillar(x, y, z, rotY, pinRegistry, key, label, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const body = new THREE.Mesh(new THREE.BoxGeometry(12.0, 22.8, 21.0), MAT.servoBlue);
    group.add(body);
    const flange = new THREE.Mesh(new THREE.BoxGeometry(12.0, 31.0, 2.4), MAT.servoBlue);
    flange.position.set(0, 0, -9.5);
    group.add(flange);

    // White output shaft gear protruding toward the real STL barrier arm
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 5.5, 16), MAT.whitePlastic);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, -5.5, -12.5);
    group.add(shaft);

    // 3-wire servo lead exiting toward the pillar cable shaft (+Z in local)
    const pins = [
      { name: 'SIG', color: 0xf97316, dx: -2.2 },
      { name: 'VCC', color: 0xdc2626, dx:  0.0 },
      { name: 'GND', color: 0x78350f, dx:  2.2 }
    ];
    pinRegistry[key] = {};
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    pins.forEach((p) => {
      const lz = 12.5;
      const lead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 5.0, 8),
        new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.5 })
      );
      lead.rotation.x = Math.PI / 2;
      lead.position.set(p.dx, -7.0, lz);
      group.add(lead);

      const wx = x + p.dx * cosR + (lz + 2.2) * sinR;
      const wz = z - p.dx * sinR + (lz + 2.2) * cosR;
      pinRegistry[key][p.name] = new THREE.Vector3(wx, y - 7.0, wz);
    });

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, y + 16, z) };
  }

  // FC-51 seated flat in Hall_Left or Hall_Right sensor bay!
  // side = 'L' -> IR LEDs point +X into bay, 3-pin header points -X into left cable tray
  // side = 'R' -> IR LEDs point -X into bay, 3-pin header points +X into right cable tray
  function buildFC51InBay(x, y, z, side, pinRegistry, idx, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const dir = side === 'L' ? 1 : -1; // +1 = IR LEDs point +X

    const pcbTex = makeCanvasTex(320, 140, (ctx, W, H) => {
      ctx.fillStyle = '#0f4c81';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`S${idx}`, W / 2, H / 2 + 8);
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(28.0, 1.8, 13.8),
      [MAT.pcbBlue, MAT.pcbBlue, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.45 }), MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue]
    );
    group.add(pcb);

    // Blue sensitivity trimmer pot
    const pot = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 4.4, 6.5),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    pot.position.set(-2 * dir, 3.0, 0);
    group.add(pot);

    // IR emitter (clear) & photodiode (dark) protruding through the back-wall window into the parking spot
    const ledClear = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 6.5, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, transparent: true, opacity: 0.8 })
    );
    ledClear.rotation.z = Math.PI / 2;
    ledClear.position.set(16.5 * dir, 1.2, -3.0);
    group.add(ledClear);

    const ledDark = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 6.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 })
    );
    ledDark.rotation.z = Math.PI / 2;
    ledDark.position.set(16.5 * dir, 1.2, 3.0);
    group.add(ledDark);

    // 3-pin header pointing outward into the 10mm cable tray (VCC, GND, OUT)
    const key = `FC51_${idx}`;
    pinRegistry[key] = {};
    ['VCC', 'GND', 'OUT'].forEach((name, i) => {
      const lz = -PITCH + i * PITCH;
      const pin = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.64, 0.64), MAT.goldPin);
      pin.position.set(-15.5 * dir, 0.4, lz);
      group.add(pin);
      pinRegistry[key][name] = new THREE.Vector3(x - 18.2 * dir, y + 0.4, z + lz);
    });

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, y + 10, z) };
  }

  function buildSpeaker(x, z, pinRegistry, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(18, 17, 6, 32), MAT.blackPlastic);
    rim.position.y = 3;
    group.add(rim);
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(14.5, 6.0, 4.5, 28),
      new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.75 })
    );
    cone.position.y = 6.2;
    group.add(cone);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.8, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.blackPlastic);
    dome.position.y = 6.8;
    group.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(17.2, 0.9, 10, 32), MAT.silverMetal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 6.2;
    group.add(ring);

    // 2 terminals facing -X toward BB2 DFPlayer!
    pinRegistry.SPEAKER = {};
    [-4, 4].forEach((dz, idx) => {
      const tab = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.2, 2.0), MAT.goldPin);
      tab.position.set(-18.5, 3.0, dz);
      group.add(tab);
      pinRegistry.SPEAKER[idx === 0 ? 'SPK+' : 'SPK-'] = new THREE.Vector3(x - 20.5, 3.8, z + dz);
    });

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, 14, z) };
  }

  function buildPowerSupply(x, z, rotY, pinRegistry, key, title, sub, accentColor, moduleId) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    const W = 44.0, D = 24.0, H = 2.0;
    const tex = makeCanvasTex(440, 240, (ctx, w, h) => {
      ctx.fillStyle = '#0f3b6e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = accentColor;
      ctx.fillRect(0, 0, w, 14);
      // Put clear label in the open central-front silkscreen band (away from rear jack/inductor)
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, w / 2, 118);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(sub, w / 2, 148);
      ctx.fillStyle = '#f87171';
      ctx.fillText('+5V', w * 0.24, h - 16);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('GND', w * 0.76, h - 16);
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, D),
      [MAT.pcbDarkBlue, MAT.pcbDarkBlue, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }), MAT.pcbDarkBlue, MAT.pcbDarkBlue, MAT.pcbDarkBlue]
    );
    pcb.position.y = 3.0;
    group.add(pcb);

    const jack = new THREE.Mesh(new THREE.BoxGeometry(9.5, 8.5, 7.5), MAT.blackPlastic);
    jack.position.set(-15.5, 8.0, -7.2);
    group.add(jack);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(9.0, 6.0, 8.0), MAT.darkIC);
    ind.position.set(14.0, 6.8, -7.0);
    group.add(ind);
    const term = new THREE.Mesh(
      new THREE.BoxGeometry(17.0, 7.5, 5.5),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 })
    );
    term.position.set(0, 7.4, D / 2 - 3.0);
    group.add(term);

    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toW = (lx, ly, lz) => new THREE.Vector3(
      x + lx * cosR + lz * sinR,
      ly,
      z - lx * sinR + lz * cosR
    );

    pinRegistry[key] = {};
    if (key === 'PSU_5V') {
      pinRegistry[key]['VOUT+']  = toW(-5.5, 8.5, D / 2 - 2.0);
      pinRegistry[key]['GND']    = toW(-1.5, 8.5, D / 2 - 2.0);
      pinRegistry[key]['VOUT+2'] = toW( 2.5, 8.5, D / 2 - 2.0);
      pinRegistry[key]['GND2']   = toW( 6.5, 8.5, D / 2 - 2.0);
    } else {
      pinRegistry[key]['VOUT+']  = toW(-4.0, 8.5, D / 2 - 2.0);
      pinRegistry[key]['GND']    = toW( 4.0, 8.5, D / 2 - 2.0);
    }

    tagModule(group, moduleId);
    return { group, anchor: new THREE.Vector3(x, 16, z) };
  }

  // =========================================================================
  // Master Builder: Populates All Modules onto BB1, BB2, & the 3D-Printed Garage
  // =========================================================================
  function buildAllModules(scene, bbs) {
    const registry = {
      modules: {},
      pins: {}
    };

    const register = (id, group, step, board, anchor) => {
      if (!registry.modules[id]) {
        registry.modules[id] = { id, groups: [], step, board, anchor };
      }
      registry.modules[id].groups.push(group);
      if (anchor && !registry.modules[id].anchor) registry.modules[id].anchor = anchor;
      scene.add(group);
    };

    const { BB1, BB2 } = bbs;

    // --- Step 2: Power Supplies, Bulk Caps & AMS1117-3.3 ---
    const psu5v = buildPowerSupply(-198, 142, Math.PI / 2, registry.pins, 'PSU_5V', '5V ≥2A LOGIC PSU', 'LM2596 / Regulated', '#dc2626', 'PSU_5V');
    register('PSU_5V', psu5v.group, 2, 'Power', psu5v.anchor);

    const psuServo = buildPowerSupply(198, 56, -Math.PI / 2, registry.pins, 'PSU_SERVO', 'SERVO 5V ≥1A PSU', 'Isolated Servo Rail', '#9333ea', 'PSU_SERVO');
    register('PSU_SERVO', psuServo.group, 2, 'Board 2', psuServo.anchor);

    const ams = buildAMS1117(BB1, 2, 'AMS1117');
    register('AMS1117', ams.group, 2, 'Board 1', ams.anchor);

    // Bulk electrolytic caps across breadboard rails
    register('PSU_5V', buildElectrolyticCap(
      BB1.getRailWorld('top+', 4), BB1.getRailWorld('top-', 4), '100µF', false, 'PSU_5V',
      { title: '100 µF / 16 V Logic Rail Bulk Cap (Board 1)', sub: 'Decouples Board 1 +5 V logic rail (+ to top+, − stripe to top-).' }
    ), 2, 'Board 1', null);
    register('PSU_5V', buildElectrolyticCap(
      BB2.getRailWorld('top+', 4), BB2.getRailWorld('top-', 4), '100µF', false, 'PSU_5V',
      { title: '100 µF / 16 V Logic Rail Bulk Cap (Board 2)', sub: 'Decouples Board 2 +5 V logic rail (+ to top+, − stripe to top-).' }
    ), 2, 'Board 2', null);
    // Large 1000 µF servo rail bulk cap on BB2 isolated bottom rail!
    register('PSU_SERVO', buildElectrolyticCap(
      BB2.getRailWorld('bot+', 56), BB2.getRailWorld('bot-', 56), '1000µF', true, 'PSU_SERVO',
      { title: '1000 µF / 16 V Servo Bulk Capacitor', sub: 'Servo supply bulk capacitor — supplies servo start-up current so the rail doesn’t sag' }
    ), 2, 'Board 2', null);

    // --- Step 3: Board 1 & Board 2 Minimum Systems (PIC1 + PIC2) ---
    const pic1 = buildPIC16F877A(BB1, 16, 'PIC1', 'BOARD 1 (AUTH)');
    register('PIC1', pic1.group, 3, 'Board 1', pic1.anchor);

    const pic1Min = makeBBAttachedGroup(BB1, 'PIC1_MinSys');
    pic1Min.add(buildMCLRPullup(BB1, 16, 14, 'PIC1', 'Board 1', 'B1-MIN-MCLR'));
    pic1Min.add(buildCeramicCap(BB1.getHoleLocal('c', 26), BB1.getHoleLocal('c', 27), true, 'PIC1'));
    pic1Min.add(buildCeramicCap(BB1.getHoleLocal('i', 24), BB1.getHoleLocal('i', 25), true, 'PIC1'));
    pic1Min.add(buildCrystal20MHz(BB1.getHoleLocal('c', 28), BB1.getHoleLocal('c', 29), 'PIC1'));
    pic1Min.add(buildCeramicCap(BB1.getHoleLocal('b', 28), BB1.getRailLocal('bot-', 28), false, 'PIC1'));
    pic1Min.add(buildCeramicCap(BB1.getHoleLocal('b', 29), BB1.getRailLocal('bot-', 29), false, 'PIC1'));
    register('PIC1', pic1Min, 3, 'Board 1', null);

    const icsp1 = buildICSPHeader(BB1, 1, 'ICSP1', 'ICSP1 (K150)');
    register('ICSP1', icsp1.group, 3, 'Board 1', icsp1.anchor);

    const pic2 = buildPIC16F877A(BB2, 14, 'PIC2', 'BOARD 2 (LOT)');
    register('PIC2', pic2.group, 3, 'Board 2', pic2.anchor);

    const pic2Min = makeBBAttachedGroup(BB2, 'PIC2_MinSys');
    pic2Min.add(buildMCLRPullup(BB2, 14, 12, 'PIC2', 'Board 2', 'B2-MIN-MCLR'));
    pic2Min.add(buildCeramicCap(BB2.getHoleLocal('c', 24), BB2.getHoleLocal('c', 25), true, 'PIC2'));
    pic2Min.add(buildCeramicCap(BB2.getHoleLocal('i', 22), BB2.getHoleLocal('i', 23), true, 'PIC2'));
    pic2Min.add(buildCrystal20MHz(BB2.getHoleLocal('c', 26), BB2.getHoleLocal('c', 27), 'PIC2'));
    pic2Min.add(buildCeramicCap(BB2.getHoleLocal('b', 26), BB2.getRailLocal('bot-', 26), false, 'PIC2'));
    pic2Min.add(buildCeramicCap(BB2.getHoleLocal('b', 27), BB2.getRailLocal('bot-', 27), false, 'PIC2'));
    register('PIC2', pic2Min, 3, 'Board 2', null);

    const icsp2 = buildICSPHeader(BB2, 1, 'ICSP2', 'ICSP2 (K150)');
    register('ICSP2', icsp2.group, 3, 'Board 2', icsp2.anchor);

    // --- Step 4: 16×2 LCD (in Hall_Right Wall) + 10 kΩ Pot + 220 Ω Backlight ---
    const lcd = buildLCDInWall(112.0, 55.0, -4.0, registry.pins, 'LCD1602');
    register('LCD1602', lcd.group, 4, 'Board 2', lcd.anchor);

    const pot = buildContrastPot10k(BB2, 42, 'LCD1602');
    register('LCD1602', pot.group, 4, 'Board 2', null);

    const blWrap = makeBBAttachedGroup(BB2, 'LCD_BL_Res');
    blWrap.add(buildResistor(BB2.getHoleLocal('e', 46), BB2.getHoleLocal('f', 46), ['red', 'red', 'brown', 'gold'], 'LCD1602'));
    register('LCD1602', blWrap, 4, 'Board 2', null);

    // --- Step 5: 2× SG90 Barrier Servos (inside Entry & Exit Gate Pillars) ---
    const svEntry = buildSG90InPillar(-74.0, 27.5, 26.5, 0, registry.pins, 'SERVO_ENTRY', 'ENTRY', 'SERVO_ENTRY');
    register('SERVO_ENTRY', svEntry.group, 5, 'Board 2', svEntry.anchor);

    const svExit = buildSG90InPillar(74.0, 27.5, 149.0, Math.PI, registry.pins, 'SERVO_EXIT', 'EXIT', 'SERVO_EXIT');
    register('SERVO_EXIT', svExit.group, 5, 'Board 2', svExit.anchor);

    // --- Step 6: 2× HC-SR04 Ultrasonic Portals (on Entry & Exit Gate Units) ---
    const usEntry = buildHCSR04InPortal(-44.0, 81.5, 43.5, 0, registry.pins, 'HCSR04_ENTRY', 'ENTRY', 'HCSR04_ENTRY');
    register('HCSR04_ENTRY', usEntry.group, 6, 'Board 2', usEntry.anchor);

    const usExit = buildHCSR04InPortal(44.0, 81.5, 132.0, Math.PI, registry.pins, 'HCSR04_EXIT', 'EXIT', 'HCSR04_EXIT');
    register('HCSR04_EXIT', usExit.group, 6, 'Board 2', usExit.anchor);

    // --- Step 7: 8× FC-51 IR Spot Sensors (in Hall_Left & Hall_Right Sensor Bays!) ---
    const fcGroup = new THREE.Group();
    const spotZs = [-24.75, -70.25, -115.75, -161.25];
    for (let i = 0; i < 4; i++) {
      fcGroup.add(buildFC51InBay(-174.0, 4.5, spotZs[i], 'L', registry.pins, i + 1, 'FC51_ARRAY').group);
      fcGroup.add(buildFC51InBay( 174.0, 4.5, spotZs[i], 'R', registry.pins, i + 5, 'FC51_ARRAY').group);
    }
    register('FC51_ARRAY', fcGroup, 7, 'Board 2', new THREE.Vector3(-174.0, 18, -93));

    // --- Step 8: Board 1 LEDs, Buttons, RC522 Kiosk, SN74LS245N + 2.2k Pull-Ups, 5× 2.2k/3.3k Dividers ---
    const enrolBtn = buildPushButton(BB1, 6, 8, '#16a34a', 'ENR', 'B1_UI');
    const delBtn = buildPushButton(BB1, 10, 12, '#dc2626', 'DEL', 'B1_UI');
    register('B1_UI', enrolBtn.group, 8, 'Board 1', BB1.localToWorldVec(global.BREADBOARD.colToX(60), 22, 0));
    register('B1_UI', delBtn.group, 8, 'Board 1', null);

    const ledsWrap = makeBBAttachedGroup(BB1, 'B1_LEDs');
    [
      { col: 58, color: 0x22c55e },
      { col: 60, color: 0xef4444 },
      { col: 62, color: 0xeab308 }
    ].forEach((l) => {
      ledsWrap.add(buildResistor(BB1.getHoleLocal('f', l.col), BB1.getHoleLocal('e', l.col), ['orange', 'orange', 'brown', 'gold'], 'B1_UI'));
      ledsWrap.add(buildLED(BB1.getHoleLocal('c', l.col), BB1.getRailLocal('bot-', l.col), l.color, 'B1_UI'));
    });
    register('B1_UI', ledsWrap, 8, 'Board 1', null);

    const rc522 = buildRC522InKiosk(0.0, 56.0, 66.3, registry.pins, 'RC522');
    register('RC522', rc522.group, 8, 'Board 1', rc522.anchor);

    const ls245 = buildSN74LS245N(BB1, 37, 'LS245');
    register('LS245', ls245.group, 8, 'Board 1', ls245.anchor);

    // SN74LS245N local passives: 100 nF ceramic right at pin 20 (VCC) + 2× 2.2 kΩ pull-ups on B1/B2
    const lsPassives = makeBBAttachedGroup(BB1, 'LS245_Passives');
    const lsCap = buildCeramicCap(BB1.getHoleLocal('g', 37), BB1.getHoleLocal('g', 38), true, 'LS245');
    setCustomTooltip(
      lsCap,
      '100 nF Ceramic Decoupling Cap · SN74LS245N Pin 20',
      'Right at pin 20 (VCC +5 V) to GND (adjacent grounded pin 19 /OE strip) — suppresses LS-TTL switching current spikes.',
      { hoverWireId: 'B1-LS245-VCC' }
    );
    lsPassives.add(lsCap);

    const puB1 = buildResistor(BB1.getHoleLocal('i', 39), BB1.getRailLocal('top+', 39), ['red', 'red', 'red', 'gold'], 'LS245', 4.2);
    setCustomTooltip(
      puB1,
      '2.2 kΩ Pull-Up (Red-Red-Red) · LS245 B1 (pin 18) → +5 V',
      'Finishes B1 high ≥ 4.2 V for PIC1 RC7/RX (Schmitt input needs ~4.0 V; LS245 VOH alone is only 2.4–3.4 V).',
      { hoverWireId: 'B1-R307-TXD' }
    );
    lsPassives.add(puB1);

    const puB2 = buildResistor(BB1.getHoleLocal('i', 40), BB1.getRailLocal('top+', 40), ['red', 'red', 'red', 'gold'], 'LS245', 6.0);
    setCustomTooltip(
      puB2,
      '2.2 kΩ Pull-Up (Red-Red-Red) · LS245 B2 (pin 17) → +5 V',
      'Finishes B2 high ≥ 4.2 V for PIC1 RC4/SDI (Schmitt input needs ~4.0 V; LS245 VOH alone is only 2.4–3.4 V; SPI 312 kHz Fosc/64).',
      { hoverWireId: 'B1-RC522-MISO' }
    );
    lsPassives.add(puB2);
    register('LS245', lsPassives, 8, 'Board 1', null);

    // 5× Voltage Dividers: 2.2 kΩ top (red-red-red-gold) / 3.3 kΩ bottom to GND (orange-orange-red-gold) → 3.0 V
    const divWrap = makeBBAttachedGroup(BB1, 'Dividers_2k2_3k3');
    [
      { col: 48, wireId: 'B1-RC522-SDA',  sig: 'PIC1 RB0 (pin 33) → RC522 SDA (CS)' },
      { col: 50, wireId: 'B1-RC522-RST',  sig: 'PIC1 RB1 (pin 34) → RC522 RST' },
      { col: 52, wireId: 'B1-RC522-SCK',  sig: 'PIC1 RC3 (pin 18) → RC522 SCK (312 kHz Fosc/64)' },
      { col: 54, wireId: 'B1-RC522-MOSI', sig: 'PIC1 RC5 (pin 24) → RC522 MOSI' },
      { col: 56, wireId: 'B1-R307-RXD',   sig: 'PIC1 RC6/TX (pin 25) → R307 pin 4 RXD' }
    ].forEach((d) => {
      const rTop = buildResistor(BB1.getHoleLocal('f', d.col), BB1.getHoleLocal('e', d.col), ['red', 'red', 'red', 'gold'], 'DIVIDERS', 3.4);
      setCustomTooltip(
        rTop,
        `2.2 kΩ Divider Top (Red-Red-Red) · BB1 col ${d.col}`,
        `${d.sig} — 2.2 kΩ / 3.3 kΩ divider steps 5 V down to 3.0 V (LS245 cannot shift down).`,
        { hoverWireId: d.wireId }
      );
      divWrap.add(rTop);

      const rBot = buildResistor(BB1.getHoleLocal('b', d.col), BB1.getRailLocal('bot-', d.col), ['orange', 'orange', 'red', 'gold'], 'DIVIDERS', 3.4);
      setCustomTooltip(
        rBot,
        `3.3 kΩ Divider Bottom to GND (Orange-Orange-Red) · BB1 col ${d.col}`,
        `${d.sig} — 2.2 kΩ / 3.3 kΩ divider gives 5 × 3.3 / 5.5 = 3.0 V.`,
        { hoverWireId: d.wireId }
      );
      divWrap.add(rBot);
    });
    register('DIVIDERS', divWrap, 8, 'Board 1', BB1.localToWorldVec(global.BREADBOARD.colToX(52), 18, 0));

    // --- Step 9: R307 Optical Fingerprint Sensor (in Fingerprint_Tower) ---
    const r307 = buildR307InTower(0.0, 32.5, 106.5, registry.pins, 'R307');
    register('R307', r307.group, 9, 'Board 1', r307.anchor);

    // --- Step 10: DFPlayer Mini + 470 µF Decoupling Cap + 1 kΩ RX Resistor + Speaker beside Board 2 ---
    const dfp = buildDFPlayerMini(BB2, 52, 'DFPLAYER');
    register('DFPLAYER', dfp.group, 10, 'Board 2', dfp.anchor);

    const dfpCap = buildElectrolyticCap(
      BB2.getHoleWorld('g', 61),
      BB2.getHoleWorld('g', 62),
      '470µF',
      'medium',
      'DFPLAYER',
      {
        title: '470 µF / 16 V DFPlayer Decoupling Capacitor',
        sub: 'DFPlayer supply decoupling: absorbs current spikes when audio starts; prevents pops/PIC resets (+ to +5 V logic / DFPlayer VCC, − white stripe to GND)'
      }
    );
    register('DFPLAYER', dfpCap, 10, 'Board 2', null);

    const dfpResWrap = makeBBAttachedGroup(BB2, 'DFP_RX_Res');
    dfpResWrap.add(buildResistor(BB2.getHoleLocal('f', 49), BB2.getHoleLocal('e', 49), ['brown', 'black', 'red', 'gold'], 'DFPLAYER'));
    register('DFPLAYER', dfpResWrap, 10, 'Board 2', null);

    const spk = buildSpeaker(198, 134, registry.pins, 'DFPLAYER');
    register('DFPLAYER', spk.group, 10, 'Board 2', null);

    // --- Step 11: AT24C256 EEPROM + 2× 4.7 kΩ Pull-Ups + Log Button ---
    const eep = buildAT24C256(BB2, 36, 'AT24C256');
    register('AT24C256', eep.group, 11, 'Board 2', eep.anchor);

    const pullupWrap = makeBBAttachedGroup(BB2, 'I2C_Pullups');
    pullupWrap.add(buildResistor(BB2.getHoleLocal('i', 38), BB2.getRailLocal('top+', 38), ['yellow', 'violet', 'red', 'gold'], 'AT24C256', 4.5));
    pullupWrap.add(buildResistor(BB2.getHoleLocal('i', 39), BB2.getRailLocal('top+', 39), ['yellow', 'violet', 'red', 'gold'], 'AT24C256', 6.5));
    register('AT24C256', pullupWrap, 11, 'Board 2', null);

    const logBtn = buildPushButton(BB2, 7, 9, '#2563eb', 'LOG', 'B2_LOG_BTN');
    register('B2_LOG_BTN', logBtn.group, 11, 'Board 2', logBtn.anchor);

    // Virtual Inter-Board Link anchor
    registry.modules.LINK = {
      id: 'LINK',
      groups: [],
      step: 8,
      board: 'Inter-Board',
      anchor: new THREE.Vector3(0, 14, 82)
    };

    // Toggleable ICSP pin & 10 kΩ MCLR +5 V leg highlight overlay (for both boards)
    registry.icspOverlay = buildICSPHighlightOverlay(scene, bbs);

    return registry;
  }

  global.MODULES_3D = {
    buildGarageAssembly,
    buildAllModules
  };
})(window);
