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
  function makeBBAttachedGroup(bb, name) {
    const g = new THREE.Group();
    g.name = name || '';
    g.position.set(bb.originX, 0, bb.originZ);
    g.rotation.y = bb.rotY;
    return g;
  }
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
  function buildBSS138(bb, startCol, moduleId) {
    const { SHIFTER_HEADER, SHIFTERS, MODULES, NETLIST } = global.PARKING_DATA;
    const spec = SHIFTERS[moduleId];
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
      SHIFTER_HEADER.forEach((key, i) => {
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
    setCustomTooltip(pcb, MODULES[moduleId].name,
      'Four bidirectional MOSFET channels. Onboard 10 kΩ pull-ups take the PIC side to 5 V for its ~4 V Schmitt high and the peripheral side to 3.3 V. Click for SPI timing.');

    const box = (w, h, d, material, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const padGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.15, 14);
    for (const [side, row, z] of [['HV', 'g', hv.z], ['LV', 'e', lv.z]]) {
      box(6 * PITCH, 2.2, 2.2, MAT.blackPlastic, cx, bb.topY + 2, z);
      SHIFTER_HEADER.forEach((key, i) => {
        const col = startCol + i;
        const point = bb.getHoleLocal(row, col);
        const pin = box(0.62, 6.5, 0.62, MAT.goldPin, point.x, bb.topY + 2.75, point.z);
        pin.name = key === 'GND' ? side + '-GND' : pinName(side, key);
        const pad = new THREE.Mesh(padGeo, MAT.silverMetal);
        pad.position.set(point.x, top + 0.03, point.z);
        group.add(pad);
        const wire = NETLIST.find(e => e.shifter === moduleId && e.channel === Number(key));
        const signal = wire ? `${wire.moduleLabel} ${wire.modulePin} ↔ PIC1 ${wire.picPinName} (#${wire.picPinNum})` :
          key === 'V' ? (side === 'HV' ? 'Logic +5 V' : 'AMS1117 +3.3 V') :
          key === 'GND' ? 'Common ground' : 'Spare channel. Leave both header pins open.';
        const title = `BSS138 #${spec.number} · ${pinName(side, key)} · BB1 ${row}${col}`;
        const tip = wire ? { hoverWireId: wire.id } : {};
        [pin, pad].forEach(mesh => setCustomTooltip(mesh, title, signal, tip));
      });
    }

    // Four SOT-23 packages and two SMD pull-ups per channel.
    for (let channel = 1; channel <= 4; channel++) {
      const x = cx + (channel - 2.5) * 3.7;
      const z = cz + 1.9;
      for (const [dx, dz] of [[-0.65, -0.56], [0.65, -0.56], [0, 0.56]]) {
        box(0.42, 0.2, 0.65, MAT.silverMetal, x + dx, top + 0.14, z + dz);
      }
      const mosfet = box(2.05, 0.75, 1.02, MAT.darkIC, x, top + 0.47, z);
      setCustomTooltip(mosfet, 'BSS138 · channel ' + channel, 'Gate referenced to LV. Source faces the 3.3 V side and drain faces the 5 V side.');
      for (const [side, offset] of [['HV', -0.84], ['LV', 0.84]]) {
        box(1.48, 0.27, 0.68, MAT.silverMetal, x + offset, top + 0.16, cz - 1.88);
        const resistor = box(0.93, 0.31, 0.69, MAT.darkIC, x + offset, top + 0.2, cz - 1.88);
        setCustomTooltip(resistor, `10 kΩ onboard · ${side}${channel}`, `Pulls channel ${channel} up to the ${side === 'HV' ? '5 V' : '3.3 V'} reference.`);
      }
    }

    tagModule(group, moduleId);
    return { group, anchor: bb.localToWorldVec(cx, top + 4, cz) };
  }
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

    // Local 100 µF / 16 V electrolytic decoupling cap right at the R307 JST connector:
    // + leg on pin 1 (5V, lx = -6.35), − white-stripe leg on pin 2 (GND, lx = -3.81)
    const r307Cap = new THREE.Group();
    const pin1X = -6.35;
    const pin2X = -6.35 + PITCH; // -3.81
    const capMidX = (pin1X + pin2X) / 2; // -5.08
    const capY = -26.4; // world y = 6.1 (clears Gate Tile y=3.0 and R307 housing y=11.5)
    const capRad = 2.6;
    const capLen = 8.4;
    const capStartZ = 2.8;

    // Two radial leads connecting directly to pin 1 (5V, +) and pin 2 (GND, −) stubs
    [pin1X, pin2X].forEach((lx) => {
      const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, capStartZ + 0.6, 8), MAT.silverMetal);
      lead.rotation.x = Math.PI / 2;
      lead.position.set(lx, capY, (capStartZ - 0.2) / 2);
      r307Cap.add(lead);
    });

    const r307CapTex = makeCanvasTex(512, 256, (ctx, W, H) => {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, W, H);
      // White negative stripe at u = 228/256 (points +X toward pin 2 GND)
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(424, 0, 64, H);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 54px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('−', 456, 54);
      ctx.fillText('−', 456, 128);
      ctx.fillText('−', 456, 202);
      // Red positive stripe at u = 100/256 (points -X toward pin 1 VCC +5 V)
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(178, 0, 44, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 48px monospace';
      ctx.fillText('+', 200, 54);
      ctx.fillText('+', 200, 128);
      ctx.fillText('+', 200, 202);
      // Value & voltage on top (+Y) and bottom (-Y) faces (rotated upright when cap extends +Z)
      [72, 328].forEach((cx) => {
        ctx.save();
        ctx.translate(cx, H / 2);
        ctx.rotate(Math.PI);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 42px sans-serif';
        ctx.fillText('100µF', 0, -26);
        ctx.font = 'bold 34px monospace';
        ctx.fillStyle = '#93c5fd';
        ctx.fillText('16V', 0, 34);
        ctx.restore();
      });
    });

    const capOrient = new THREE.Group();
    capOrient.position.set(capMidX, capY, capStartZ + capLen / 2);
    capOrient.rotation.x = Math.PI / 2; // cylinder +Y axis points +Z (out from connector)
    const capCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(capRad, capRad, capLen, 24),
      [
        new THREE.MeshStandardMaterial({ map: r307CapTex, roughness: 0.30, metalness: 0.25 }),
        MAT.silverMetal,
        MAT.blackPlastic
      ]
    );
    // Align white '−' stripe (u = 228/256) to +X (pin 2 GND) and red '+' (u = 100/256) to -X (pin 1 VCC)
    capCyl.rotation.y = Math.PI / 2 - (228 / 256) * Math.PI * 2;
    capOrient.add(capCyl);
    r307Cap.add(capOrient);

    // Front aluminum end-cap (+Z face) with crisp '+' on pin 1 (-X) side and '−' on pin 2 (+X) side
    const r307CapEndTex = makeCanvasTex(256, 256, (ctx, W, H) => {
      const grad = ctx.createRadialGradient(W * 0.42, H * 0.38, 12, W / 2, H / 2, W / 2);
      grad.addColorStop(0, '#f3f4f6');
      grad.addColorStop(1, '#9ca3af');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#6b7280';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(64, 64); ctx.lineTo(192, 192);
      ctx.moveTo(192, 64); ctx.lineTo(64, 192);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(52, H / 2, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 52px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', 52, H / 2 + 2);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(204, H / 2, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText('−', 204, H / 2 + 2);
    });
    const endDisc = new THREE.Mesh(
      new THREE.CircleGeometry(capRad - 0.1, 24),
      new THREE.MeshStandardMaterial({ map: r307CapEndTex, roughness: 0.28, metalness: 0.55 })
    );
    endDisc.position.set(capMidX, capY, capStartZ + capLen + 0.04);
    r307Cap.add(endDisc);

    group.add(r307Cap);
    tagModule(group, moduleId);
    setCustomTooltip(
      r307Cap,
      '100 µF / 16 V Electrolytic · R307 Local Decoupling Cap',
      'Polarized electrolytic across R307 JST connector pin 1 (VCC +5 V, + leg) and pin 2 (GND, − white-stripe leg). Absorbs optical-sensor & LED current spikes right at the connector.',
      { hoverWireId: 'B1-R307-VCC' }
    );

    return { group, anchor: new THREE.Vector3(x, y + 26, z) };
  }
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
  global.DeckModules = {buildPIC16F877A, buildBSS138, buildRC522InKiosk, buildR307InTower, buildLCDInWall, buildHCSR04InPortal, buildSG90InPillar, buildFC51InBay, buildCrystal20MHz};
})(window);
