/**
 * Realistic 830-Point Full-Size Breadboard Builder (2.54 mm pitch)
 * 63 columns × 10 terminal rows (a-e, f-j) + 4 power rails × 50 holes = 830 holes.
 * Supports arbitrary tabletop position (x, z) and Y rotation (rotY).
 */
(function (global) {
  'use strict';

  const PITCH = 2.54; // mm
  const BB_LEN = 165.1;
  const BB_WID = 55.0;
  const BB_HEIGHT = 9.5;

  // Row Z coordinates (mm) in breadboard local space (+Z = bottom, -Z = top)
  // row 'h' (-8.89) to row 'd' (+6.35) = 15.24 mm = 6 × 2.54 mm = 0.600" (exact 40-pin DIP!)
  // row 'h' (-8.89) to row 'c' (+8.89) = 17.78 mm = 7 × 2.54 mm = 0.700" (exact DFPlayer Mini!)
  const ROW_Z = {
    'top-': -22.86,
    'top+': -20.32,
    j: -13.97,
    i: -11.43,
    h: -8.89,
    g: -6.35,
    f: -3.81,
    e:  3.81,
    d:  6.35,
    c:  8.89,
    b: 11.43,
    a: 13.97,
    'bot+': 20.32,
    'bot-': 22.86
  };

  function colToX(col) {
    return (col - 32) * PITCH;
  }

  // Standard 50-hole power rail column positions (10 groups of 5 holes separated by 1-pitch gaps)
  const RAIL_COLS = [];
  for (let g = 0; g < 10; g++) {
    const base = 3 + g * 6;
    for (let k = 0; k < 5; k++) {
      RAIL_COLS.push(base + k);
    }
  }

  function nearestRailCol(col) {
    let best = RAIL_COLS[0];
    let bestDist = Infinity;
    for (let i = 0; i < RAIL_COLS.length; i++) {
      const d = Math.abs(RAIL_COLS[i] - col);
      if (d < bestDist) {
        bestDist = d;
        best = RAIL_COLS[i];
      }
    }
    return best;
  }

  function makeBreadboardTopTexture(opts) {
    const W = 2048;
    const H = Math.round(W * (BB_WID / BB_LEN));
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const toPxX = (mmX) => ((mmX + BB_LEN / 2) / BB_LEN) * W;
    const toPxY = (mmZ) => ((mmZ + BB_WID / 2) / BB_WID) * H;

    // Warm ivory ABS plastic
    ctx.fillStyle = '#f2ede1';
    ctx.fillRect(0, 0, W, H);

    // Molded rail grooves
    ctx.strokeStyle = 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 2;
    [-17.2, 17.2].forEach((z) => {
      ctx.beginPath();
      ctx.moveTo(0, toPxY(z));
      ctx.lineTo(W, toPxY(z));
      ctx.stroke();
    });

    // Center trench shading
    const trenchTop = toPxY(-2.0);
    const trenchBot = toPxY(2.0);
    const grad = ctx.createLinearGradient(0, trenchTop, 0, trenchBot);
    grad.addColorStop(0, '#cfc8b8');
    grad.addColorStop(0.25, '#ded8c8');
    grad.addColorStop(0.75, '#ded8c8');
    grad.addColorStop(1, '#c7c0b0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, trenchTop, W, trenchBot - trenchTop);

    const xStart = toPxX(colToX(2));
    const xEnd = toPxX(colToX(62));

    const drawStripe = (mmZ, color, dashed) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = opts.recessedChannel ? 12 : 5;
      if (dashed) ctx.setLineDash([14, 7]);
      ctx.beginPath();
      ctx.moveTo(xStart, toPxY(mmZ));
      ctx.lineTo(xEnd, toPxY(mmZ));
      ctx.stroke();
      ctx.restore();
    };

    // Top rails
    drawStripe(-25.1, '#2563eb', false);
    drawStripe(-18.1, '#dc2626', false);

    // Bottom rails (orange for 3.3V on BB1; purple/red dashed for Separate Servo 5V on BB2)
    const botPlusColor = opts.botRailColor || '#dc2626';
    drawStripe(18.1, botPlusColor, !!opts.botRailDashed);
    drawStripe(25.1, '#2563eb', false);

    // + and - markings
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [colToX(1.1), colToX(62.9)].forEach((xm) => {
      ctx.fillStyle = '#2563eb';
      ctx.fillText('−', toPxX(xm), toPxY(-22.86));
      ctx.fillText('−', toPxX(xm), toPxY(22.86));
      ctx.fillStyle = '#dc2626';
      ctx.fillText('+', toPxX(xm), toPxY(-20.32));
      ctx.fillStyle = botPlusColor;
      ctx.fillText('+', toPxX(xm), toPxY(20.32));
    });

    // Rail voltage labels
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b91c1c';
    ctx.fillText(opts.topRailLabel || '+5V LOGIC / GND', toPxX(-76), toPxY(-16.1));
    ctx.fillStyle = botPlusColor;
    ctx.fillText(opts.botRailLabel || '+5V / GND', toPxX(-76), toPxY(16.1));

    // Board title in center trench
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(55, 65, 81, 0.75)';
    ctx.fillText(opts.title || '', toPxX(76), toPxY(0));

    // Row letters
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = '#4b5563';
    ctx.textAlign = 'center';
    ['j', 'i', 'h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'].forEach((r) => {
      ctx.fillText(r, toPxX(-80.2), toPxY(ROW_Z[r]));
      ctx.fillText(r, toPxX(80.2), toPxY(ROW_Z[r]));
    });

    // Column numbers
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#6b7280';
    for (let c = 1; c <= 63; c++) {
      if (c === 1 || c % 5 === 0) {
        const px = toPxX(colToX(c));
        ctx.fillText(String(c), px, toPxY(-16.0));
        ctx.fillText(String(c), px, toPxY(16.0));
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  function makeBoardPlaque(title, sub, accent) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 14, canvas.height);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 32px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 28, 34);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(sub, 28, 70);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 9.8),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  function createBreadboard(opts) {
    const group = new THREE.Group();
    group.name = `Breadboard_${opts.id}`;
    const originX = opts.x || 0;
    const originZ = opts.z || 0;
    const rotY = opts.rotY || 0;

    group.position.set(originX, 0, originZ);
    group.rotation.y = rotY;

    const topTex = makeBreadboardTopTexture(opts);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.65, metalness: 0.05 });
    const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.55, metalness: 0.04 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: 0xd4cebf, roughness: 0.8 });

    const channelDepth = opts.recessedChannel ? 1.3 : 0;
    const baseHeight = BB_HEIGHT - channelDepth;
    const body = new THREE.Mesh(new THREE.BoxGeometry(BB_LEN, baseHeight, BB_WID),
      [sideMat, sideMat, channelDepth ? sideMat : topMat, bottomMat, sideMat, sideMat]);
    body.position.y = baseHeight / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(BB_LEN - 1.5, 0.8, BB_WID - 1.5),
      new THREE.MeshStandardMaterial({ color: 0xb5b0a2, roughness: 0.9 })
    );
    plate.position.y = 0.4;
    group.add(plate);

    const groove = new THREE.Mesh(
      new THREE.BoxGeometry(BB_LEN - 2, 0.6, 3.6),
      new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.75 })
    );
    groove.position.set(0, baseHeight - 0.15, 0);
    group.add(groove);

    if (channelDepth) {
      const width = (BB_WID - 4.2) / 2;
      for (const side of [-1, 1]) {
        const z = side * (BB_WID - width) / 2;
        const geometry = new THREE.BoxGeometry(BB_LEN, channelDepth, width);
        const { position, uv } = geometry.attributes;
        for (let i = 8; i < 12; i++) uv.setY(i, .5 - (position.getZ(i) + z) / BB_WID);
        const panel = new THREE.Mesh(geometry, [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat]);
        panel.position.set(0, BB_HEIGHT - channelDepth / 2, z);
        panel.castShadow = panel.receiveShadow = true;
        group.add(panel);
      }
    }

    // 830 Instanced recessed holes
    const holeGeo = new THREE.BoxGeometry(1.18, 0.5, 1.18);
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.4, metalness: 0.45 });
    const totalHoles = 63 * 10 + RAIL_COLS.length * 4;
    const inst = new THREE.InstancedMesh(holeGeo, holeMat, totalHoles);
    inst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let idx = 0;

    const termRows = ['j', 'i', 'h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];
    for (let r = 0; r < termRows.length; r++) {
      const z = ROW_Z[termRows[r]];
      for (let c = 1; c <= 63; c++) {
        dummy.position.set(colToX(c), BB_HEIGHT - 0.15, z);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    const railKeys = ['top-', 'top+', 'bot+', 'bot-'];
    for (let rk = 0; rk < railKeys.length; rk++) {
      const z = ROW_Z[railKeys[rk]];
      for (let i = 0; i < RAIL_COLS.length; i++) {
        dummy.position.set(colToX(RAIL_COLS[i]), BB_HEIGHT - 0.15, z);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);

    // Tabletop plaque placed cleanly at front edge in world coords (caller or inside unrotated helper)
    const plaque = makeBoardPlaque(opts.plaqueTitle || opts.title, opts.plaqueSub || '', opts.accent || '#38bdf8');
    // Place at front (+Z) of breadboard in world space by offsetting along local X (when rotY=-PI/2, +X is +Z world!)
    if (Math.abs(rotY + Math.PI / 2) < 0.01) {
      plaque.rotation.z = Math.PI / 2;
      plaque.position.set(BB_LEN / 2 + 8.5, 0.5, 0);
    } else {
      plaque.position.set(0, 0.5, BB_WID / 2 + 7.5);
    }
    group.add(plaque);

    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    function localToWorldVec(lx, ly, lz) {
      return new THREE.Vector3(
        originX + lx * cosR + lz * sinR,
        ly,
        originZ - lx * sinR + lz * cosR
      );
    }

    return {
      id: opts.id,
      group,
      originX,
      originZ,
      rotY,
      topY: BB_HEIGHT,
      localToWorldVec,
      getHoleLocal(row, col) {
        const z = ROW_Z[row];
        if (z === undefined) throw new Error(`Unknown breadboard row: ${row}`);
        return new THREE.Vector3(colToX(col), BB_HEIGHT, z);
      },
      getRailLocal(side, col) {
        const z = ROW_Z[side];
        if (z === undefined) throw new Error(`Unknown breadboard rail: ${side}`);
        return new THREE.Vector3(colToX(nearestRailCol(col)), BB_HEIGHT, z);
      },
      getHoleWorld(row, col) {
        const v = this.getHoleLocal(row, col);
        return localToWorldVec(v.x, v.y, v.z);
      },
      getRailWorld(side, col) {
        const v = this.getRailLocal(side, col);
        return localToWorldVec(v.x, v.y, v.z);
      }
    };
  }

  global.BREADBOARD = {
    PITCH,
    BB_LEN,
    BB_WID,
    BB_HEIGHT,
    ROW_Z,
    colToX,
    nearestRailCol,
    createBreadboard
  };
})(window);
