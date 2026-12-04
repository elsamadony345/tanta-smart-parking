(() => {
  const S = ParkingScene, H = ParkingHardware, { T, v, smooth, lerp, mat, box, cylinder, addMesh } = S;
  const bayRows = [-24.75, -70.25, -115.75, -161.25];
  const initialBays = [1, 4, 6];
  const fullBays = [1, 2, 3, 4, 5, 6, 7, 8];
  const allModules = ["RC522", "R307", "LCD1602", "DFPLAYER", "AT24C256", "HCSR04_ENTRY",
    "HCSR04_EXIT", "SERVO_ENTRY", "SERVO_EXIT", "FC51_ARRAY", "BSS138", "AMS1117",
    "DIVIDERS", "B1_UI", "B2_LOG_BTN", "PSU_5V", "PSU_SERVO"];

  function stlGeometry(data) {
    const array = Uint8Array.from(atob(data), byte => byte.charCodeAt(0));
    const file = new DataView(array.buffer);
    const vertices = new Float32Array(file.getUint32(80, true) * 9);
    for (let i = 0; i < vertices.length / 9; i++) {
      for (let j = 0; j < 3; j++) {
        const offset = 96 + i * 50 + j * 12;
        const k = i * 9 + j * 3;
        vertices[k] = file.getFloat32(offset, true) - 192;
        vertices[k + 1] = file.getFloat32(offset + 8, true);
        vertices[k + 2] = -file.getFloat32(offset + 4, true);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  const partStyle = {
    Hall_Left: [0x435468, [-28, 0, -17]], Hall_Right: [0x495b70, [31, 0, -16]],
    Gate_Tile: [0x394a5c, [0, 0, 21]], Gate_Unit_Entry: [0x79acc1, [-14, 24, 20]],
    Gate_Unit_Exit: [0x677ca7, [16, 25, 30]], RFID_Kiosk: [0xc6a05f, [-9, 42, 9]],
    Fingerprint_Tower: [0x6ba6a1, [9, 27, 24]], Barrier_Arm_Entry: [0xeb8549, [-14, 27, 20]],
    Barrier_Arm_Exit: [0xeb8549, [16, 29, 30]]
  };

  function makeAssembly(parent) {
    const parts = {};
    for (const { name, stl } of ParkingAssembly) {
      const [color, offset] = partStyle[name];
      const part = new T.Group();
      const geometry = stlGeometry(stl);
      const material = mat(color, .72, .075);
      const mesh = addMesh(part, geometry, material);
      const border = new T.LineSegments(new T.EdgesGeometry(geometry, 38),
        new T.LineBasicMaterial({ color: 0xabbacc, transparent: true, opacity: .13 }));
      mesh.add(border);
      let hinge;
      if (name.startsWith("Barrier_Arm")) {
        const entry = name.endsWith("Entry");
        const pivot = v(entry ? -74 : 74, 22, entry ? 3 : 172.5);
        hinge = new T.Group();
        hinge.position.copy(pivot);
        mesh.position.copy(pivot).negate();
        part.add(hinge);
        hinge.add(mesh);
        for (const distance of [20, 28, 36, 44, 52]) {
          const stripe = box(hinge, 2, 6.4, .27, distance * (entry ? 1 : -1), 0, entry ? 1.54 : -1.54, mat(0xf6e4c7));
          stripe.castShadow = false;
        }
      }
      parent.add(part);
      parts[name] = { part, material, mesh, hinge, offset: v(...offset) };
    }
    return parts;
  }

  // Sections along the car's length. The body and windscreen surfaces share their edge vertices.
  function skin(group, sections, material, bands = [0, 1, 2, 3, 4, 5, 6, 7], caps = true) {
    const rows = sections.map(([z, w, low, high, crown]) => [
      [-w * .87, low], [-w, low + (high - low) * .35], [-w * .94, high],
      [-w * .61, crown], [w * .61, crown], [w * .94, high],
      [w, low + (high - low) * .35], [w * .87, low]
    ].map(([x, y]) => v(x, y, z)));
    const positions = [];
    const triangle = (a, b, c) => positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < rows.length - 1; i++) {
      for (const j of bands) {
        const next = (j + 1) % 8, a = rows[i][j], b = rows[i][next], c = rows[i + 1][j], d = rows[i + 1][next];
        triangle(a, c, b); triangle(b, c, d);
      }
    }
    if (caps) rows.filter((_, i) => i === 0 || i === rows.length - 1).forEach((row, i) => {
      for (let j = 1; j < 7; j++) {
        if (i === 0) triangle(row[0], row[j], row[j + 1]);
        else triangle(row[0], row[j + 1], row[j]);
      }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    addMesh(group, geometry, material);
  }

  function buildCar(bodyColor, hero) {
    const group = new T.Group();
    const coat = new T.MeshPhysicalMaterial({
      color: bodyColor, metalness: .48, roughness: .33, clearcoat: .85, clearcoatRoughness: .2, side: T.DoubleSide
    });
    const dark = mat(0x121923, .68, .10);
    const glass = new T.MeshPhysicalMaterial({
      color: 0x172b43, metalness: .7, roughness: .16, clearcoat: 1, side: T.DoubleSide
    });
    const chrome = mat(0xa8adb5, .31, .82);
    const tire = mat(0x15191f, .87, .04);
    const lights = [mat(0xf2f0d9, .24, .42), mat(0xa9141f, .31, .37)];
    lights[0].emissive.setHex(0xe3e4c3); lights[0].emissiveIntensity = .36;
    lights[1].emissive.setHex(0xfe2733); lights[1].emissiveIntensity = .34;

    skin(group, [[-34, 12.2, 7, 13, 14.2], [-31, 15.3, 6, 14.4, 15.5], [-23, 16, 8, 14.5, 15.5],
      [-15, 15.6, 7, 13.2, 14.9], [3, 14.9, 5.6, 12.1, 14.1], [16, 16.1, 6.4, 12.2, 13.7],
      [26, 15.8, 7.5, 11.2, 12.5], [32, 13.7, 6.1, 9.9, 10.8], [34, 11.3, 6.4, 9, 9.5]], coat);
    const roofRear = [-11, 10.5, 19.2, 22.2, 23.6], roofFront = [2, 9.65, 19.1, 21.5, 22.7];
    skin(group, [[-24, 12.2, 14.3, 15.1, 15.65], roofRear], glass, [1, 2, 3, 4, 5], false);
    skin(group, [roofRear, roofFront], coat, [2, 3, 4], false);
    skin(group, [roofRear, roofFront], glass, [0, 1, 5, 6], false);
    skin(group, [roofFront, [14, 11.65, 12.85, 13.4, 14.1]], glass, [1, 2, 3, 4, 5], false);
    for (const side of [-1, 1]) {
      box(group, 2.1, 1.45, 2.8, side * 14.2, 15, 5.7, coat);
      box(group, .3, .55, 3.25, side * 15.12, 12.4, -7, chrome);
      box(group, 5.8, 1.37, .76, side * 8, 8.85, 33.2, lights[0]).rotation.y = side * .20;
      box(group, 6.65, 1.25, .85, side * 8.3, 12.2, -33.8, lights[1]);
    }
    box(group, 12.2, 2.1, 1, 0, 7.35, 34.1, dark);
    box(group, 11.8, 1.15, 1, 0, 6.9, -34, dark);
    const wheelGeometry = new T.CylinderGeometry(6.55, 6.55, 4.9, hero ? 30 : 16);
    const hubGeometry = new T.CylinderGeometry(4.05, 4.05, .5, hero ? 24 : 12);
    const wheels = [];
    for (const x of [-14.75, 14.75]) for (const z of [-21.7, 21.7]) {
      const wheel = new T.Group();
      wheel.position.set(x, 6.5, z);
      group.add(wheel);
      wheels.push(wheel);
      addMesh(wheel, wheelGeometry, tire).rotation.z = Math.PI / 2;
      const outer = Math.sign(x) * 2.55;
      addMesh(wheel, hubGeometry, dark, outer, 0, 0).rotation.z = Math.PI / 2;
      if (hero) {
        const rim = addMesh(wheel, new T.TorusGeometry(3.8, .29, 8, 28), chrome, outer * 1.07, 0, 0);
        rim.rotation.y = Math.PI / 2;
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * 2 * i / 5;
          box(wheel, .44, 2.7, .48, outer * 1.08, Math.cos(a) * 1.95, Math.sin(a) * 1.95, chrome).rotation.x = a;
        }
      }
      cylinder(wheel, 1, 1, .65, outer * 1.15, 0, 0, chrome, 12).rotation.z = Math.PI / 2;
    }
    if (hero) {
      const stripe = new T.MeshBasicMaterial({ color: 0xffe1a7, side: T.DoubleSide });
      for (const dx of [-2.1, 2.1]) {
        const hood = addMesh(group, new T.PlaneGeometry(1.22, 17), stripe, dx, 12.46, 23.5);
        hood.rotation.x = -Math.PI / 2 + .14;
        const roof = addMesh(group, new T.PlaneGeometry(1.25, 11), stripe, dx, 23.29, -5);
        roof.rotation.x = -Math.PI / 2 + .07;
      }
    }
    if (!hero) S.batchStatic(group);
    return { group, wheels };
  }

  function boardLayout() {
    return {
      boards: [[-142, 92, -Math.PI / 2], [142, 92, -Math.PI / 2]], minimum: true, modules: allModules,
      positions: {
        RC522: [0, 56, 66.3], R307: [0, 29.8, 106.5], LCD1602: [112, 55, -4],
        HCSR04_ENTRY: [-44, 79, 43.5, 0], HCSR04_EXIT: [44, 79, 132, Math.PI],
        SERVO_ENTRY: [-74, 27.5, 26.5, 0], SERVO_EXIT: [74, 27.5, 149, Math.PI],
        FC51_ARRAY: [...bayRows.map(z => [-174, 4.5, z, "L"]), ...bayRows.map(z => [174, 4.5, z, "R"])],
        SPEAKER: [193, 111], PSU_5V: [-196, 138, Math.PI / 2], PSU_SERVO: [196, 57, -Math.PI / 2]
      }
    };
  }

  function routeGuide(parent, color, x, z, rotation, size = 10) {
    const { map } = S.texture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [i, point] of [[64, 14], [103, 62], [81, 62], [81, 110], [47, 110], [47, 62], [25, 62]].entries()) {
        if (i === 0) ctx.moveTo(...point);
        else ctx.lineTo(...point);
      }
      ctx.fill();
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    mesh.rotation.set(-Math.PI / 2, 0, rotation);
    mesh.position.set(x, 3.1, z);
    parent.add(mesh);
  }

  function padOverlay(scene, x, z) {
    const material = new T.MeshBasicMaterial({ color: 0x67d7b8, transparent: true, opacity: .17, depthWrite: false, side: T.DoubleSide });
    const g = new T.Group();
    const plane = new T.Mesh(new T.PlaneGeometry(82, 39.8), material);
    plane.position.y = .015;
    plane.rotation.x = -Math.PI / 2;
    g.add(plane);
    const outline = new T.LineLoop(new T.BufferGeometry().setFromPoints([
      v(-41, .04, -20), v(41, .04, -20), v(41, .04, 20), v(-41, .04, 20)
    ]), new T.LineBasicMaterial({ color: 0x8be3cb, opacity: .68, transparent: true }));
    g.add(outline);
    g.position.set(x, 3.08, z);
    scene.add(g);
    return { group: g, material, outline };
  }

  function spotlight(group, position, color, radius = 10) {
    const beacon = addMesh(group, new T.TorusGeometry(radius, .68, 8, 30), new T.MeshBasicMaterial({ color, transparent: true, opacity: .85 }));
    beacon.castShadow = false;
    beacon.rotation.x = Math.PI / 2;
    beacon.position.copy(position);
    return beacon;
  }

  const shots = {
    hall: [[0, 4, -31], [12, 288, 201], 294],
    entry: [[-20, 25, 61], [-108, 155, 201], 185],
    kiosk: [[-9, 35, 65], [-167, 142, 139], 153],
    link: [[0, 10, 92], [2, 255, 191], 245],
    welcome: [[38, 25, 53], [-107, 169, 208], 245],
    inside: [[-30, 18, 9], [-145, 151, 175], 201],
    bay: [[-69, 9, -60], [-58, 225, 166], 223],
    exit: [[20, 15, 44], [120, 232, 192], 289],
    depart: [[39, 22, 127], [110, 157, 184], 202],
    full: [[-2, 8, -27], [14, 285, 188], 294]
  };

  const story = {
    idle: { length: 2, modules: [] },
    arrive: { length: 5.2, modules: ["HCSR04_ENTRY"] },
    authenticate: { length: 3.6, modules: ["RC522"] },
    transmit: { length: 2, modules: [] },
    welcome: { length: 4.35, modules: ["SERVO_ENTRY", "DFPLAYER", "SPEAKER"] },
    pass: { length: 4.55, modules: ["HCSR04_ENTRY", "SERVO_ENTRY"] },
    park: { length: 4.8, modules: [] },
    "exit-scan": { length: 6, modules: ["R307", "HCSR04_EXIT"] },
    goodbye: { length: 5.2, modules: ["SERVO_EXIT", "DFPLAYER", "SPEAKER"] },
    denied: { length: 4.1, modules: ["R307"] },
    "lot-full": { length: 6.65, modules: ["HCSR04_ENTRY", "DFPLAYER", "SPEAKER"] }
  };

  const forward = Math.PI;
  const paths = {
    arrive: [[0, -44, 155, forward], [2.1, -44, 52, forward]],
    authenticate: [[0, -44, 52, forward]],
    transmit: [[0, -44, 52, forward]],
    welcome: [[0, -44, 52, forward]],
    pass: [[0, -44, 52, forward], [1.3, -44, -18, forward], [2.8, -43, -63, forward]],
    park: [[0, -43, -63, forward], [.76, -33, -98, forward], [1.44, -46, -117, 3.85], [2.7, -98, -74, 4.77], [3.25, -111, -70.25, Math.PI * 1.5]],
    "exit-scan": [[0, -111, -70.25, Math.PI * 1.5], [1.25, -50, -70.25, Math.PI * 1.5],
      [2.1, -3, -75, Math.PI * 1.75], [2.9, 36, -45, 6.55], [3.25, 44, -8, Math.PI * 2],
      [4.65, 44, 132, Math.PI * 2]],
    goodbye: [[0, 44, 132, 0], [.72, 44, 132, 0], [2.1, 44, 193, 0], [3.62, 44, 263, 0]],
    denied: [[0, -44, 52, forward]],
    "lot-full": [[0, -44, 154, forward], [2.5, -44, 52, forward]]
  };

  function carState(id, time) {
    const path = paths[id];
    if (!path) return null;
    const next = path.findIndex(([at]) => at > time);
    if (next < 1) return path.at(next === 0 ? 0 : -1).slice(1);
    const [t0, ...a] = path[next - 1], [t1, ...b] = path[next];
    const u = smooth((time - t0) / (t1 - t0));
    return a.map((value, i) => lerp(value, b[i], u));
  }

  class Garage {
    constructor(env) {
      this.world = S.world(490, env);
      this.scene = this.world.scene;
      this.parts = makeAssembly(this.scene);
      const base = box(this.scene, 446, 5, 422, 0, -3.35, 5, mat(0x24374b, .88, .085));
      base.castShadow = false;
      this.decals = new T.Group();
      this.scene.add(this.decals);
      this.layout = boardLayout();
      this.electronics = H.electronics(this.scene, this.layout);
      this.lcdCamera = new T.OrthographicCamera(-41, 41, 13, -13, .1, 140);
      this.lcdCamera.position.set(112, 55, 93);
      this.lcdCamera.lookAt(112, 54, 4);
      this.paintBays();
      for (const [x, seal, z] of [[-44, "ENTRY", 155], [44, "EXIT", 22]]) {
        S.floorText(this.decals, seal, 40, x, z, "#b9c9da");
        routeGuide(this.decals, x < 0 ? "#7ce6c4" : "#ffc07a", x, z - 16, x < 0 ? 0 : Math.PI, 11);
      }
      routeGuide(this.decals, "#9eafc1", -43, -102, 0, 13);
      routeGuide(this.decals, "#9eafc1", 43, -101, Math.PI, 13);
      S.floorText(this.decals, "SMART PARKING", 129, 0, -176, "#d6e0e8");

      const car = buildCar(0xff822d, true);
      this.hero = car.group;
      this.wheels = car.wheels;
      this.scene.add(this.hero);
      this.beacons = {};
      for (const [module, color, radius] of [
        ["RC522", 0xffbb6d, 12], ["R307", 0x9be8da, 10], ["LCD1602", 0xbbe4a6, 14],
        ["DFPLAYER", 0xffb26d, 12], ["SPEAKER", 0xffb26d, 15],
        ["HCSR04_ENTRY", 0x9bd6ff, 11], ["HCSR04_EXIT", 0x9bd6ff, 11],
        ["SERVO_ENTRY", 0xc08bff, 8], ["SERVO_EXIT", 0xc08bff, 8]
      ]) this.beacons[module] = spotlight(this.scene, this.electronics.anchors[module], color, radius);
      const beamMat = new T.MeshBasicMaterial({ color: 0x67bff7, transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide });
      this.sonar = [-44, 44].map((x, i) => {
        const beam = addMesh(this.scene, new T.CylinderGeometry(4.4, 15, 72, 22, 1, true), beamMat, x, 39, i ? 132 : 43.5);
        beam.castShadow = false;
        beam.receiveShadow = false;
        return beam;
      });
      const cardMat = mat(0xd9e3ed, .43, .22);
      this.card = box(this.scene, .85, 10, 16, -19, 55, 66, cardMat);
      box(this.card, .15, 1.85, 7, -.5, 2.5, 2.4, mat(0x324c65));
      this.clock = 0;
    }

    paintBays() {
      this.bays = fullBays.map((number, i) => {
        const left = i < 4, x = left ? -107 : 107, z = bayRows[i % 4];
        const pad = padOverlay(this.decals, x, z);
        S.floorText(this.decals, String(number).padStart(2, "0"), 24, left ? -70 : 70, z - 10, "#d5e3ee", 3.2);
        const car = buildCar([0x668aaa, 0xd7cab8, 0x339688, 0xabb7c9, 0x9c5144, 0x6a74ad, 0xc0b26a, 0x59725a][i], false).group;
        car.position.set(x + (left ? -3 : 3), 3, z);
        car.rotation.y = left ? Math.PI * 1.5 : Math.PI / 2;
        this.scene.add(car);
        return { ...pad, car };
      });
    }

    enter(slide) {
      this.slide = slide;
      this.mode = slide.kind;
      this.step = story[slide.id];
      this.lightNames = this.step?.modules || [];
      if (this.mode === "cover") return S.cameraPose([0, 18, 0], [-133, 282, 291],
        slide.id === "closing" ? 448 : 423, slide.id === "closing" ? .43 : .37);
      if (this.mode === "system") return S.cameraPose([0, 27, 1], [52, 302, 237], 405);
      return S.cameraPose(...shots[slide.focus]);
    }

    tick(time) {
      const { slide, mode, step } = this;
      const lapsed = this.time = Number.isFinite(time) ? time : 60;
      const exploded = mode === "system" ? smooth(lapsed / 1.45) : 0;
      const journey = mode === "journey";
      const labels = [];
      const status = journey ? this.state(lapsed) : undefined;
      for (const [name, { part, offset, hinge, material }] of Object.entries(this.parts)) {
        part.position.copy(offset).multiplyScalar(exploded);
        if (hinge) hinge.rotation.z = status ? (name.endsWith("Entry") ? status.entry : -status.exit) * 1.28 : 0;
        const cutaway = slide.id === "transmit" && name === "Gate_Tile" ||
          slide.id === "authenticate" && name === "RFID_Kiosk" ||
          slide.id === "exit-scan" && name === "Fingerprint_Tower" ||
          this.lightNames.includes("SERVO_ENTRY") && name === "Gate_Unit_Entry" ||
          this.lightNames.includes("SERVO_EXIT") && name === "Gate_Unit_Exit";
        material.transparent = cutaway;
        material.opacity = cutaway ? .32 : 1;
        material.depthWrite = !cutaway;
      }
      this.decals.visible = mode !== "system";
      const occupied = slide.id === "lot-full" ? fullBays.slice(0, status.occupied) : initialBays;
      const parked = slide.id === "park" && status.occupied === 4;
      this.bays.forEach(({ group, car, material, outline }, i) => {
        const parkedBayCar = i === 1 && (slide.id === "park" && parked || slide.id === "exit-scan" && status.occupied === 4);
        const taken = occupied.includes(i + 1) || i === 1 && (parked || slide.id === "exit-scan" && status.occupied === 4);
        const color = taken ? 0xff977d : 0x7be3ba;
        group.visible = journey || mode === "cover";
        material.color.setHex(color);
        material.opacity = (slide.id === "park" || slide.id === "exit-scan") && i === 1 ? .42 : .22;
        outline.material.color.setHex(color);
        car.visible = taken && mode !== "system" && !parkedBayCar;
      });
      const movement = carState(slide.id, lapsed);
      this.hero.visible = Boolean(movement) || mode === "cover";
      if (this.hero.visible) {
        const [x, z, yaw] = movement || [-43, 104, forward + .14];
        this.hero.position.set(x, 3, z);
        this.hero.rotation.y = yaw;
        const prior = carState(slide.id, Math.max(0, lapsed - .06));
        const driving = prior && (Math.abs(x - prior[0]) + Math.abs(z - prior[1]) > .1);
        this.wheels.forEach(wheel => { wheel.rotation.x = driving ? lapsed * 11 : 0; });
      }
      this.card.visible = slide.id === "authenticate";
      if (this.card.visible) this.card.position.x = -29 + 13 * smooth(lapsed / 1.8);
      this.sonar[0].visible = ["arrive", "pass", "welcome"].includes(slide.id);
      this.sonar[1].visible = slide.id === "exit-scan" && lapsed > 3.2 || slide.id === "goodbye";
      const animate = mode === "system" && lapsed < 1.6 || journey && lapsed < step.length;
      for (const [name, beacon] of Object.entries(this.beacons)) {
        beacon.visible = this.lightNames.includes(name);
        if (!beacon.visible) continue;
        const expand = animate ? 1 + .17 * Math.sin(lapsed * 6) : 1;
        beacon.scale.setScalar(expand);
        if (name !== "SPEAKER" && name !== "DFPLAYER") {
          const tag = name.replace("HCSR04", "HC-SR04").replace("LCD1602", "LCD")
            .replace("SERVO", "SG90").replaceAll("_", " / ");
          labels.push([beacon.position, tag, "#9bd6ff", 0, -12]);
        }
      }
      if (mode === "system") labels.push([v(-158, 17, 119), "PIC1 / AUTH", "#9bd6ff", 0, 8],
        [v(157, 18, 117), "PIC2 / LOT + GATES", "#c7a6ff", 0, 8],
        [v(-56, 34, -65), "8 FC-51 bays", "#a4e5cf", 0, -6],
        [v(-35, 110, 37), "Entry portal", "#9bd6ff", 0, -10],
        [v(58, 115, 159), "Exit portal", "#c7a6ff", 0, -10]);
      if (slide.id === "authenticate") labels.push([v(-28, 61, 66), "CARD → UID", "#ffbd81", -26, 10]);
      if (slide.id === "park") labels.push([v(-137, 14, -70), parked ? "BAY 2 · OCCUPIED" : "BAY 2 · FREE", parked ? "#ffc4ad" : "#a4e5cf", -20, -10]);
      if (slide.id === "transmit") labels.push([v(0, 13, 87), "AA  41  01  15", "#f1f5fa", 0, -6]);
      this.electronics.setLcd(status?.lcd || ParkingDeck.idleRows(5), status?.highlight);
      const shadowTime = Math.floor(lapsed * 24);
      const dynamicShadow = (animate || this.clock < shadowTime && this.wasAnimating) && this.clock !== shadowTime;
      this.clock = shadowTime;
      this.wasAnimating = animate;
      return { labels, animate, dynamicShadow, status, inset: journey ? this.lcdCamera : null };
    }

    state(time) {
      return ParkingDeck.journeyState(this.slide, time);
    }
  }

  window.ParkingGarage = Garage;
})();
