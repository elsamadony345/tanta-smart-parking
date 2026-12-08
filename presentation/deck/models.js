/**
 * Component meshes adapted from wiring-3d/js/modules.js. Dimensions are in mm.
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

  function buildElectrolyticCap(pPos, pNeg, label, isLarge, moduleId) {
    const group = new THREE.Group();
    const mid = new THREE.Vector3().addVectors(pPos, pNeg).multiplyScalar(0.5);
    const rad = isLarge ? 5.0 : 3.1;
    const h = isLarge ? 15.5 : 10.2;

    [pPos, pNeg].forEach((pt) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.5, 8), MAT.silverMetal);
      leg.position.set(pt.x, pt.y + 1.25, pt.z);
      group.add(leg);
    });

    const sideTex = makeCanvasTex(256, 128, (ctx, W, H) => {
      ctx.fillStyle = isLarge ? '#111827' : '#1e3a8a';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(W - 44, 0, 32, H);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('−', W - 28, 36);
      ctx.fillText('−', W - 28, 76);
      ctx.fillText('−', W - 28, 112);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, 14, 54);
      ctx.font = '18px monospace';
      ctx.fillStyle = '#93c5fd';
      ctx.fillText('16V', 14, 88);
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
    group.add(cyl);
    if (moduleId) tagModule(group, moduleId);
    return group;
  }

  function buildLED(pAnode, pCathode, colorHex, moduleId) {
    const group = new THREE.Group();
    const mid = new THREE.Vector3().addVectors(pAnode, pCathode).multiplyScalar(0.5);
    const axis = new THREE.Vector3().subVectors(pCathode, pAnode).normalize();
    [pAnode, pCathode].forEach((socket, i) => {
      const contact = mid.clone().addScaledVector(axis, i === 0 ? -1.27 : 1.27);
      const lead = new THREE.CurvePath();
      const bend = socket.clone().add(new THREE.Vector3(0, 2.4, 0));
      const shoulder = contact.clone().add(new THREE.Vector3(0, 3.8, 0));
      lead.add(new THREE.LineCurve3(socket, bend));
      lead.add(new THREE.LineCurve3(bend, shoulder));
      lead.add(new THREE.LineCurve3(shoulder, contact.add(new THREE.Vector3(0, 5.2, 0))));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(lead, 12, .25, 6, false), MAT.silverMetal));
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

  function buildPushButton(bb, colLeft, colRight, capColor, label, moduleId, rows = ['e', 'f']) {
    const group = makeBBAttachedGroup(bb, `Btn_${label}`);
    const p1 = bb.getHoleLocal(rows[0], colLeft);
    const p2 = bb.getHoleLocal(rows[1], colRight);
    const cx = (p1.x + p2.x) / 2;
    const cz = (p1.z + p2.z) / 2;
    const y0 = bb.topY;

    [colLeft, colRight].forEach((c) => {
      rows.forEach((r) => {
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
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(5 * PITCH + 2, 3.8), new THREE.MeshBasicMaterial({ map: tagTex }));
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

  function buildBSS138(bb, spec) {
    const { startCol, id: moduleId } = spec;
    const group = makeBBAttachedGroup(bb, moduleId);
    const hv = bb.getHoleLocal('g', startCol);
    const lv = bb.getHoleLocal('e', startCol);
    const cx = hv.x + 2.5 * PITCH;
    const cz = (hv.z + lv.z) / 2;
    const top = bb.topY + 5.1;
    const length = 16.2, width = 13.4;
    const pinName = (side, key) => key === 'V' ? side : key === 'GND' ? 'GND' : side + key;

    const silk = makeCanvasTex(972, 804, (ctx, w, h) => {
      ctx.fillStyle = '#103f86';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#3978a4';
      ctx.lineWidth = 5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ParkingShifters.header.forEach((key, i) => {
        const x = w * (0.5 + (i - 2.5) * PITCH / length);
        for (const [side, sign] of [['HV', -1], ['LV', 1]]) {
          const y = h * (0.5 + sign * 5.08 / width);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, h / 2 + sign * 125);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 55px monospace';
          ctx.fillText(pinName(side, key), x, h * (0.5 + sign * 3.55 / width));
        }
      });
      ctx.fillStyle = '#082e64';
      ctx.fillRect(14, h / 2 - 47, w - 28, 94);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 65px monospace';
      ctx.fillText('BSS138 #' + spec.number, w / 2, h / 2 + 2);
    });

    const face = new THREE.MeshStandardMaterial({ map: silk, roughness: 0.74 });
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(length, 1.2, width),
      [MAT.pcbBlue, MAT.pcbBlue, face, MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue]);
    pcb.position.set(cx, top - 0.6, cz);
    group.add(pcb);

    const box = (w, h, d, material, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const padGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.15, 14);
    for (const [side, row, z] of [['HV', 'g', hv.z], ['LV', 'e', lv.z]]) {
      box(6 * PITCH, 2.2, 2.2, MAT.blackPlastic, cx, bb.topY + 2, z);
      ParkingShifters.header.forEach((key, i) => {
        const col = startCol + i;
        const point = bb.getHoleLocal(row, col);
        const pin = box(0.62, 6.5, 0.62, MAT.goldPin, point.x, bb.topY + 2.75, point.z);
        pin.name = key === 'GND' ? side + '-GND' : pinName(side, key);
        const pad = new THREE.Mesh(padGeo, MAT.silverMetal);
        pad.position.set(point.x, top + 0.03, point.z);
        group.add(pad);
      });
    }

    // Four SOT-23 packages and two SMD pull-ups per channel.
    for (let channel = 1; channel <= 4; channel++) {
      const x = cx + (channel - 2.5) * 3.7;
      const z = cz + 1.9;
      for (const [dx, dz] of [[-0.65, -0.56], [0.65, -0.56], [0, 0.56]]) {
        box(0.42, 0.2, 0.65, MAT.silverMetal, x + dx, top + 0.14, z + dz);
      }
      box(2.05, 0.75, 1.02, MAT.darkIC, x, top + 0.47, z);

      for (const offset of [-0.84, 0.84]) {
        box(1.48, 0.27, 0.68, MAT.silverMetal, x + offset, top + 0.16, cz - 1.88);
        box(0.93, 0.31, 0.69, MAT.darkIC, x + offset, top + 0.2, cz - 1.88);
      }
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, top + 4, cz) };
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

  function build24C04(bb, startCol, moduleId) {
    const group = makeBBAttachedGroup(bb, moduleId);
    const p1 = bb.getHoleLocal('e', startCol);
    const p4 = bb.getHoleLocal('e', startCol + 3);
    const p8 = bb.getHoleLocal('f', startCol);
    const cx = (p1.x + p4.x) / 2;
    const cz = (p1.z + p8.z) / 2;
    const y0 = bb.topY;

    // Real 8-pin 0.300" DIP IC straddling the center channel across rows e (pins 1-4) and f (pins 8-5)
    const bodyLen = 9.8;
    const bodyWid = 6.4;
    const bodyH = 3.4;

    const topTex = makeCanvasTex(384, 240, (ctx, W, H) => {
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

      // Pin 1 circular indent near bottom-left (pin 1, grounded NC)
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(38, H - 48, 8, 0, Math.PI * 2);
      ctx.fill();

      // Identify the log memory used by the working board.
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EEPROM', W / 2 + 8, H / 2 - 34);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 30px monospace';
      ctx.fillText('24C04', W / 2 + 8, H / 2);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('4 Kbit', W / 2 + 8, H / 2 + 34);

      // Subtle pin labels along top (8..5) & bottom (1..4)
      const botNames = ['1:NC', '2:A1', '3:A2', '4:GND'];
      const topNames = ['8:VCC', '7:WP', '6:SCL', '5:SDA'];
      ctx.font = 'bold 17px monospace';
      for (let i = 0; i < 4; i++) {
        const px = 56 + i * 94;
        ctx.fillStyle = i === 0 ? '#fca5a5' : (i >= 2 ? '#93c5fd' : '#94a3b8');
        ctx.fillText(topNames[i], px, 20);
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(botNames[i], px, H - 18);
      }
    });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bodyLen, bodyH, bodyWid),
      [MAT.darkIC, MAT.darkIC, new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.45 }), MAT.darkIC, MAT.darkIC, MAT.darkIC]
    );
    body.position.set(cx, y0 + 1.1 + bodyH / 2, cz);
    body.castShadow = true;
    group.add(body);

    // 8 silver DIP gull-wing leads into rows e (pins 1-4) and f (pins 8-5)
    for (let i = 0; i < 4; i++) {
      ['e', 'f'].forEach((r) => {
        const pt = bb.getHoleLocal(r, startCol + i);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.0, 0.32), MAT.silverMetal);
        leg.position.set(pt.x, y0 + 1.5, pt.z);
        group.add(leg);
        const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 1.0), MAT.silverMetal);
        shoulder.position.set(pt.x, y0 + 2.8, pt.z + (r === 'e' ? -0.42 : 0.42));
        group.add(shoulder);
      });
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, y0 + 10, cz) };
  }

  // 100 nF ceramic decoupling cap right beside 24C04 DIP-8, directly connecting pin 8 VCC (g36) ↔ pin 4 GND (d39)
  function build24C04BypassCap(bb, startCol, moduleId) {
    const group = makeBBAttachedGroup(bb, '24C04_100nF_Cap');
    const pVcc = bb.getHoleLocal('g', startCol);      // pin 8 VCC strip (col 36)
    const pGnd = bb.getHoleLocal('d', startCol + 3);  // pin 4 GND strip (col 39)
    const y0 = bb.topY;
    const discX = bb.getHoleLocal('f', startCol - 1).x; // col 35, right beside DIP-8 pin 1/8 notch
    const discZ = -1.2;
    const discY = y0 + 4.8;

    const addLead = (pts) => {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.24, 8, false), MAT.copperLead);
      group.add(mesh);
    };

    // Lead from pin 8 VCC (g36) to left/top of ceramic disc beside chip
    addLead([
      new THREE.Vector3(pVcc.x, y0 - 0.3, pVcc.z),
      new THREE.Vector3(pVcc.x, y0 + 2.2, pVcc.z),
      new THREE.Vector3(discX, y0 + 2.6, pVcc.z + 1.5),
      new THREE.Vector3(discX, discY - 1.5, discZ - 1.0)
    ]);

    // Lead from pin 4 GND (d39) neatly along row d (above grounded pins 1-3) around chip edge to disc
    addLead([
      new THREE.Vector3(pGnd.x, y0 - 0.3, pGnd.z),
      new THREE.Vector3(pGnd.x, y0 + 2.1, pGnd.z),
      new THREE.Vector3(discX, y0 + 2.1, pGnd.z),
      new THREE.Vector3(discX, y0 + 2.6, discZ + 1.2),
      new THREE.Vector3(discX, discY - 1.5, discZ + 1.0)
    ]);

    const faceTex = makeCanvasTex(128, 128, (ctx, W, H) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1f2937';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('104', W / 2, H / 2);
    });
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42, metalness: 0.05 });
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 1.4, 16),
      [MAT.capYellow, faceMat, faceMat]
    );
    disc.position.set(discX, discY, discZ);
    disc.rotation.z = Math.PI / 2; // flat face spans Z, thin profile along X right beside DIP-8!
    group.add(disc);

    tagModule(group, moduleId);
    return group;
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
  function buildRC522InKiosk(x, y, z, pinRegistry, moduleId, angle = 0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    group.rotation.y = angle;
    const H = 59.5, D = 39.0, T = 1.6;
    const faceTex = makeCanvasTex(420, 640, (ctx, w, h) => {
      const mask = ctx.createLinearGradient(0, 0, w, h);
      mask.addColorStop(0, "#1b689c");
      mask.addColorStop(1, "#102f62");
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#7baed0";
      ctx.lineWidth = 3;
      ctx.strokeRect(11, 11, w - 22, h - 22);
      ctx.fillStyle = "#d6dbe5";
      for (const x of [26, w - 26]) for (const y of [27, h - 31]) {
        ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.fillStyle = "#15384d";
        ctx.beginPath(); ctx.arc(x, y, 6.1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = "#d5b179";
      ctx.lineWidth = 4.2;
      for (let i = 0; i < 5; i++) {
        const inset = 33 + i * 13;
        ctx.beginPath();
        ctx.roundRect(inset, 55 + i * 13, w - 2 * inset, 333 - i * 27, 24);
        ctx.stroke();
      }
      ctx.fillStyle = "#18364b";
      ctx.fillRect(181, 364, 47, 55);
      ctx.strokeStyle = "#d5b179";
      for (const offset of [-13, 11]) {
        ctx.beginPath(); ctx.moveTo(205 + offset, 362);
        ctx.lineTo(205 + offset, 417); ctx.lineTo(186 + offset, 437); ctx.stroke();
      }
      ctx.fillStyle = "#dbe7ed";
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MFRC522', w / 2, 522);
      ctx.font = "bold 13px monospace";
      const labels = ["3V3", "RST", "GND", "IRQ", "MISO", "MOSI", "SCK", "SDA"];
      labels.forEach((pin, i) => ctx.fillText(pin, 42 + i * 48, 572));
    });
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42 });

    const pcb = new THREE.Mesh(new THREE.BoxGeometry(T, H, D), [
      faceMat, faceMat, MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue, MAT.pcbBlue
    ]);
    group.add(pcb);

    const chip = new THREE.Mesh(new THREE.BoxGeometry(.85, 6.4, 6.4), MAT.darkIC);
    chip.position.set(1.1, -12, 0);
    group.add(chip);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const contact = new THREE.Mesh(new THREE.BoxGeometry(.18, .38, 1), MAT.silverMetal);
        contact.position.set(.91, -14.2 + i * .88, side * 3.4);
        group.add(contact);
      }
      for (let i = 0; i < 3; i++) {
        const passive = new THREE.Mesh(new THREE.BoxGeometry(.45, 1.65, .95), i === 1 ? MAT.capTan : MAT.darkIC);
        passive.position.set(1, -13.8 + i * 2.6, side * 6.25);
        group.add(passive);
      }
    }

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
      pinRegistry.RC522[name] = new THREE.Vector3(x + lz * Math.sin(angle), y + pinY - 3.0, z + lz * Math.cos(angle));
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

    const seam = new THREE.Mesh(new THREE.BoxGeometry(19.8, .75, 23.1), MAT.darkIC);
    seam.position.y = 13.8;
    group.add(seam);
    for (const side of [-1, 1]) {
      for (const y of [-15, 15]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, .5, 12), MAT.silverMetal);
        screw.rotation.z = Math.PI / 2;
        screw.position.set(side * 9.5, y, 8);
        group.add(screw);
      }
    }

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
      const inset = new THREE.Mesh(new THREE.CylinderGeometry(6.27, 6.27, .35, 24), MAT.darkIC);
      inset.position.set(dx, -12.35, 0);
      group.add(inset);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(6.77, .36, 8, 28), MAT.silverMetal);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(dx, -12.38, 0);
      group.add(rim);
      for (const offset of [-3.3, -1.65, 0, 1.65, 3.3]) {
        const grille = new THREE.Mesh(new THREE.BoxGeometry(.35, .34, 9.2), MAT.copperLead);
        grille.position.set(dx + offset, -12.56, 0);
        group.add(grille);
      }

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

    for (const yEnd of [-10.3, 9.7]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(12.35, .62, 21.35), MAT.pcbBlue);
      rim.position.y = yEnd;
      group.add(rim);
    }
    for (const yEnd of [-13.25, 13.25]) {
      const hole = new THREE.Mesh(new THREE.TorusGeometry(1.38, .31, 8, 18), MAT.silverMetal);
      hole.position.set(0, yEnd, -10.8);
      group.add(hole);
    }
    const sticker = makeCanvasTex(256, 140, (ctx, w, h) => {
      ctx.fillStyle = "#2263ae"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#eeeff6"; ctx.textAlign = "center";
      ctx.font = "bold 42px sans-serif"; ctx.fillText("SG90", w / 2, 62);
      ctx.font = "bold 20px monospace"; ctx.fillText("MICRO SERVO", w / 2, 93);
      ctx.fillText(label, w / 2, 120);
    });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 10.1),
      new THREE.MeshStandardMaterial({ map: sticker, roughness: .44, side: THREE.DoubleSide }));
    decal.rotation.y = Math.PI / 2;
    decal.position.set(6.05, .8, 0);
    group.add(decal);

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

    const screw = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .35, 12), MAT.silverMetal);
    screw.position.set(-2 * dir, 5.3, 0);
    group.add(screw);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(2.25, .08, .34), MAT.darkIC);
    slot.position.set(-2 * dir, 5.52, 0);
    group.add(slot);
    const comparator = new THREE.Mesh(new THREE.BoxGeometry(4, .88, 3.3), MAT.darkIC);
    comparator.position.set(5.8 * dir, 1.4, .5);
    group.add(comparator);
    for (const offset of [-.75, .75]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(1.1, .4, 1.7), offset < 0 ? MAT.capYellow : MAT.pcbGreen);
      led.position.set(-8.2 * dir, 1.14, offset * 3.8);
      group.add(led);
    }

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
      ctx.fillRect(0, 0, w, 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, w / 2, 74);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(sub, w / 2, 114);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('ASSUMPTION (Sec 3)', w / 2, 152);
      ctx.fillStyle = '#f87171';
      ctx.fillText('+5V', w * 0.34, h - 22);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('GND', w * 0.66, h - 22);
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, D),
      [MAT.pcbDarkBlue, MAT.pcbDarkBlue, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }), MAT.pcbDarkBlue, MAT.pcbDarkBlue, MAT.pcbDarkBlue]
    );
    pcb.position.y = 3.0;
    group.add(pcb);

    const jack = new THREE.Mesh(new THREE.BoxGeometry(11.0, 10.0, 9.0), MAT.blackPlastic);
    jack.position.set(-15, 8.5, -4);
    group.add(jack);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(11.0, 7.0, 11.0), MAT.darkIC);
    ind.position.set(12, 7.2, -3);
    group.add(ind);
    const term = new THREE.Mesh(
      new THREE.BoxGeometry(18.0, 8.5, 6.5),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 })
    );
    term.position.set(0, 7.8, D / 2 - 3.5);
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

  global.ParkingModels = {
    buildPIC16F877A, buildResistor, buildCeramicCap, buildCrystal20MHz,
    buildElectrolyticCap, buildICSPHeader, buildPushButton, buildLED,
    buildAMS1117, buildBSS138, buildContrastPot10k, build24C04, build24C04BypassCap,
    buildDFPlayerMini, buildRC522InKiosk, buildR307InTower, buildLCDInWall,
    buildHCSR04InPortal, buildSG90InPillar, buildFC51InBay, buildSpeaker,
    buildPowerSupply
  };
})(window);
