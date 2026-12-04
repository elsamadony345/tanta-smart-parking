(() => {
  const { NETLIST, PIC_PINOUT } = PARKING_DATA;
  const palette = ["#ffbf72", "#7cdfff", "#df9ff9", "#97ec85", "#ff8291",
    "#ffe878", "#9daeff", "#62ebca", "#f5a9cb", "#85baff", "#f8a685", "#cce779", "#c2a5ff", "#f2f5fa"];
  const lcd = /^B2-LCD-(RS|E|D[4-7])$/;
  const bays = /^B2-FC51-[1-8]-OUT$/;
  const bay2 = "B2-FC51-2-OUT";
  const uart = "LINK-TX-RX";
  const views = {
    rc522: ["RC522"],
    r307: ["R307"],
    lcd: ["LCD1602"],
    audio: ["DFPLAYER"],
    eeprom: ["AT24C256"],
    sonar: ["HCSR04_ENTRY", "HCSR04_EXIT"],
    slots: ["FC51_ARRAY"],
    servos: ["SERVO_ENTRY", "SERVO_EXIT"],
    shifter: ["B1-RC522-MISO", "B1-R307-TXD"],
    controls: ["B1_UI", "B2_LOG_BTN"],
    pic1: ["ICSP1"],
    pic2: ["ICSP2"],
    link: [uart],
    idle: [bays, lcd],
    arrive: [/^B2-US-ENTRY-(TRIG|ECHO)$/, lcd],
    authenticate: ["RC522", "R307"],
    transmit: [uart],
    welcome: ["B2-SERVO-ENTRY-SIG", "DFPLAYER", lcd],
    pass: ["B2-SERVO-ENTRY-SIG", "B2-US-ENTRY-ECHO"],
    park: [bay2, lcd],
    "exit-scan": [bay2, "B2-US-EXIT-ECHO", "B1-R307-TXD", uart],
    goodbye: ["B2-SERVO-EXIT-SIG", "B2-US-EXIT-ECHO", "DFPLAYER", lcd],
    denied: [uart, "B2-DFP-RX", "B2-LCD-RS", "B2-LCD-E"],
    "lot-full": [uart, "B2-DFP-RX", "B2-LCD-RS", "B2-LCD-E"],
    regulator: [],
    power: []
  };
  const titles = {
    RC522: "RC522", R307: "R307", LCD1602: "16×2 LCD", DFPLAYER: "DFPlayer Mini",
    AT24C256: "AT24C256", HCSR04_ENTRY: "Entry sonar", HCSR04_EXIT: "Exit sonar",
    SERVO_ENTRY: "Entry SG90", SERVO_EXIT: "Exit SG90", ICSP1: "ICSP", ICSP2: "ICSP"
  };
  const directNames = {
    "B1-BTN-ENROL": "ENROL", "B1-BTN-DELETE": "DELETE", "B2-BTN-LOG": "LOG",
    "B1-LED-GREEN": "Green LED", "B1-LED-RED": "Red LED", "B1-LED-YELLOW": "Amber LED"
  };
  const rails = [
    { key: "logic", label: "5 V", color: "#bd7981" },
    { key: "ground", label: "GND", color: "#8b9fb6" },
    { key: "lv", label: "3.3 V", color: "#bda06d" },
    { key: "servo", label: "5 V servo", color: "#a38ec7" }
  ];
  const busProfiles = {
    RC522: ["lv", "ground"], R307: ["logic", "ground", "lv"], LCD1602: ["logic", "ground"],
    DFPLAYER: ["logic", "ground"], AT24C256: ["logic", "ground"],
    HCSR04_ENTRY: ["logic", "ground"], HCSR04_EXIT: ["logic", "ground"],
    SERVO_ENTRY: ["servo", "ground"], SERVO_EXIT: ["servo", "ground"],
    ICSP1: ["logic", "ground"], ICSP2: ["logic", "ground"],
    AMS1117: ["logic", "lv", "ground"]
  };
  const powerNodes = {
    regulator: [
      ["5 V logic supply", "+5 V · return", ["logic", "ground"]],
      ["AMS1117-3.3", "VIN · GND · VOUT", busProfiles.AMS1117],
      ["RC522", "3.3 V · GND", busProfiles.RC522],
      ["R307", "Pin 1 VCC · pin 6 touch", busProfiles.R307]
    ],
    power: [
      ["Logic supply", "Regulated · ≥2 A", ["logic", "ground"]],
      ["PIC1 and PIC2", "100 µF at each board", ["logic", "ground"]],
      ["AMS1117-3.3", "RC522 and R307 touch", busProfiles.AMS1117],
      ["Servo supply", "Regulated · ≥1 A", ["servo", "ground"]],
      ["SG90 pair", "470–1000 µF at rail", ["servo", "ground"]]
    ]
  };
  const powerRoutes = {
    regulator: [
      ["PWR-PSU-BB1-5V", 0, "logic"], ["PWR-PSU-BB1-GND", 0, "ground"],
      ["PWR-AMS-VIN", 1, "logic"], ["PWR-AMS-GND", 1, "ground"], ["PWR-AMS-VOUT", 1, "lv"],
      ["B1-RC522-3V3", 2, "lv"], ["B1-RC522-GND", 2, "ground"],
      ["B1-R307-3V3T", 3, "lv"], ["B1-R307-VCC", 3, "logic"], ["B1-R307-GND", 3, "ground"]
    ],
    power: [
      ["PWR-PSU-BB1-5V", 0, "logic"], ["PWR-PSU-BB1-GND", 0, "ground"],
      ["PWR-PSU-BB2-5V", 1, "logic"], ["PWR-PSU-BB2-GND", 1, "ground"],
      ["PWR-AMS-VIN", 2, "logic"], ["PWR-AMS-GND", 2, "ground"], ["PWR-AMS-VOUT", 2, "lv"],
      ["PWR-SERVO-5V", 3, "servo"], ["PWR-SERVO-GND", 3, "ground"]
    ]
  };

  function signals(id) {
    const filters = views[id];
    const entries = NETLIST.filter(wire => wire.category === "signal" && filters.some(filter =>
      filter instanceof RegExp ? filter.test(wire.id) : filter === wire.id || filter === wire.module));
    if (id === "pic1" || id === "pic2") {
      const board = id.toUpperCase();
      for (const [pin, name] of [[13, "OSC1"], [14, "OSC2"]]) {
        entries.push({ id: `${board}-XTAL-${pin}`, module: "XTAL", modulePin: `Crystal ${name}`,
          picBoard: board, picPinNum: pin, picPinName: name, via: "20 MHz crystal · 22 pF from this leg to GND" });
      }
    }
    return entries.map((entry, i) => ({ ...entry, number: i + 1, color: palette[i] }));
  }

  const picEndpoint = wire => `${wire.picBoard} ${wire.picPinName} · ${wire.picPinNum}`;
  const moduleEndpoint = wire => `${titles[wire.module]} ${modulePort(wire)}`;

  function source(wire) {
    if (wire.shift?.kind === "divider") return picEndpoint(wire);
    if (wire.category === "power") return `${wire.moduleLabel} · ${wire.modulePin}`;
    if (wire.id === uart) return "PIC1 RD7 · 30";
    if (bays.test(wire.id)) return `Bay ${wire.id.split("-")[2]} OUT`;
    if (directNames[wire.id]) return directNames[wire.id];
    if (wire.module === "XTAL") return wire.modulePin;
    return moduleEndpoint(wire);
  }

  function destination(wire) {
    if (wire.id === uart) return "PIC2 RC7/RX · 26";
    if (wire.shift?.kind === "divider") return moduleEndpoint(wire);
    return wire.picBoard ? picEndpoint(wire) : wire.picPinName;
  }

  function svg(tag, parent, attrs = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }

  // The pin-1 row increases to the right. The opposing row increases to the left.
  function pinPosition(board, pin) {
    const info = PIC_PINOUT[pin - 1];
    const side = info.side === "top" ? -1 : 1;
    return { x: board.left + 16 + info.offset * (board.right - board.left - 32) / 19, side };
  }

  function modulePort(wire) {
    return wire.id === "B1-RC522-SDA" ? "SDA/SS" : wire.modulePin.split(" (")[0];
  }

  function moduleFor(wire) {
    if (bays.test(wire.id)) return { name: `Bay ${wire.id.split("-")[2]}`, port: "OUT", power: busProfiles.HCSR04_ENTRY };
    if (directNames[wire.id]) return { name: directNames[wire.id], port: wire.modulePin.split(" (")[0], power: ["ground"] };
    if (wire.module === "XTAL") return { name: "20 MHz crystal", port: wire.picPinName, power: ["ground"] };
    return { name: titles[wire.module], port: modulePort(wire), power: busProfiles[wire.module] || [] };
  }

  function diagramLayout(id) {
    const wires = signals(id);
    const boards = [...new Set(wires.flatMap(wire => wire.id === uart ? ["PIC1", "PIC2"] :
      wire.picBoard ? [wire.picBoard] : []))].sort();
    const auxiliary = wires.filter(wire => !wire.picBoard);
    const power = powerNodes[id];
    const powerTraces = (powerRoutes[id] || []).map(([id, station, rail], i) => {
      const wire = NETLIST.find(wire => wire.id === id);
      return { ...wire, station, rail, number: i + 1, jacket: wire.color, color: palette[i] };
    });
    const layout = { id, wires, traces: power ? powerTraces : wires, boards: [], modules: [], runs: [], auxiliary, power };
    const link = wires.find(wire => wire.id === uart);
    const linkEnds = [];
    const availableWidth = auxiliary.length ? 774 : 928;

    for (const [index, name] of boards.entries()) {
      const width = availableWidth / boards.length;
      const board = { name, left: 36 + width * index, right: 36 + width * (index + 1) - 21 };
      layout.boards.push(board);
      const legs = wires.flatMap(wire => {
        const number = wire.id === uart ? (name === "PIC1" ? 30 : 26) :
          wire.picBoard === name ? wire.picPinNum : null;
        return number ? [{ wire, number, board: name, ...pinPosition(board, number) }] : [];
      });
      board.legs = legs;
      for (const side of [-1, 1]) {
        const row = legs.filter(leg => leg.side === side).sort((a, b) => a.x - b.x);
        if (!row.length) continue;
        const pitch = board.right - board.left < 520 ? 94 : 104;
        const edge = pitch * .51;
        // Keep module terminals in DIP order. Spread neighboring modules before assigning lanes.
        row.forEach((leg, i) => {
          const min = i ? row[i - 1].end + pitch : board.left + edge;
          leg.end = Math.max(min, Math.min(board.right - edge, leg.x));
        });
        for (let i = row.length - 1; i >= 0; i--) {
          const leg = row[i];
          const max = i === row.length - 1 ? board.right - edge : row[i + 1].end - pitch;
          leg.end = Math.min(max, leg.end);
        }
        const left = row.filter(leg => leg.end < leg.x);
        const right = row.filter(leg => leg.end > leg.x).reverse();
        const shifted = row.some(({ wire }) => wire.shift);
        const tileZ = 210 + side * (shifted ? 155 : 140);
        let tile = null;
        for (const leg of row) {
          const { wire, x, end } = leg;
          const lane = (end < x ? left : right).indexOf(leg);
          const z = 210 + side * (77 + lane * (shifted ? 3 : 7));
          const elevation = 5 + Math.max(0, lane) * .35;
          const start = [x, 210 + side * 45, 8];
          const points = [start, [x, start[1], elevation], [x, z, elevation],
            [end, z, elevation], [end, tileZ - side * 22, elevation], [end, tileZ - side * 22, 8]];
          if (wire === link) {
            linkEnds.push({ leg, points });
            tile = null;
            continue;
          }
          const info = moduleFor(wire);
          if (tile?.name !== info.name) {
            tile = { ...info, side, z: tileZ, entries: [] };
            layout.modules.push(tile);
          }
          tile.entries.push({ x: end, wire, port: info.port });
          layout.runs.push({ wire, points, legs: [leg] });
        }
      }
    }

    if (link) {
      const [a, b] = linkEnds;
      const x = a.leg.end, y = b.leg.end;
      const points = [...a.points, [x, 15, 8], [y, 15, 8], ...b.points.slice().reverse()];
      layout.runs.push({ wire: link, points, legs: [a.leg, b.leg], busGaps: [x, y] });
    }

    for (const [i, wire] of auxiliary.entries()) {
      const x = auxiliary.length > 1 ? 849 + i * 92 : 895;
      layout.runs.push({ wire, points: [[x, 163, 8], [x, 254, 8]], legs: [] });
    }
    return layout;
  }

  const fullView = [-25, 0, 1050, 420];
  const project = (point, flat) => {
    const [x, z, h = 0] = point;
    if (flat) return [x, z];
    const azimuth = .057;
    const elevation = 1.13;
    const u = x - 500, v = z - 210;
    return [
      500 + Math.cos(azimuth) * u + Math.sin(azimuth) * v,
      210 + Math.sin(elevation) * (Math.cos(azimuth) * v - Math.sin(azimuth) * u) - Math.cos(elevation) * h
    ];
  };

  class WiringView {
    constructor(host, id, onTrace) {
      this.host = host;
      this.layout = diagramLayout(id);
      this.onTrace = onTrace;
      this.root = svg("svg", host, { class: "wiring-svg", "aria-label": "Interactive wiring diagram" });
      this.root.addEventListener("pointerover", event => {
        const item = event.target.closest("[data-trace]");
        if (item) this.onTrace("hover", Number(item.dataset.trace));
      });
      this.root.addEventListener("pointerout", event => {
        const item = event.target.closest("[data-trace]");
        if (item && !event.relatedTarget?.closest?.("[data-trace]")) this.onTrace("hover", null);
      });
      this.root.addEventListener("click", event => {
        const item = event.target.closest("[data-trace]");
        this.onTrace(item ? "select" : "clear", item ? Number(item.dataset.trace) : null);
      });
      this.root.addEventListener("keydown", event => {
        const item = event.target.closest("[data-trace]");
        if (!item || !["Enter", " "].includes(event.key)) return;
        event.preventDefault();
        this.onTrace("select", Number(item.dataset.trace));
      });
    }

    poly(parent, points, cls) {
      return svg("polygon", parent, { points: points.map(p => project(p, this.flat).join(",")).join(" "), class: cls });
    }

    path(parent, points, cls) {
      return svg("polyline", parent, { points: points.map(p => project(p, this.flat).join(",")).join(" "), class: cls });
    }

    text(parent, point, label, cls) {
      const [x, y] = project(point, this.flat);
      const node = svg("text", parent, { x, y, class: cls });
      node.textContent = label;
      return node;
    }

    plate(parent, x0, x1, z0, z1, height, cls, notch = false) {
      if (!this.flat && height) {
        this.poly(parent, [[x0,z1,0],[x1,z1,0],[x1,z1,height],[x0,z1,height]], "plate-front");
        this.poly(parent, [[x1,z0,0],[x1,z1,0],[x1,z1,height],[x1,z0,height]], "plate-side");
      }
      const mid = (z0 + z1) / 2;
      const detail = notch ? [[x0,mid+12,height],[x0+11,mid+7,height],[x0+11,mid-7,height],[x0,mid-12,height]] : [];
      this.poly(parent, [[x0,z0,height],[x1,z0,height],[x1,z1,height],[x0,z1,height], ...detail], cls);
    }

    badge(parent, point, number) {
      const [x, y] = project(point, this.flat);
      svg("circle", parent, { cx: x, cy: y, r: 8.3, class: "trace-badge" });
      svg("text", parent, { x, y, class: "trace-number" }).textContent = number;
    }

    item(parent, wires, label, key) {
      const numbers = wires.map(wire => wire.number);
      return svg("g", parent, {
        class: "trace-item", "data-trace": numbers[0], "data-wires": numbers.join(" "),
        "data-role": key, tabindex: 0, role: "button", "aria-label": label
      });
    }

    board(parent, board) {
      const { left, right, name, legs } = board;
      const traced = legs.map(leg => leg.wire.number);
      const group = svg("g", parent, { class: "dip", "data-wires": traced.join(" ") });
      this.plate(group, left - 7, right + 7, 171, 249, 3, "substrate");
      for (const pin of PIC_PINOUT) {
        const { x, side } = pinPosition(board, pin.pin);
        const z = 210 + side * 33;
        this.plate(group, x - 3, x + 3, Math.min(z, z + side * 13), Math.max(z, z + side * 13), 8, "dip-leg");
      }
      this.plate(group, left, right, 178, 242, 14, "dip-body", true);
      const middle = (left + right) / 2;
      this.text(group, [middle, 210, 14], `${name} · PIC16F877A`, "dip-title");
      for (const pin of PIC_PINOUT) {
        const { x, side } = pinPosition(board, pin.pin);
        this.text(group, [x, 210 + side * 24, 14], pin.pin, "pin-number");
      }
    }

    tile(parent, tile) {
      const { entries, side, z } = tile;
      const edge = 46;
      const x0 = entries[0].x - edge, x1 = entries.at(-1).x + edge;
      const group = this.item(parent, entries.map(entry => entry.wire), tile.name, "module");
      this.plate(group, x0, x1, z - 22, z + 22, 10, "module-body");
      const title = this.text(group, [(x0 + x1) / 2, z + side * 9, 10], tile.name, "module-title");
      if (tile.name.length * 9 > x1 - x0 - 10) title.classList.add("module-title-compact");
    }

    levelShift(parent, wire, { end: x, side }) {
      const z = 210 + side * 112;
      const { kind, input, output } = wire.shift;
      const up = kind === "up";
      const label = up ? `SN74LS245N ${input} to ${output}, with 2.2 kΩ pull-up to 5 V` : wire.via;
      const group = this.item(parent, [wire], label, "interface");
      group.dataset.shift = kind;
      group.style.setProperty("--wire", wire.color);
      this.plate(group, x - 49, x + 49, z - 16, z + 16, 9, "module-body interface-body");
      this.text(group, [x, z - 9, 9], up ? "SN74LS245N" : "2.2 kΩ series", "module-port interface-text");
      this.text(group, [x, z + 1, 9], up ? `${input} → ${output}` : "3.3 kΩ → GND", "module-port interface-text");
      this.text(group, [x, z + 11, 9], up ? "2.2 kΩ → +5 V" : "3.0 V node", "module-port interface-text");
      svg("title", group).textContent = label;
    }

    shifterPins(parent) {
      this.plate(parent, 220, 780, 296, 366, 9, "module-body");
      this.text(parent, [500, 314, 9], "SN74LS245N · 20-pin DIP · A → B", "module-title");
      this.text(parent, [500, 335, 9], "+5 V · DIR (1) and VCC (20) with 100 nF to GND", "module-port");
      this.text(parent, [500, 353, 9], "GND · A3–A8 (4–9), GND (10) and /OE (19) · B3–B8 (11–16) open", "module-port");
    }

    bus(parent, { z, side, taps, gaps = [], wide = false }) {
      const x0 = 43;
      const x1 = 962;
      const activeRails = rails.filter(rail => rail.key !== "servo" ||
        taps.some(tap => tap.power.includes("servo")));
      const count = activeRails.length;
      const start = wide ? -18 : -7;
      const spacing = wide ? 18 : 5;
      for (const [i, rail] of activeRails.entries()) {
        const y = z + side * (start + i * spacing);
        const attrs = { style: `--rail:${rail.color}` };
        const lane = svg("g", parent, attrs);
        const ends = [x0, ...gaps.filter(x => x > x0 + 7 && x < x1 - 7).flatMap(x => [x - 7, x + 7]), x1];
        for (let j = 0; j < ends.length - 1; j += 2) {
          this.path(lane, [[ends[j], y, 2], [ends[j + 1], y, 2]], "rail");
        }
        const labelX = (wide ? 105 : 38) + i * (wide ? 246 : 64);
        if (wide) this.text(lane, [labelX, y - 10, 2], rail.label, "rail-label");
        for (const tap of taps) {
          if (!tap.power.includes(rail.key)) continue;
          const x = tap.x + (i - (count - 1) / 2) * (wide ? 32 : 7);
          if (x < x0 || x > x1) continue;
          const wire = tap.traces?.find(trace => trace.rail === rail.key);
          if (wire) {
            const points = [[x, tap.z, 5], [x, y, 2]];
            this.powerFrames.set(wire.number, points);
            const label = `${wire.number} · ${source(wire)} to ${destination(wire)}`;
            const route = this.item(lane, [wire], label, "power-wire");
            route.dataset.id = wire.id;
            route.style.setProperty("--wire", wire.color);
            this.path(route, points, "trace-outline");
            this.path(route, points, "trace-stroke");
            this.path(route, points, "trace-hit");
            this.badge(route, [x, tap.z - 7, 5], wire.number);
            const [cx, cy] = project(points[1], this.flat);
            svg("circle", route, { cx, cy, r: 3.7, class: "trace-contact" });
            continue;
          }
          const stub = svg("g", lane, { class: "power-stub" });
          this.path(stub, [[x, tap.z, 5], [x, y, 2]], "rail-tap");
          const [cx, cy] = project([x, y, 2], this.flat);
          svg("circle", stub, { cx, cy, r: 2.3, class: "rail-junction" });
          svg("title", stub).textContent = `${tap.name} · ${rail.label}`;
        }
      }
    }

    powerOnly(parent) {
      const stations = this.layout.power;
      const width = stations.length === 5 ? 182 : 226;
      const taps = stations.map(([name, subtitle, power], i) => {
        const x = 500 + (i - (stations.length - 1) / 2) * width;
        this.plate(parent, x - width * .46, x + width * .46, 128, 198, 14, "module-body");
        this.text(parent, [x, 154, 14], name, "module-title wide");
        this.text(parent, [x, 174, 14], subtitle, "module-port");
        return { name, x, z: 198, power, traces: this.layout.traces.filter(wire => wire.station === i) };
      });
      this.bus(parent, { z: 229, side: 1, taps, wide: true });
      this.text(parent, [500, 327], "COMMON GROUND DISTRIBUTION", "power-caption");
    }

    picPower(parent) {
      for (const board of this.layout.boards) {
        for (const [leftPin, rightPin] of [[11, 12], [32, 31]]) {
          const { x: start, side } = pinPosition(board, leftPin);
          const { x: end } = pinPosition(board, rightPin);
          const z = 210 + side * 69;
          for (const [index, [pin, x]] of [[leftPin, start], [rightPin, end]].entries()) {
            const rail = rails[index];
            const group = svg("g", parent, { style: `--rail:${rail.color}` });
            this.path(group, [[x - 18, z, 2], [x + 18, z, 2]], "rail");
            this.text(group, [x, z + side * 11, 2], rail.label, "rail-label");
            const stub = svg("g", group, { class: "power-stub" });
            this.path(stub, [[x, 210 + side * 45, 8], [x, z, 2]], "rail-tap");
            svg("title", stub).textContent = `${board.name} pin ${pin} · ${rail.label}`;
          }
        }
      }
    }

    render(flat, showPower) {
      this.flat = flat;
      this.root.replaceChildren();
      this.powerFrames = new Map();
      this.root.dataset.power = String(showPower);
      this.root.dataset.mode = flat ? "2d" : "3d";
      const layout = this.layout;
      const power = svg("g", this.root);
      if (layout.power) this.powerOnly(power);
      else {
        for (const side of [-1, 1]) {
          const tiles = layout.modules.filter(tile => tile.side === side);
          const link = layout.runs.find(run => run.wire.id === uart);
          const gaps = side === -1 && link ? [...link.busGaps].sort((a, b) => a - b) : [];
          if (!tiles.length && side < 0) continue;
          const shifted = tiles.some(tile => tile.entries.some(({ wire }) => wire.shift));
          const z = 210 + side * (shifted ? 185 : 174);
          const taps = tiles.map(tile => ({ name: tile.name, power: tile.power, z: tile.z + side * 22,
            x: (tile.entries[0].x + tile.entries.at(-1).x) / 2 }));
          if (link && layout.runs.length === 1 && side === 1) {
            const taps = layout.boards.map(board => ({
              name: `${board.name} VSS · pin 12`,
              x: pinPosition(board, 12).x,
              z: 255,
              power: ["ground"]
            }));
            this.bus(power, { z: 285, side, taps });
          } else if (tiles.length) {
            this.bus(power, { z, side, taps, gaps });
          }
        }
        if (layout.modules.some(tile => tile.name === "20 MHz crystal")) this.picPower(power);
      }

      const boards = svg("g", this.root);
      layout.boards.forEach(board => this.board(boards, board));
      const modules = svg("g", this.root);
      layout.modules.forEach(tile => this.tile(modules, tile));
      if (layout.auxiliary.length) this.drawAuxiliary(modules);
      const paths = svg("g", this.root);
      const tags = svg("g", this.root);
      for (const run of layout.runs) {
        const { wire, legs, points } = run;
        const label = `${wire.number} · ${source(wire)} to ${destination(wire)}`;
        const path = this.item(paths, [wire], label, "wire");
        path.dataset.id = wire.id;
        path.style.setProperty("--wire", wire.color);
        this.path(path, points, "trace-outline");
        this.path(path, points, "trace-stroke");
        this.path(path, points, "trace-hit");
        for (const [index, leg] of legs.entries()) {
          const { x, side, number, board } = leg;
          const tag = this.item(tags, [wire], `${wire.number} · ${board} ${PIC_PINOUT[number - 1].name}, pin ${number}`, "pic");
          tag.dataset.pin = `${board}:${number}`;
          tag.dataset.id = wire.id;
          tag.style.setProperty("--wire", wire.color);
          const [cx, cy] = project(points[index === 0 ? 0 : points.length - 1], flat);
          svg("circle", tag, { cx, cy, r: 3.7, class: "trace-contact" });
          this.badge(tag, [x, 210 + side * 60, 7], wire.number);
          this.text(tag, [x, 210 + side * 12, 14], PIC_PINOUT[number - 1].name.split("/")[0], "pin-name");
        }
      }
      for (const { wire, legs } of layout.runs) {
        if (wire.shift) this.levelShift(tags, wire, legs[0]);
      }
      if (layout.id === "shifter") this.shifterPins(modules);
      for (const tile of layout.modules) {
        for (const { wire, x, port } of tile.entries) {
          const tag = this.item(tags, [wire], `${wire.number} · ${wire.shift?.kind === "divider" ? destination(wire) : source(wire)}`, "terminal");
          tag.style.setProperty("--wire", wire.color);
          const badgeX = x - Math.max(18, port.length * 3.6);
          this.badge(tag, [badgeX, tile.z - tile.side * 9, 10], wire.number);
          this.text(tag, [badgeX + 13, tile.z - tile.side * 9, 10], port, "module-port port-left");
          const [cx, cy] = project([x, tile.z - tile.side * 22, 8], flat);
          svg("circle", tag, { cx, cy, r: 3.7, class: "trace-contact" });
        }
      }
      this.frame(null);
    }

    drawAuxiliary(parent) {
      const routes = this.layout.runs.filter(run => !run.legs.length);
      const audio = routes.length > 1;
      const tileLabels = audio ? ["DFPlayer", "Speaker"] : ["16×2 LCD", "10 kΩ contrast"];
      const center = 895;
      svg("line", parent, { x1: 790, x2: 790, y1: 108, y2: 310, class: "aux-divider" });
      if (!audio) {
        for (const [index, key] of ["logic", "ground"].entries()) {
          const rail = rails.find(item => item.key === key);
          const z = 313 + index * 8;
          const x = center + (index ? 12 : -12);
          const lane = svg("g", parent, { style: `--rail:${rail.color}` });
          this.path(lane, [[840, z, 2], [950, z, 2]], "rail");
          const stub = svg("g", lane, { class: "power-stub" });
          this.path(stub, [[x, 298, 7], [x, z, 2]], "rail-tap");
          svg("title", stub).textContent = `10 kΩ contrast pot · ${rail.label}`;
        }
      }
      for (const [i, z] of [141, 276].entries()) {
        const group = this.item(parent, routes.map(run => run.wire), tileLabels[i], "module");
        this.plate(group, 803, 987, z - 22, z + 22, 10, "module-body");
        this.text(group, [center, z + (i ? 10 : -8), 10], tileLabels[i], "module-title");
        for (const { wire, points } of routes) {
          const x = points[0][0], port = audio ? (i ? (wire.id.endsWith("1") ? "+" : "−") : wire.modulePin.split(" (")[0]) : i ? "Wiper" : "V0";
          const tag = this.item(parent, [wire], `${wire.number} · ${tileLabels[i]} ${port}`, "terminal");
          tag.style.setProperty("--wire", wire.color);
          this.badge(tag, [x - 17, z + (i ? -8 : 9), 10], wire.number);
          this.text(tag, [x - 4, z + (i ? -8 : 9), 10], port, "module-port port-left");
        }
      }
    }

    focus(number) {
      this.root.classList.toggle("has-trace", Boolean(number));
      for (const item of this.root.querySelectorAll("[data-wires]")) {
        item.classList.toggle("is-traced", item.dataset.wires.split(" ").includes(String(number)));
      }
    }

    frame(number) {
      const run = this.layout.runs.find(route => route.wire.number === number);
      const route = run?.points ?? this.powerFrames.get(number);
      if (!route) {
        this.root.setAttribute("viewBox", fullView.join(" "));
        return;
      }
      const points = route.map(point => project(point, this.flat));
      const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
      const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      const width = Math.max(410, Math.max(...xs) - Math.min(...xs) + 150);
      const height = Math.max(186, Math.max(...ys) - Math.min(...ys) + 87);
      this.root.setAttribute("viewBox", [cx - width / 2, cy - height / 2, width, height].join(" "));
    }
  }

  window.ParkingWiring = { WiringView, signals, diagramLayout, source, destination, views };
})();
