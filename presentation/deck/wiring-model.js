(() => {
  const { T, v, world, theme, disposeTree } = ParkingScene;
  const { NETLIST, PIC_PINOUT, WIRE_COLORS } = PARKING_DATA;
  const { electronics, firstColumn, dividerColumns, pullUpColumns } = ParkingHardware;
  const B = BREADBOARD;
  const offboard = {
    RC522: [-21, 3, -58],
    R307: [-22, 24, 55],
    LCD1602: [-20, 20, 59],
    SPEAKER: [105, 20],
    HCSR04_ENTRY: [-37, 3, -56, Math.PI],
    HCSR04_EXIT: [17, 3, -56, Math.PI],
    SERVO_ENTRY: [-26, 17, 48, 0],
    SERVO_EXIT: [12, 17, 48, 0],
    PSU_5V: [-112, -22, 0],
    PSU_SERVO: [112, 38, Math.PI],
    FC51_ARRAY: [
      [14, 3, 54, "L"], [43, 3, 54, "L"],
      ...[61, 36, 11, -14, -39, -64].map(x => [x, 3, -54, "L"])
    ]
  };
  const rotations = {
    RC522: [0, -Math.PI / 2, Math.PI / 2, "YXZ"],
    R307: [1.1, 0, 0],
    LCD1602: [-.88, 0, 0],
    SERVO_ENTRY: [Math.PI / 2, 0, 0],
    SERVO_EXIT: [Math.PI / 2, 0, 0],
    ...Object.fromEntries(offboard.FC51_ARRAY.map((_, i) => [
      `FC51_${i + 1}`, [0, (i < 2 ? -1 : 1) * Math.PI / 2, 0]
    ]))
  };
  const slides = {
    rc522: [1, "RC522", "DIVIDERS", "SN74LS245N", "AMS1117"],
    r307: [1, "R307", "DIVIDERS", "SN74LS245N", "AMS1117"],
    lcd: [2, "LCD1602"],
    audio: [2, "DFPLAYER"],
    eeprom: [2, "AT24C256"],
    sonar: [2, "HCSR04_ENTRY", "HCSR04_EXIT"],
    slots: [2, "FC51_ARRAY"],
    servos: [2, "SERVO_ENTRY", "SERVO_EXIT"],
    shifter: [1, "SN74LS245N", "RC522", "R307", "AMS1117"],
    regulator: [1, "AMS1117", "RC522", "R307", "PSU_5V"],
    controls: [0, "B1_UI", "B2_LOG_BTN"],
    power: [0, "PSU_5V", "PSU_SERVO", "AMS1117", "SERVO_ENTRY", "SERVO_EXIT"],
    pic1: [1],
    pic2: [2],
    link: [0, "LINK"]
  };

  function layoutFor(id) {
    const [board, ...modules] = slides[id];
    const positions = { ...offboard };
    if (id === "power") {
      positions.PSU_5V = [-43, -86, 0];
      positions.PSU_SERVO = [82, 87, Math.PI];
      positions.SERVO_ENTRY = [-31, 17, 97, 0];
      positions.SERVO_EXIT = [7, 17, 97, 0];
    }
    return {
      boards: board ? [board === 1 ? [0, 0, 0] : [], board === 2 ? [0, 0, 0] : []] :
        [[-11, -43, 0], [11, 39, 0]],
      modules, positions, rotations, sonarFacesUp: true, recessedChannel: true,
      minimum: id === "pic1" || id === "pic2" || id === "power",
      dividerColumns: id === "rc522" ? dividerColumns.slice(0, 4) : dividerColumns.slice(4)
    };
  }

  const availableColumns = [...new Set(Array.from({ length: 63 }, (_, i) => B.nearestRailCol(i + 1)))];
  const groundBridge = /^PWR-BB[12]-GND-BRIDGE$/;

  function wirePaths(id, layout, traces, model) {
    const { boards, pins } = model;
    const tracedIds = new Set(traces.map(wire => wire.id));
    const relevantPower = wire => wire.category === "power" &&
      (layout.modules.includes(wire.module) ||
       layout.minimum && wire.section === "sec2" && (id === "power" || wire.board.endsWith(id.at(-1))) ||
       groundBridge.test(wire.id) && boards[wire.segments[0][0].bb]);
    const auxiliary = NETLIST.filter(wire => !tracedIds.has(wire.id) &&
      (relevantPower(wire) || id === "power" && wire.section === "sec3"));
    const usedRails = new Set();
    for (const bb of Object.keys(boards)) {
      if (layout.modules.includes("PSU_5V")) {
        for (const side of ["top+", "top-"]) usedRails.add(`${bb}${side}4`);
      }
    }
    if (layout.modules.includes("PSU_SERVO")) {
      for (const side of ["bot+", "bot-"]) usedRails.add(`BB2${side}56`);
    }
    if (layout.modules.includes("AT24C256")) {
      for (const col of [38, 39]) usedRails.add(`BB2top+${B.nearestRailCol(col)}`);
    }

    if (layout.modules.includes("SN74LS245N")) {
      for (const col of pullUpColumns) usedRails.add(`BB1top+${B.nearestRailCol(col)}`);
    }
    if (layout.modules.includes("DIVIDERS")) {
      for (const col of layout.dividerColumns) usedRails.add(`BB1bot-${B.nearestRailCol(col)}`);
    }

    function resolve(desc) {
      if (desc.type === "pin") return pins[desc.mod][desc.pin].clone();
      const board = boards[desc.bb];
      if (desc.type === "hole") return board.getHoleWorld(desc.row, desc.col);
      // If two nets share a bus hole, plug the second jumper into a free hole on that rail.
      const column = availableColumns.toSorted((a, b) => Math.abs(a - desc.col) - Math.abs(b - desc.col))
        .find(col => !usedRails.has(`${desc.bb}${desc.side}${col}`));
      usedRails.add(`${desc.bb}${desc.side}${column}`);
      return board.getRailWorld(desc.side, column);
    }

    function picTerminals(wire, ports) {
      const chips = wire.id === "LINK-TX-RX" ? [["PIC1", 30], ["PIC2", 26]] :
        wire.picBoard && wire.picPinNum ? [[wire.picBoard, wire.picPinNum]] : [];
      return chips.map(([chip, pin]) => {
        const bb = chip.replace("PIC", "BB");
        const info = PIC_PINOUT[pin - 1];
        const row = info.side === "bottom" ? "abcde" : "fghij";
        const col = firstColumn[bb] + info.offset;
        const socket = ports.flat().find(({ desc }) =>
          desc.type === "hole" && desc.bb === bb && desc.col === col && row.includes(desc.row));
        if (!socket) throw new Error(`${wire.id} does not land on the strip for ${chip} pin ${pin}`);
        return { chip, pin, point: socket.point, label: `${chip} · ${info.name} · pin ${pin}` };
      });
    }

    return [...traces, ...auxiliary].map(wire => {
      const crystal = wire.module === "XTAL";
      const bb = wire.picBoard?.replace("PIC", "BB");
      const col = crystal ? firstColumn[bb] + PIC_PINOUT[wire.picPinNum - 1].offset : 0;
      // OSC1/OSC2 are seated in the PIC's own terminal strips. Indicate the
      // connection along the strip instead of adding a fictitious crystal jumper.
      const segments = crystal ? [[{ type: "hole", bb, row: "b", col }, { type: "hole", bb, row: "c", col }]] : wire.segments;
      const ports = segments
        .filter(pair => pair.slice(0, 2).every(desc => desc.type === "pin" || boards[desc.bb]))
        .map(([a, b]) => [a, b].map(desc => {
          if (wire.module === "AT24C256" && desc.row === "h") desc = { ...desc, row: "j" };
          return { desc, point: resolve(desc) };
        }));
      if (wire.number && !ports.length) throw new Error(`No 3D endpoints for ${wire.id}`);
      const terminals = wire.number ? picTerminals(wire, ports) : [];
      const taggedPath = wire.id.includes("-BTN-") ? ports.at(-1) : ports[0];
      const commonGround = wire.id === "LINK-GND" ||
        ["power", "regulator", "pic1", "pic2", "servos"].includes(id) && groundBridge.test(wire.id);
      return { wire, ports, terminals, crystal, taggedPath, commonGround };
    }).filter(route => route.ports.length);
  }

  function roundedPath(points) {
    const path = new T.CurvePath();
    let start = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const corner = points[i];
      const last = points[i - 1], next = points[i + 1];
      const inset = Math.min(5, corner.distanceTo(last) * .38, corner.distanceTo(next) * .38);
      const a = corner.clone().lerp(last, inset / corner.distanceTo(last));
      const b = corner.clone().lerp(next, inset / corner.distanceTo(next));
      path.add(new T.LineCurve3(start, a));
      path.add(new T.QuadraticBezierCurve3(a, corner, b));
      start = b;
    }
    path.add(new T.LineCurve3(start, points.at(-1)));
    return path;
  }

  function jumper(a, b, height, positions, clearance, radius) {
    const exit = ({ desc, point }) => {
      if (desc.type !== "pin") return point.clone();
      const [x, , z] = desc.mod === "SPEAKER" ? [positions.SPEAKER[0], 0, positions.SPEAKER[1]] :
        desc.mod.startsWith("FC51_") ? positions.FC51_ARRAY[Number(desc.mod.slice(5)) - 1] : positions[desc.mod];
      return point.clone().add(v(point.x - x, 0, point.z - z).normalize().multiplyScalar(5));
    };
    const start = exit(a), end = exit(b);
    const normal = v(start.z - end.z, 0, end.x - start.x).normalize();
    const along = v(normal.z, 0, -normal.x);
    function path(startOffset, endOffset, middleOffset, advance = 0) {
      const upperA = v(start.x, height, start.z).addScaledVector(normal, startOffset).addScaledVector(along, advance);
      const upperB = v(end.x, height, end.z).addScaledVector(normal, endOffset).addScaledVector(along, -advance);
      const mid = upperA.clone().lerp(upperB, .5).addScaledVector(normal, middleOffset);
      const points = [a.point, start, start.clone().add(v(0, 2.5)), upperA,
        mid, upperB, end.clone().add(v(0, 2.5)), end, b.point];
      return roundedPath(points.filter((point, i) => !i || point.distanceToSquared(points[i - 1]) > .001));
    }

    const direct = path(0, 0, 0);
    if (clearance.add(direct, radius)) return direct;
    for (const offset of [3, -3, 6, -6, 10, -10, 15, -15, 22, -22]) {
      for (const [shiftA, shiftB, bow, advance] of [
        [0, 0, offset, 0], [offset, offset, 0, 0], [offset, 0, 0, 0], [0, offset, 0, 0],
        [offset, -offset, 0, 0], [offset, offset, 0, Math.abs(offset)], [offset, offset, 0, -Math.abs(offset)]
      ]) {
        const route = path(shiftA, shiftB, bow, advance);
        if (clearance.add(route, radius)) return route;
      }
    }
    throw new Error("No clearance between jumper paths");
  }

  // Sample each proposed tube against already routed ones. Separate heights
  // clear crossings along the span. This also catches crossings at the risers.
  class JumperClearance {
    constructor() {
      this.cells = new Map();
    }

    add(curve, radius) {
      const length = curve.getLength();
      const count = Math.ceil(length / .66);
      const base = 1024;
      const used = [];
      for (let i = 0; i <= count; i++) {
        const point = curve.getPoint(i / count);
        const x = Math.floor(point.x / 2), y = Math.floor(point.y / 2), z = Math.floor(point.z / 2);
        const key = (x * base + y) * base + z;
        for (const dx of [-base * base, 0, base * base]) {
          for (const dy of [-base, 0, base]) {
            for (const dz of [-1, 0, 1]) {
              const neighbors = this.cells.get(key + dx + dy + dz);
              if (neighbors?.some(slot => point.distanceToSquared(slot.point) < (radius + slot.radius + .09) ** 2)) {
                return false;
              }
            }
          }
        }
        used.push({ point, radius, key });
      }
      for (const slot of used) {
        if (!this.cells.has(slot.key)) this.cells.set(slot.key, []);
        this.cells.get(slot.key).push(slot);
      }
      return true;
    }
  }

  class ModelView {
    constructor(host, id, traces, onTrace) {
      this.host = host;
      this.onTrace = onTrace;
      this.world = world(180, null);
      this.world.scene.fog = null;
      const layout = layoutFor(id);
      const assembly = new T.Group();
      this.world.scene.add(assembly);
      const model = electronics(assembly, layout);
      assembly.traverse(object => {
        for (const material of [object.material].flat()) {
          if (material?.map) material.map.encoding = T.sRGBEncoding;
        }
      });
      for (const child of this.world.scene.children) if (child.isLight) child.intensity *= .78;
      const paths = wirePaths(id, layout, traces, model);
      const highestSocket = Math.max(0, ...paths.flatMap(({ ports }) => ports.flat().map(({ point }) => point.y)));
      const firstLayer = Math.max(19, highestSocket + 8, id === "r307" || id === "shifter" ? 34 : 0);
      const lights = this.world.key;
      lights.shadow.normalBias = .11;
      this.routes = new Map();
      this.contextWires = new Set();
      this.power = new T.Group();
      this.power.visible = false;
      this.pickMeshes = [];
      this.labels = document.createElement("div");
      this.labels.className = "wire-model-labels";
      this.bounds = new T.Box3().setFromObject(assembly);
      const clearance = new JumperClearance();
      let layer = 0;
      for (const { wire, ports, terminals, crystal, taggedPath, commonGround } of paths) {
        const group = new T.Group();
        (wire.number || commonGround ? assembly : this.power).add(group);
        const pigment = wire.category === "power" ? WIRE_COLORS[wire.jacket ?? wire.color].css : wire.color;
        const material = new T.MeshStandardMaterial({
          color: pigment, roughness: .64, emissive: pigment, emissiveIntensity: .22
        });
        let tagCurve;
        for (const pair of ports) {
          const [a, b] = pair;
          const height = firstLayer + layer++ * 1.4;
          const radius = crystal ? .31 : wire.number ? .64 : .43;
          const curve = crystal ? new T.LineCurve3(a.point.clone().add(v(0, .24)), b.point.clone().add(v(0, .24))) :
            jumper(a, b, height, layout.positions, clearance, radius);
          if (crystal) clearance.add(curve, radius);
          const segments = Math.max(2, Math.ceil(curve.getLength() / 1.05));
          const tube = new T.Mesh(new T.TubeGeometry(curve, segments, radius, 7, false), material);
          tube.userData.wire = wire.number;
          tube.castShadow = true;
          group.add(tube);
          if (wire.number) this.pickMeshes.push(tube);
          if (pair === taggedPath) tagCurve = curve;
        }
        if (!wire.number) {
          this.contextWires.add(material);
          if (commonGround) this.bounds.expandByObject(group);
          continue;
        }
        const name = `${wire.number} · ${ParkingWiring.source(wire)} → ${ParkingWiring.destination(wire)}`;
        const tag = document.createElement("button");
        tag.type = "button";
        tag.className = "wire-model-tag";
        tag.dataset.trace = wire.number;
        tag.style.setProperty("--wire", wire.color);
        tag.textContent = wire.number;
        tag.title = name;
        tag.setAttribute("aria-label", `Trace model wire ${name}`);
        tag.addEventListener("pointerenter", () => onTrace("hover", wire.number));
        tag.addEventListener("pointerleave", () => onTrace("hover", null));
        tag.addEventListener("click", () => onTrace("select", wire.number));
        this.labels.append(tag);
        const pins = terminals.map(({ label, point }) => {
          const el = document.createElement("span");
          el.className = "wire-pin-label";
          el.style.setProperty("--wire", wire.color);
          el.textContent = label;
          el.hidden = true;
          this.labels.append(el);
          return { el, point: point.clone().add(v(0, 2.3)) };
        });
        const bounds = new T.Box3().setFromObject(group);
        this.bounds.union(bounds);
        this.routes.set(wire.number, { material, tag, pins, bounds, tagCurve });
      }
      this.world.scene.add(this.power);
      this.powerBounds = new T.Box3().setFromObject(this.power);
      this.world.scene.background = this.world.ground.material.color;
      this.camera = new T.PerspectiveCamera(38, 1, .25, 1800);
      this.direction = v(.19, .78, 1).normalize();
      this.renderer = new T.WebGLRenderer({ antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.outputEncoding = T.sRGBEncoding;
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = .86;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      const canvas = this.renderer.domElement;
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", "Interactive wiring model. Drag to rotate, scroll to zoom, right-drag or use arrow keys to pan.");
      host.append(canvas, this.labels);
      this.controls = new T.OrbitControls(this.camera, canvas);
      this.controls.listenToKeyEvents(canvas);
      this.controls.minDistance = 10;
      this.controls.maxDistance = 850;
      this.controls.maxPolarAngle = Math.PI * .49;
      this.controls.addEventListener("change", () => this.invalidate());
      canvas.addEventListener("keydown", event => {
        if (event.key !== "+" && event.key !== "=" && event.key !== "-") return;
        const offset = this.camera.position.clone().sub(this.controls.target);
        const distance = T.MathUtils.clamp(offset.length() * (event.key === "-" ? 1.15 : 1 / 1.15), 10, 850);
        this.camera.position.copy(this.controls.target).add(offset.setLength(distance));
        this.controls.update();
        event.preventDefault();
      });
      this.bindPointer(canvas);
      this.resizeObserver = new ResizeObserver(() => this.invalidate());
      this.resizeObserver.observe(host);
      this.invalidate();
    }

    bindPointer(canvas) {
      const ray = new T.Raycaster();
      const hit = event => {
        const rect = canvas.getBoundingClientRect();
        ray.setFromCamera(new T.Vector2(
          (event.clientX - rect.left) * 2 / rect.width - 1, 1 - (event.clientY - rect.top) * 2 / rect.height
        ), this.camera);
        return ray.intersectObjects(this.pickMeshes, false)[0]?.object.userData.wire ?? null;
      };
      let press = null;
      canvas.addEventListener("pointerdown", event => { press = [event.clientX, event.clientY]; });
      canvas.addEventListener("pointermove", event => {
        if (!event.buttons) this.onTrace("hover", hit(event));
      });
      canvas.addEventListener("pointerleave", () => this.onTrace("hover", null));
      canvas.addEventListener("pointercancel", () => { press = null; });
      canvas.addEventListener("pointerup", event => {
        if (press && event.button === 0 && Math.hypot(event.clientX - press[0], event.clientY - press[1]) < 5) {
          const number = hit(event);
          this.onTrace(number ? "select" : "clear", number);
        }
        press = null;
      });
    }

    fit(bounds) {
      const center = bounds.getCenter(v());
      const right = v().crossVectors(v(0, 1), this.direction).normalize();
      const up = v().crossVectors(this.direction, right);
      const vertical = Math.tan(T.MathUtils.degToRad(this.camera.fov / 2)) * .91;
      const horizontal = vertical * this.camera.aspect;
      let distance = 29;
      for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          const offset = v(x, y, z).sub(center);
          distance = Math.max(distance, offset.dot(this.direction) +
            Math.max(Math.abs(offset.dot(right)) / horizontal, Math.abs(offset.dot(up)) / vertical));
        }
      }
      this.controls.target.copy(center);
      this.camera.position.copy(center).addScaledVector(this.direction, Math.min(distance, this.controls.maxDistance));
      this.controls.update();
    }

    frame(number) {
      this.framed = number;
      const active = this.routes.get(number);
      const bounds = active ? active.bounds.clone().expandByScalar(10) : this.bounds.clone();
      for (const { point } of active?.pins || []) bounds.expandByPoint(point);
      if (!active && this.power.visible) bounds.union(this.powerBounds);
      this.fit(bounds);
      this.invalidate();
    }

    setPower(show) {
      if (this.power.visible === show) return;
      this.power.visible = show;
      this.renderer.shadowMap.needsUpdate = true;
      this.invalidate();
    }

    setTheme(light) {
      theme(this.world, light);
      this.invalidate();
    }

    focus(number) {
      if (number === this.active) return;
      this.active = number;
      this.host.dataset.trace = number ?? "";
      const dimMaterial = (material, dim) => {
        material.opacity = dim ? .18 : 1;
        material.transparent = dim;
        material.depthWrite = !dim;
      };
      for (const material of this.contextWires) dimMaterial(material, Boolean(number));
      for (const [key, { material, tag }] of this.routes) {
        const dim = Boolean(number) && number !== key;
        dimMaterial(material, dim);
        material.emissiveIntensity = number === key ? .68 : .22;
        tag.classList.toggle("is-traced", number === key);
        tag.classList.toggle("is-dimmed", dim);
      }
      this.invalidate();
    }

    invalidate() {
      if (!this.frameId) this.frameId = requestAnimationFrame(() => this.draw());
    }

    draw() {
      this.frameId = 0;
      const width = this.host.clientWidth, height = this.host.clientHeight;
      if (!width || !height) return;
      if (width !== this.width || height !== this.height) {
        this.width = width;
        this.height = height;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.frame(this.framed);
      }
      this.renderer.render(this.world.scene, this.camera);
      this.placeTags(width, height);
      this.host.dataset.ready = "true";
    }

    placeTags(width, height) {
      const occupied = [];
      const project = point => {
        const p = point.clone().project(this.camera);
        return [(.5 + p.x / 2) * width, (.5 - p.y / 2) * height, p.z];
      };
      const fits = (x, y, z, w, h) => z >= -1 && z <= 1 &&
        x >= w / 2 && x <= width - w / 2 && y >= h / 2 && y <= height - h / 2 &&
        !occupied.some(([px, py, pw, ph]) => Math.abs(x - px) < (w + pw) / 2 && Math.abs(y - py) < (h + ph) / 2);
      const position = (el, x, y, w, h) => {
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        occupied.push([x, y, w, h]);
      };
      for (const { tag, tagCurve } of this.routes.values()) {
        const candidates = [.5, .38, .63, .26, .74, .15, .85];
        const projected = candidates.map(t => project(tagCurve.getPoint(t)));
        const point = [0, -17, 17, -30, 30].flatMap(dy => projected.map(([x, y, z]) => [x, y + dy, z, dy]))
          .find(([x, y, z]) => fits(x, y, z, 23, 23));
        tag.hidden = !point;
        if (point) {
          const [x, y, , offset] = point;
          const leader = Math.max(0, Math.abs(offset) - 10);
          position(tag, x, y, 23, 23);
          tag.style.setProperty("--leader-size", `${leader}px`);
          tag.style.setProperty("--leader-top", offset > 0 ? `-${leader}px` : "100%");
        }
      }
      for (const [number, { pins }] of this.routes) {
        for (const pin of pins) {
          const [px, py, z] = project(pin.point);
          pin.el.hidden = number !== this.active;
          if (pin.el.hidden) continue;
          const w = pin.el.offsetWidth + 5;
          const x = T.MathUtils.clamp(px, w / 2, width - w / 2);
          const y = [py + 16, py - 16, py + 36, py - 36].find(y => fits(x, y, z, w, 21));
          pin.el.hidden = y === undefined;
          if (!pin.el.hidden) position(pin.el, x, y, w, 21);
        }
      }
    }

    dispose() {
      this.resizeObserver.disconnect();
      cancelAnimationFrame(this.frameId);
      this.controls.dispose();
      disposeTree(this.world.scene);
      this.renderer.domElement.remove();
      this.labels.remove();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      delete this.host.dataset.ready;
      delete this.host.dataset.trace;
    }
  }

  window.ParkingWiringModel = ModelView;
})();
