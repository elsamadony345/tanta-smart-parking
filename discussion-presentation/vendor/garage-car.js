/* Vehicle surfaces and keyframes from presentation/deck/garage.js */
(() => {
  const S = ParkingScene, {T,v,smooth,lerp,mat,box,cylinder,addMesh} = S;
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

  window.GarageCar = {buildCar,carState};
})();
