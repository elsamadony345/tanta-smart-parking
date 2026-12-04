/**
 * 3D K150 PIC Programmer Station, Laptop running "Tanta Burners", USB Cable,
 * and Animated PIC16F877A Transfer (ZIF Socket <-> Board 1 / Board 2).
 * 100% offline — works via file:// double-click or serve.sh.
 */
(function (global) {
  'use strict';

  const PITCH = global.BREADBOARD.PITCH;

  // World placement beside Breadboard 1 (Front-Left workbench wing)
  const K150_POS = new THREE.Vector3(-296, 0, 118);
  const K150_ROTY = 0.12;

  const LAPTOP_POS = new THREE.Vector3(-406, 0, -26);
  const LAPTOP_ROTY = 0.34;

  // ZIF center in K150 local coordinates
  const ZIF_LOCAL_X = 9.0;
  const ZIF_LOCAL_Z = 4.5;
  const PCB_TOP_Y = 6.0;
  const ZIF_HEIGHT = 10.2;
  const ZIF_SEAT_Y = PCB_TOP_Y + ZIF_HEIGHT - 1.6; // pin legs sit 1.6 mm into ZIF slots

  const MAT = {
    silverMetal:  new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.24, metalness: 0.86 }),
    chrome:       new THREE.MeshStandardMaterial({ color: 0xe5e9f0, roughness: 0.18, metalness: 0.92 }),
    brass:        new THREE.MeshStandardMaterial({ color: 0xd4a437, roughness: 0.32, metalness: 0.80 }),
    darkIC:       new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.48, metalness: 0.14 }),
    blackPlastic: new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.56, metalness: 0.08 }),
    rubberCable:  new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.62, metalness: 0.06 }),
    pcbGreenSide: new THREE.MeshStandardMaterial({ color: 0x135a30, roughness: 0.52, metalness: 0.10 }),
    zifTeal:      new THREE.MeshStandardMaterial({ color: 0x1d8a64, roughness: 0.42, metalness: 0.06 }),
    zifDark:      new THREE.MeshStandardMaterial({ color: 0x135e44, roughness: 0.50, metalness: 0.08 }),
    aluminum:     new THREE.MeshStandardMaterial({ color: 0x475164, roughness: 0.34, metalness: 0.68 }),
    aluminumDark: new THREE.MeshStandardMaterial({ color: 0x2a303c, roughness: 0.44, metalness: 0.55 }),
    bezelBlack:   new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.28, metalness: 0.18 }),
    whitePlastic: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48, metalness: 0.05 })
  };

  function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  function tagGroup(group, moduleId) {
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.moduleId = moduleId;
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  function localToWorld(origin, rotY, lx, ly, lz) {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    return new THREE.Vector3(
      origin.x + lx * c + lz * s,
      origin.y + ly,
      origin.z - lx * s + lz * c
    );
  }

  function makeStationPlaque(title, sub, accent) {
    const tex = makeCanvasTex(640, 96, (ctx, W, H) => {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 14, H);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, 28, 34);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(sub, 28, 72);
    });
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 11.4),
      new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    );
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  // =========================================================================
  // 1. Standalone Animatable PIC16F877A (40-pin DIP, notch at -X, pin 1 at -X/+Z)
  // =========================================================================
  function makePICTopTexture(subtitle) {
    return makeCanvasTex(1024, 280, (ctx, W, H) => {
      ctx.fillStyle = '#1b1d22';
      ctx.fillRect(0, 0, W, H);

      // Clear semicircular notch at -X end (lever end)
      ctx.fillStyle = '#090a0d';
      ctx.beginPath();
      ctx.arc(0, H / 2, 38, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Bright pin-1 dot (bottom-left = -X, +Z)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(46, H - 54, 11, 0, Math.PI * 2);
      ctx.fill();

      // Main IC laser marking
      ctx.fillStyle = '#f1f5f9';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PIC16F877A-I/P', W / 2 + 12, H / 2 - 20);

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 21px monospace';
      ctx.fillText(subtitle, W / 2 + 12, H / 2 + 20);

      // Pin numbers & names
      const pinout = global.PARKING_DATA.PIC_PINOUT;
      ctx.font = 'bold 14px monospace';
      const padX = 36;
      const stepX = (W - padX * 2) / 19;
      pinout.forEach((p) => {
        const px = padX + p.offset * stepX;
        const shortN = p.name.split('/')[0].replace(' (OD)', '');
        if (p.side === 'bottom') {
          ctx.fillStyle = p.pin === 1 ? '#fbbf24' : '#94a3b8';
          ctx.fillText(String(p.pin), px, H - 14);
          ctx.fillStyle = p.pin === 1 ? '#fbbf24' : '#38bdf8';
          ctx.fillText(shortN, px, H - 34);
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(String(p.pin), px, 14);
          ctx.fillStyle = '#38bdf8';
          ctx.fillText(shortN, px, 34);
        }
      });
    });
  }

  function buildMovablePIC() {
    const group = new THREE.Group();
    group.name = 'PIC16F877A_Animated';

    const bodyLen = 52.0;
    const bodyWid = 13.6;
    const bodyH = 4.2;

    const texBoard1 = makePICTopTexture('board1.hex · AUTH (0x3F72)');
    const texBoard2 = makePICTopTexture('board2.hex · GATES/LOT (0x3F72)');
    const topMat = new THREE.MeshStandardMaterial({ map: texBoard1, roughness: 0.44, metalness: 0.12 });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bodyLen, bodyH, bodyWid),
      [MAT.darkIC, MAT.darkIC, topMat, MAT.darkIC, MAT.darkIC, MAT.darkIC]
    );
    body.position.set(0, 2.6 + bodyH / 2, 0);
    group.add(body);

    // Physical 3D notch recess marker on the -X end so the notch is unmistakable in 3D
    const notchRecess = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, bodyH + 0.12, 16, 1, false, -Math.PI / 2, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.9, metalness: 0.0 })
    );
    notchRecess.position.set(-bodyLen / 2 + 0.15, 2.6 + bodyH / 2, 0);
    notchRecess.rotation.y = Math.PI / 2;
    group.add(notchRecess);

    // Physical pin-1 indicator dimple
    const pin1Dot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.25, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1 })
    );
    pin1Dot.position.set(-bodyLen / 2 + 3.2, 2.6 + bodyH + 0.08, bodyWid / 2 - 2.6);
    group.add(pin1Dot);

    // 40 DIP legs (pins 1..20 on +Z, pins 21..40 on -Z, 0.6" = 15.24 mm spacing)
    const legGeo = new THREE.BoxGeometry(0.65, 3.6, 0.55);
    const shoulderGeo = new THREE.BoxGeometry(0.95, 0.7, 1.3);
    const halfRowZ = 7.62;
    for (let i = 0; i < 20; i++) {
      const x = (i - 9.5) * PITCH;
      const legB = new THREE.Mesh(legGeo, MAT.silverMetal);
      legB.position.set(x, 1.8, halfRowZ);
      group.add(legB);
      const shB = new THREE.Mesh(shoulderGeo, MAT.silverMetal);
      shB.position.set(x, 3.4, halfRowZ - 0.5);
      group.add(shB);

      const legT = new THREE.Mesh(legGeo, MAT.silverMetal);
      legT.position.set(x, 1.8, -halfRowZ);
      group.add(legT);
      const shT = new THREE.Mesh(shoulderGeo, MAT.silverMetal);
      shT.position.set(x, 3.4, -halfRowZ + 0.5);
      group.add(shT);
    }

    // Subtle landing halo ring (shown briefly when chip seats into breadboard)
    const ringGeo = new THREE.RingGeometry(18, 22, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0
    });
    const landingRing = new THREE.Mesh(ringGeo, ringMat);
    landingRing.rotation.x = -Math.PI / 2;
    landingRing.position.set(0, 0.35, 0);
    group.add(landingRing);

    tagGroup(group, 'K150');

    return {
      group,
      setHexLabel(which) {
        topMat.map = which === 'board2' ? texBoard2 : texBoard1;
        topMat.needsUpdate = true;
      },
      setHalo(opacity, scale) {
        ringMat.opacity = opacity;
        landingRing.scale.set(scale, scale, 1);
      }
    };
  }

  // =========================================================================
  // 2. 3D K150 Programmer Board (Green PCB, 40-pin ZIF + Lever, USB-B, LEDs)
  // =========================================================================
  function buildK150Board() {
    const group = new THREE.Group();
    group.name = 'K150_Programmer';
    group.position.copy(K150_POS);
    group.rotation.y = K150_ROTY;

    const pcbW = 94.0;
    const pcbD = 58.0;
    const pcbH = 1.8;

    // 4 brass corner standoffs
    const standoffGeo = new THREE.CylinderGeometry(2.2, 2.2, 4.2, 12);
    [[-42, -24], [42, -24], [-42, 24], [42, 24]].forEach(([sx, sz]) => {
      const st = new THREE.Mesh(standoffGeo, MAT.brass);
      st.position.set(sx, 2.1, sz);
      group.add(st);
    });

    // Green PCB with detailed silkscreen & copper traces
    const pcbTex = makeCanvasTex(1024, 640, (ctx, W, H) => {
      ctx.fillStyle = '#156a38';
      ctx.fillRect(0, 0, W, H);

      // Subtle copper trace pattern
      ctx.strokeStyle = 'rgba(46, 160, 88, 0.42)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 18; i++) {
        const x = 360 + i * 28;
        ctx.beginPath();
        ctx.moveTo(x, 220);
        ctx.lineTo(x, 120);
        ctx.lineTo(x - 40, 80);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(110, 120);
      ctx.lineTo(240, 120);
      ctx.lineTo(290, 175);
      ctx.lineTo(390, 175);
      ctx.stroke();

      // White silkscreen border
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.65)';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, W - 28, H - 28);

      // Corner mounting hole rings
      [[54, 54], [W - 54, 54], [54, H - 54], [W - 54, H - 54]].forEach(([mx, my]) => {
        ctx.fillStyle = '#d4a437';
        ctx.beginPath(); ctx.arc(mx, my, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.fill();
      });

      // Silkscreen labels
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('K150 PIC PROGRAMMER', 245, 58);
      ctx.font = 'bold 18px monospace';
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText('P18A · FW 3 · 40-PIN ZIF', 245, 86);

      // Pin 1 / Lever indicator near ZIF
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('◀ PIN 1', 210, 560);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 17px monospace';
      ctx.fillText('LEVER END', 210, 584);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('USB-B', 96, 178);
      ctx.fillText('PWR', 112, 434);
      ctx.fillText('PGM', 112, 514);
      ctx.fillText('ICSP', 816, 175);
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(pcbW, pcbH, pcbD),
      [
        MAT.pcbGreenSide, MAT.pcbGreenSide,
        new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.45, metalness: 0.12 }),
        MAT.pcbGreenSide, MAT.pcbGreenSide, MAT.pcbGreenSide
      ]
    );
    pcb.position.set(0, 4.2 + pcbH / 2, 0);
    group.add(pcb);

    // --- 40-Pin ZIF Socket (Textool / Aries style) ---
    const zifGroup = new THREE.Group();
    zifGroup.position.set(ZIF_LOCAL_X, PCB_TOP_Y, ZIF_LOCAL_Z);

    const zifLen = 65.0;
    const zifWid = 24.0;

    // Lower ZIF base
    const zifBase = new THREE.Mesh(
      new THREE.BoxGeometry(zifLen, ZIF_HEIGHT * 0.58, zifWid),
      MAT.zifDark
    );
    zifBase.position.set(0, ZIF_HEIGHT * 0.29, 0);
    zifGroup.add(zifBase);

    // Upper sliding top plate with pin slots & pin-1 markings
    const zifTopTex = makeCanvasTex(1024, 384, (ctx, W, H) => {
      ctx.fillStyle = '#20956c';
      ctx.fillRect(0, 0, W, H);

      // Subtle bevel edge
      ctx.strokeStyle = '#156a4c';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, W - 8, H - 8);

      // Recessed center channel
      ctx.fillStyle = '#177554';
      ctx.fillRect(92, H / 2 - 42, W - 150, 84);

      // Pin-1 triangle + notch arrow at -X lever end
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(46, H - 58);
      ctx.lineTo(72, H - 44);
      ctx.lineTo(72, H - 72);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 24px monospace';
      ctx.fillText('1', 26, H - 50);

      // 40 ZIF contact slots (2 rows × 20)
      const padLeft = 108;
      const stepX = (W - 186) / 19;
      for (let i = 0; i < 20; i++) {
        const px = padLeft + i * stepX;
        // Front row (pins 1..20, +Z)
        ctx.fillStyle = '#0c1412';
        ctx.fillRect(px - 8, H - 94, 16, 42);
        ctx.fillStyle = '#d4a437';
        ctx.fillRect(px - 3, H - 88, 6, 30);
        // Back row (pins 21..40, -Z)
        ctx.fillStyle = '#0c1412';
        ctx.fillRect(px - 8, 52, 16, 42);
        ctx.fillStyle = '#d4a437';
        ctx.fillRect(px - 3, 58, 6, 30);
      }

      // Embossed ZIF label
      ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('40-PIN ZIF SOCKET · TEXTOOL', W / 2 + 12, H / 2 + 7);
    });

    const zifTop = new THREE.Mesh(
      new THREE.BoxGeometry(zifLen - 1.2, ZIF_HEIGHT * 0.44, zifWid - 1.2),
      [
        MAT.zifTeal, MAT.zifTeal,
        new THREE.MeshStandardMaterial({ map: zifTopTex, roughness: 0.40, metalness: 0.08 }),
        MAT.zifTeal, MAT.zifTeal, MAT.zifTeal
      ]
    );
    zifTop.position.set(0, ZIF_HEIGHT * 0.78, 0);
    zifGroup.add(zifTop);

    // --- ZIF Locking Lever (at the -X pin-1 end, front +Z side, pivots upward to unlock!) ---
    const leverPivot = new THREE.Group();
    leverPivot.position.set(-zifLen / 2 + 1.8, ZIF_HEIGHT * 0.64, zifWid / 2 + 1.4);

    // Hinge collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 4.4, 14), MAT.chrome);
    collar.rotation.x = Math.PI / 2;
    leverPivot.add(collar);

    // Horizontal axle sticking out +Z toward viewer
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.8, 12), MAT.chrome);
    stub.rotation.x = Math.PI / 2;
    stub.position.set(0, 0, 1.8);
    leverPivot.add(stub);

    // Main stainless-steel lever arm lying alongside the front (+Z) of the ZIF when locked,
    // swinging straight up (~76°) from the -X lever end when unlocked!
    const armLen = 30.0;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, armLen, 14), MAT.chrome);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(armLen / 2, 0, 3.4);
    leverPivot.add(arm);

    // Knurled ergonomic handle grip at the end of the lever
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.1, 7.2, 16), MAT.blackPlastic);
    tip.rotation.z = Math.PI / 2;
    tip.position.set(armLen + 2.8, 0, 3.4);
    leverPivot.add(tip);

    // Lever-end cam block on the -X face of the ZIF
    const camBlock = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.6, zifWid - 1.5), MAT.zifDark);
    camBlock.position.set(-zifLen / 2 - 1.6, ZIF_HEIGHT * 0.56, 0);
    zifGroup.add(camBlock);

    zifGroup.add(leverPivot);
    group.add(zifGroup);

    // --- USB-B Port (classic tall metallic square connector on back-left edge, facing -Z) ---
    const usbBGroup = new THREE.Group();
    usbBGroup.position.set(-34.0, PCB_TOP_Y + 5.6, -pcbD / 2 + 6.5);

    const usbShell = new THREE.Mesh(new THREE.BoxGeometry(12.2, 11.2, 16.0), MAT.silverMetal);
    usbBGroup.add(usbShell);

    const usbCavity = new THREE.Mesh(new THREE.BoxGeometry(8.6, 7.6, 1.2), MAT.blackPlastic);
    usbCavity.position.set(0, 0, -7.8);
    usbBGroup.add(usbCavity);

    const usbTongue = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.0, 2.0), MAT.whitePlastic);
    usbTongue.position.set(0, 0, -7.2);
    usbBGroup.add(usbTongue);

    // Molded USB-B plug inserted into port
    const plugBody = new THREE.Mesh(new THREE.BoxGeometry(11.4, 10.2, 16.5), MAT.blackPlastic);
    plugBody.position.set(0, 0, -15.5);
    usbBGroup.add(plugBody);

    const plugBoot = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 9.0, 14), MAT.rubberCable);
    plugBoot.rotation.x = Math.PI / 2;
    plugBoot.position.set(0, 0, -27.5);
    usbBGroup.add(plugBoot);

    group.add(usbBGroup);

    // --- Status LEDs (Power + Programming Activity) ---
    const pwrLedMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.25
    });
    const pgmLedMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.25
    });

    function addStatusLed(lx, lz, mat) {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.4, 14), MAT.blackPlastic);
      bezel.position.set(lx, PCB_TOP_Y + 0.7, lz);
      group.add(bezel);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 10), mat);
      dome.position.set(lx, PCB_TOP_Y + 2.2, lz);
      group.add(dome);
    }
    addStatusLed(-38.0, 12.5, pwrLedMat);
    addStatusLed(-38.0, 20.5, pgmLedMat);

    // --- Supporting K150 Board Components (Controller IC, USB-UART, Crystal, Caps, ICSP) ---
    // PIC16F628A controller DIP-18
    const ctrlIC = new THREE.Mesh(new THREE.BoxGeometry(22.5, 3.2, 7.6), MAT.darkIC);
    ctrlIC.position.set(-4.0, PCB_TOP_Y + 2.0, -19.5);
    group.add(ctrlIC);

    // PL2303 / FTDI USB-UART SOIC
    const uartIC = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.8, 7.2), MAT.darkIC);
    uartIC.position.set(-34.0, PCB_TOP_Y + 1.1, -4.5);
    group.add(uartIC);

    // 6 MHz / 12 MHz metallic crystal
    const xtal = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.6, 4.4), MAT.chrome);
    xtal.position.set(15.5, PCB_TOP_Y + 1.8, -19.5);
    group.add(xtal);

    // 2× electrolytic capacitors
    const capGeo = new THREE.CylinderGeometry(3.1, 3.1, 8.2, 16);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.3 });
    [[-21.5, -16.0], [-21.5, -6.5]].forEach(([cx, cz]) => {
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(cx, PCB_TOP_Y + 4.1, cz);
      group.add(cap);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.3, 14), MAT.silverMetal);
      capTop.position.set(cx, PCB_TOP_Y + 8.3, cz);
      group.add(capTop);
    });

    // 6-pin male ICSP header on back-right
    const icspBase = new THREE.Mesh(new THREE.BoxGeometry(15.5, 2.6, 3.0), MAT.blackPlastic);
    icspBase.position.set(33.5, PCB_TOP_Y + 1.3, -19.5);
    group.add(icspBase);
    for (let i = 0; i < 6; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.65), MAT.brass);
      pin.position.set(33.5 + (i - 2.5) * 2.54, PCB_TOP_Y + 4.2, -19.5);
      group.add(pin);
    }

    // Tabletop plaque right in front of K150
    const plaque = makeStationPlaque('K150 PIC PROGRAMMER', '40-Pin ZIF · Pin 1 at Lever · USB-B', '#22c55e');
    plaque.position.set(0, 0.45, pcbD / 2 + 8.5);
    group.add(plaque);

    tagGroup(group, 'K150');

    // Compute world position of USB-B cable exit point
    const usbCableStartWorld = localToWorld(K150_POS, K150_ROTY, -34.0, PCB_TOP_Y + 5.6, -pcbD / 2 + 6.5 - 31.5);
    const zifSeatWorld = localToWorld(K150_POS, K150_ROTY, ZIF_LOCAL_X, ZIF_SEAT_Y, ZIF_LOCAL_Z);

    return {
      group,
      leverPivot,
      pgmLedMat,
      usbCableStartWorld,
      zifSeatWorld,
      anchor: localToWorld(K150_POS, K150_ROTY, 0, 28, 0)
    };
  }

  // =========================================================================
  // 3. Simple 3D Laptop with "Tanta Burners" Screen Texture
  // =========================================================================
  function buildLaptop() {
    const group = new THREE.Group();
    group.name = 'Laptop_TantaBurners';
    group.position.copy(LAPTOP_POS);
    group.rotation.y = LAPTOP_ROTY;

    const baseW = 256.0;
    const baseD = 178.0;
    const baseH = 10.5;
    const footH = 1.5;

    // 4 rubber feet
    const footGeo = new THREE.CylinderGeometry(5.0, 5.0, footH, 14);
    [[-108, -72], [108, -72], [-108, 72], [108, 72]].forEach(([fx, fz]) => {
      const f = new THREE.Mesh(footGeo, MAT.blackPlastic);
      f.position.set(fx, footH / 2, fz);
      group.add(f);
    });

    // Keyboard deck texture
    const deckTex = makeCanvasTex(1024, 712, (ctx, W, H) => {
      ctx.fillStyle = '#434c5e';
      ctx.fillRect(0, 0, W, H);

      // Subtle brushed metallic sheen
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, 'rgba(255,255,255,0.06)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.02)');
      g.addColorStop(1, 'rgba(255,255,255,0.04)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Speaker grilles (left & right)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      for (let gx = 0; gx < 5; gx++) {
        for (let gy = 0; gy < 28; gy++) {
          ctx.fillRect(36 + gx * 8, 92 + gy * 11, 4, 4);
          ctx.fillRect(W - 72 + gx * 8, 92 + gy * 11, 4, 4);
        }
      }

      // Keyboard recess
      const kbX = 96, kbY = 82, kbW = W - 192, kbH = 316;
      ctx.fillStyle = '#1d222c';
      ctx.fillRect(kbX, kbY, kbW, kbH);

      // Chiclet key grid
      const rows = [14, 14, 13, 12, 8];
      const rowH = (kbH - 28) / rows.length;
      rows.forEach((cols, r) => {
        const y = kbY + 12 + r * rowH;
        const keyGap = 6;
        const keyW = (kbW - 24 - (cols - 1) * keyGap) / cols;
        for (let c = 0; c < cols; c++) {
          const x = kbX + 12 + c * (keyW + keyGap);
          ctx.fillStyle = '#0f131a';
          ctx.fillRect(x, y, keyW, rowH - 7);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 0.5, y + 0.5, keyW - 1, rowH - 8);
        }
      });

      // Glass trackpad
      const tpW = 300, tpH = 196;
      const tpX = (W - tpW) / 2, tpY = 440;
      ctx.fillStyle = '#363e4e';
      ctx.fillRect(tpX, tpY, tpW, tpH);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(tpX, tpY, tpW, tpH);
    });

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(baseW, baseH, baseD),
      [
        MAT.aluminum, MAT.aluminum,
        new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.42, metalness: 0.45 }),
        MAT.aluminumDark, MAT.aluminum, MAT.aluminum
      ]
    );
    base.position.set(0, footH + baseH / 2, 0);
    group.add(base);

    // Right-side USB-A port + plugged-in USB-A connector
    const usbAX = baseW / 2;
    const usbAY = footH + baseH * 0.52;
    const usbAZ = -18.0;

    const usbASlot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.6, 13.0), MAT.blackPlastic);
    usbASlot.position.set(usbAX + 0.2, usbAY, usbAZ);
    group.add(usbASlot);

    const usbAPlug = new THREE.Mesh(new THREE.BoxGeometry(15.5, 7.6, 14.5), MAT.blackPlastic);
    usbAPlug.position.set(usbAX + 8.0, usbAY, usbAZ);
    group.add(usbAPlug);

    const usbABoot = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.8, 8.5, 14), MAT.rubberCable);
    usbABoot.rotation.z = Math.PI / 2;
    usbABoot.position.set(usbAX + 19.2, usbAY, usbAZ);
    group.add(usbABoot);

    // Hinge cylinder at back edge
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 174, 16), MAT.aluminumDark);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, footH + baseH + 1.0, -baseD / 2 + 4.0);
    group.add(hinge);

    // Display Lid pivoted at back edge (~107° open = leaning back 17° from vertical)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, footH + baseH + 1.5, -baseD / 2 + 4.0);
    lidPivot.rotation.x = -0.29;

    const lidW = baseW;
    const lidH = 166.0;
    const lidThick = 5.4;

    const lidBack = new THREE.Mesh(new THREE.BoxGeometry(lidW, lidH, lidThick), MAT.aluminum);
    lidBack.position.set(0, lidH / 2, -lidThick / 2);
    lidPivot.add(lidBack);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(lidW - 4.0, lidH - 4.0, 0.8), MAT.bezelBlack);
    bezel.position.set(0, lidH / 2, 0.25);
    lidPivot.add(bezel);

    // Tiny webcam dot at top center of bezel
    const camDot = new THREE.Mesh(new THREE.CircleGeometry(1.5, 14), new THREE.MeshBasicMaterial({ color: 0x334155 }));
    camDot.position.set(0, lidH - 5.2, 0.72);
    lidPivot.add(camDot);

    // Screen Plane (16:10 exact ratio matching 1440×900 dark-programming.png)
    const screenW = 236.8;
    const screenH = 148.0;

    // Fallback placeholder canvas drawn synchronously, immediately replaced once PNG loads
    const fallbackTex = makeCanvasTex(720, 450, (ctx, W, H) => {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f97316';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText('Tanta Burners', 48, 84);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '20px monospace';
      ctx.fillText('K150 PIC Programmer · PIC16F877A · 0x3F72', 48, 128);
    });

    const screenMat = new THREE.MeshBasicMaterial({
      map: fallbackTex,
      toneMapped: false
    });

    // Load dark-programming.png cleanly in BOTH http:// (assets/dark-programming.png)
    // and file:// (embedded data URI in js/programming_assets.js to avoid WebGL CORS taint)
    const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    const dataUri = global.PROGRAMMING_ASSETS && global.PROGRAMMING_ASSETS.screenDataUri;
    const screenSrc = (isFileProto && dataUri) ? dataUri : 'assets/dark-programming.png';

    const loader = new THREE.TextureLoader();
    loader.load(
      screenSrc,
      (tex) => {
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = 8;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        screenMat.map = tex;
        screenMat.needsUpdate = true;
      },
      undefined,
      () => {
        // If HTTP load somehow failed, fall back to embedded data URI
        if (dataUri && screenSrc !== dataUri) {
          loader.load(dataUri, (tex) => {
            tex.encoding = THREE.sRGBEncoding;
            tex.anisotropy = 8;
            screenMat.map = tex;
            screenMat.needsUpdate = true;
          });
        }
      }
    );

    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), screenMat);
    screenMesh.position.set(0, lidH / 2 - 1.0, 0.78);
    lidPivot.add(screenMesh);

    group.add(lidPivot);
    tagGroup(group, 'LAPTOP');

    const usbCableEndWorld = localToWorld(LAPTOP_POS, LAPTOP_ROTY, usbAX + 23.0, usbAY, usbAZ);
    const anchor = localToWorld(LAPTOP_POS, LAPTOP_ROTY, 0, 178, -50);

    return {
      group,
      usbCableEndWorld,
      anchor
    };
  }

  // =========================================================================
  // 4. 3D USB Cable (TubeGeometry from K150 USB-B to Laptop USB-A)
  // =========================================================================
  function buildUsbCable(startWorld, endWorld) {
    const group = new THREE.Group();
    group.name = 'USB_Cable_K150_Laptop';

    // Direction out of K150 USB-B (roughly -Z in K150 local)
    const k150Out = localToWorld(K150_POS, K150_ROTY, -34.0, PCB_TOP_Y + 5.6, -58.0 / 2 - 42.0);
    // Direction out of Laptop USB-A (roughly +X in Laptop local)
    const laptopOut = localToWorld(LAPTOP_POS, LAPTOP_ROTY, 128.0 + 38.0, 6.2, -18.0);
    const laptopSweep = localToWorld(LAPTOP_POS, LAPTOP_ROTY, 128.0 + 62.0, 3.0, 12.0);

    const pts = [
      startWorld.clone(),
      new THREE.Vector3(k150Out.x, 7.2, k150Out.z),
      new THREE.Vector3(-314, 3.0, 44),
      new THREE.Vector3(-254, 2.8, 16),
      laptopSweep,
      new THREE.Vector3(laptopOut.x, 5.4, laptopOut.z),
      endWorld.clone()
    ];

    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
    const tubeGeo = new THREE.TubeGeometry(curve, 72, 2.25, 12, false);
    const cableMesh = new THREE.Mesh(tubeGeo, MAT.rubberCable);
    cableMesh.castShadow = true;
    cableMesh.receiveShadow = true;
    group.add(cableMesh);

    // Classic cylindrical ferrite bead choke near the K150 end of the USB cable
    const beadT = 0.14;
    const beadPos = curve.getPointAt(beadT);
    const beadTan = curve.getTangentAt(beadT).normalize();
    const bead = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 15.0, 16), MAT.blackPlastic);
    bead.position.copy(beadPos);
    bead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beadTan);
    bead.castShadow = true;
    group.add(bead);

    tagGroup(group, 'K150');
    return { group };
  }

  // =========================================================================
  // 5. Master Programming Station Controller & Chip Lift/Land Animation
  // =========================================================================
  function buildProgrammingStation(scene, bbs, registry) {
    const root = new THREE.Group();
    root.name = 'Programming_Station';

    const k150 = buildK150Board();
    const laptop = buildLaptop();
    const usbCable = buildUsbCable(k150.usbCableStartWorld, laptop.usbCableEndWorld);
    const chip = buildMovablePIC();

    root.add(k150.group, laptop.group, usbCable.group, chip.group);
    scene.add(root);

    // Compute exact world seat poses for PIC1 (BB1 col 16) and PIC2 (BB2 col 14)
    function computeBBPicPose(bb, startCol) {
      const p1 = bb.getHoleLocal('d', startCol);
      const p20 = bb.getHoleLocal('d', startCol + 19);
      const p40 = bb.getHoleLocal('h', startCol);
      const cx = (p1.x + p20.x) / 2;
      const cz = (p1.z + p40.z) / 2;
      return {
        pos: bb.localToWorldVec(cx, bb.topY, cz),
        rotY: bb.rotY
      };
    }

    const POSES = {
      ZIF:  { pos: k150.zifSeatWorld.clone(), rotY: K150_ROTY },
      PIC1: computeBBPicPose(bbs.BB1, 16),
      PIC2: computeBBPicPose(bbs.BB2, 14)
    };

    const qZif  = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), POSES.ZIF.rotY);
    const qPic1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), POSES.PIC1.rotY);
    const qPic2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), POSES.PIC2.rotY);
    const QUATS = { ZIF: qZif, PIC1: qPic1, PIC2: qPic2 };

    // Initial chip state: seated in K150 ZIF socket, lever locked
    chip.group.position.copy(POSES.ZIF.pos);
    chip.group.quaternion.copy(QUATS.ZIF);
    k150.leverPivot.rotation.z = 0;

    let currentLocation = 'ZIF'; // 'ZIF' | 'PIC1' | 'PIC2'
    let hiddenBoardPicId = null; // hides stationary PIC1 or PIC2 while animated chip flies/lands there
    let selectedHex = 'board1';  // 'board1' | 'board2'
    let anim = null;
    let verifyFlashUntil = 0;
    let statusCallback = null;

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function setBoardPicVisibility(picId, visible) {
      const reg = registry && registry.modules && registry.modules[picId];
      if (reg && reg.groups && reg.groups[0]) {
        reg.groups[0].visible = visible;
      }
    }

    function restoreHiddenBoardPic() {
      if (hiddenBoardPicId) {
        setBoardPicVisibility(hiddenBoardPicId, true);
        hiddenBoardPicId = null;
      }
    }

    function emitStatus(text, phase) {
      if (typeof statusCallback === 'function') statusCallback(text, phase);
    }

    function selectHex(which) {
      selectedHex = which === 'board2' ? 'board2' : 'board1';
      chip.setHexLabel(selectedHex);
      if (currentLocation !== 'ZIF') {
        resetToZIF(true);
      }
      triggerVerifyPulse();
    }

    function triggerVerifyPulse() {
      verifyFlashUntil = performance.now() + 1800;
      emitStatus(`Program + Verify ${selectedHex}.hex · Config 0x3F72 ✓`, 'verifying');
    }

    function resetToZIF(silent) {
      anim = null;
      restoreHiddenBoardPic();
      currentLocation = 'ZIF';
      chip.group.visible = true;
      chip.group.position.copy(POSES.ZIF.pos);
      chip.group.quaternion.copy(QUATS.ZIF);
      chip.setHalo(0, 1);
      k150.leverPivot.rotation.z = 0;
      if (!silent) {
        emitStatus('PIC16F877A seated in K150 ZIF (Pin 1 at lever end, locked)', 'zif');
      }
    }

    function startTransferTo(targetBoard, onCameraCue) {
      const targetId = targetBoard === 'PIC2' || targetBoard === 'board2' ? 'PIC2' : 'PIC1';
      selectedHex = targetId === 'PIC2' ? 'board2' : 'board1';
      chip.setHexLabel(selectedHex);

      // Start cleanly from ZIF
      restoreHiddenBoardPic();
      chip.group.visible = true;
      chip.group.position.copy(POSES.ZIF.pos);
      chip.group.quaternion.copy(QUATS.ZIF);
      chip.setHalo(0, 1);

      // Hide stationary target PIC so the animated chip visibly lands into the empty holes
      hiddenBoardPicId = targetId;
      setBoardPicVisibility(targetId, false);

      currentLocation = 'MOVING';
      anim = {
        targetId,
        startTime: performance.now(),
        duration: 2850,
        fromPos: POSES.ZIF.pos.clone(),
        toPos: POSES[targetId].pos.clone(),
        fromQuat: QUATS.ZIF.clone(),
        toQuat: QUATS[targetId].clone(),
        camCued: false,
        onCameraCue
      };

      emitStatus(`Unlocking ZIF lever to lift ${selectedHex} chip…`, 'moving');
    }

    function update(nowMs, elapsedSec) {
      // K150 PGM LED pulsing feedback
      if (nowMs < verifyFlashUntil) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 22);
        k150.pgmLedMat.color.setHex(0xf59e0b);
        k150.pgmLedMat.emissive.setHex(0xf59e0b);
        k150.pgmLedMat.emissiveIntensity = 0.4 + pulse * 1.9;
      } else if (currentLocation === 'PIC1' || currentLocation === 'PIC2') {
        k150.pgmLedMat.color.setHex(0x22c55e);
        k150.pgmLedMat.emissive.setHex(0x22c55e);
        k150.pgmLedMat.emissiveIntensity = 1.25;
      } else {
        const idlePulse = 0.5 + 0.5 * Math.sin(elapsedSec * 4.0);
        k150.pgmLedMat.color.setHex(0xf59e0b);
        k150.pgmLedMat.emissive.setHex(0xf59e0b);
        k150.pgmLedMat.emissiveIntensity = 0.75 + idlePulse * 0.75;
      }

      if (!anim) return;

      const u = Math.min(1, (nowMs - anim.startTime) / anim.duration);
      const liftH = 44.0;
      const arcPeakY = anim.targetId === 'PIC2' ? 128.0 : 96.0;
      const openAngle = 1.32; // ~76 degrees open

      if (u < 0.16) {
        // Phase 1: Unlock ZIF lever
        const p = easeInOutCubic(u / 0.16);
        k150.leverPivot.rotation.z = p * openAngle;
        chip.group.position.copy(anim.fromPos);
        chip.group.quaternion.copy(anim.fromQuat);
      } else if (u < 0.34) {
        // Phase 2: Lift straight out of ZIF socket
        const p = easeInOutCubic((u - 0.16) / 0.18);
        k150.leverPivot.rotation.z = openAngle;
        chip.group.position.set(anim.fromPos.x, anim.fromPos.y + liftH * p, anim.fromPos.z);
        chip.group.quaternion.copy(anim.fromQuat);
        if (!anim.camCued && u > 0.24) {
          anim.camCued = true;
          const label = anim.targetId === 'PIC1' ? 'Board 1 (BB1 cols 16–35)' : 'Board 2 (BB2 cols 14–33)';
          emitStatus(`Moving PIC16F877A to ${label}…`, 'moving');
          if (typeof anim.onCameraCue === 'function') anim.onCameraCue(anim.targetId);
        }
      } else if (u < 0.80) {
        // Phase 3: Parabolic arc & smooth rotation to target breadboard DIP orientation
        const p = easeInOutCubic((u - 0.34) / 0.46);
        // Gently close lever back halfway after chip clears
        k150.leverPivot.rotation.z = openAngle * (1 - 0.35 * p);

        const startAir = new THREE.Vector3(anim.fromPos.x, anim.fromPos.y + liftH, anim.fromPos.z);
        const endAir = new THREE.Vector3(anim.toPos.x, anim.toPos.y + liftH, anim.toPos.z);
        chip.group.position.lerpVectors(startAir, endAir, p);
        const extraArc = Math.sin(p * Math.PI) * (arcPeakY - (anim.fromPos.y + liftH));
        chip.group.position.y += extraArc;
        chip.group.quaternion.slerpQuaternions(anim.fromQuat, anim.toQuat, p);
      } else {
        // Phase 4: Vertical descent straight into breadboard holes + landing halo pulse
        const p = easeInOutCubic((u - 0.80) / 0.20);
        k150.leverPivot.rotation.z = openAngle * 0.65 * (1 - p);
        chip.group.position.set(anim.toPos.x, anim.toPos.y + liftH * (1 - p), anim.toPos.z);
        chip.group.quaternion.copy(anim.toQuat);
        if (p > 0.7) {
          const hp = (p - 0.7) / 0.3;
          chip.setHalo((1 - hp) * 0.9, 0.8 + hp * 1.4);
        }
      }

      if (u >= 1) {
        const landedId = anim.targetId;
        chip.group.position.copy(anim.toPos);
        chip.group.quaternion.copy(anim.toQuat);
        chip.setHalo(0, 1);
        k150.leverPivot.rotation.z = 0;
        currentLocation = landedId;
        anim = null;
        const boardLabel = landedId === 'PIC1' ? 'Board 1 (BB1 · Auth)' : 'Board 2 (BB2 · Gates & Lot)';
        emitStatus(`Seated PIC16F877A (${selectedHex}.hex) into ${boardLabel} ✓`, 'seated');
      }
    }

    return {
      root,
      k150,
      laptop,
      usbCable,
      chip,
      anchors: {
        K150: k150.anchor,
        LAPTOP: laptop.anchor
      },
      CAM_PRESET: {
        pos: [-222, 224, 425],
        target: [-356, 62, 34]
      },
      BOARD_LANDING_CAMS: {
        PIC1: { pos: [-222, 162, 232], target: [-144, 16, 78] },
        PIC2: { pos: [215, 162, 232],  target: [142, 16, 74] }
      },
      onStatus(fn) { statusCallback = fn; },
      selectHex,
      triggerVerifyPulse,
      startTransferTo,
      resetToZIF,
      getHiddenBoardPicId() { return hiddenBoardPicId; },
      getState() { return { currentLocation, selectedHex, animating: !!anim }; },
      update
    };
  }

  global.PROGRAMMING_3D = {
    buildProgrammingStation
  };
})(window);
