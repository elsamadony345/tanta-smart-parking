(() => {
  const S = ParkingScene;
  const M = ParkingModels;
  const B = BREADBOARD;

  const { ls245Column } = PARKING_DATA;
  const dividerColumns = [47, 49, 51, 53, 55];
  const pullUpColumns = [ls245Column + 2, ls245Column + 3];
  const resistor22 = ["red", "red", "red", "gold"];
  const firstColumn = { BB1: 16, BB2: 14 };

  function electronics(parent, layout) {
    const modelGroup = new S.T.Group();
    parent.add(modelGroup);
    const boards = {}, pins = {}, anchors = {};
    const movingTextures = new Set();
    function add(id, item) {
      const group = item.group || item;
      if (item.anchor && !anchors[id]) anchors[id] = item.anchor;
      group.traverse(object => {
        if (object.isMesh) object.castShadow = object.receiveShadow = true;
      });
      modelGroup.add(group);
    }
    function attach(bb, name, ...parts) {
      const group = new S.T.Group();
      group.position.set(bb.originX, 0, bb.originZ);
      group.rotation.y = bb.rotY;
      group.add(...parts);
      add(name, group);
    }
    function place(key, model) {
      const rotation = layout.rotations?.[key];
      if (rotation) {
        const { group } = model;
        group.rotation.set(...rotation);
        for (const point of Object.values(pins[key])) {
          point.sub(group.position).applyQuaternion(group.quaternion).add(group.position);
        }
      }
      add(key, model);
    }
    for (const index of [1, 2]) {
      const [x, z, rotY] = layout.boards[index - 1];
      if (!Number.isFinite(x)) continue;
      const bbID = `BB${index}`, pic = `PIC${index}`, icsp = `ICSP${index}`;
      const authBoard = index === 1;
      const bb = B.createBreadboard({
        id: bbID, x, z, rotY,
        title: authBoard ? "BOARD 1 · AUTHENTICATION" : "BOARD 2 · PARKING CONTROL",
        topRailLabel: "LOGIC +5 V / GND",
        botRailLabel: authBoard ? "+3.3 V / GND" : "SERVO +5 V / COMMON GND",
        botRailColor: authBoard ? "#ea580c" : "#9333ea",
        botRailDashed: !authBoard,
        recessedChannel: layout.recessedChannel,
        plaqueTitle: authBoard ? "PIC1 / AUTHENTICATION" : "PIC2 / PARKING CONTROL",
        plaqueSub: "PIC16F877A · 20 MHz",
        accent: authBoard ? "#38bdf8" : "#a855f7"
      });
      boards[bbID] = bb;
      add(bbID, bb.group);
      const col = firstColumn[bbID];
      add(pic, M.buildPIC16F877A(bb, col, pic, `BOARD ${index}`));
      if (layout.minimum) {
        attach(bb, pic,
          M.buildResistor(bb.getHoleLocal("b", col), bb.getHoleLocal("b", col - 2), ["brown", "black", "orange", "gold"], pic),
          M.buildCeramicCap(bb.getHoleLocal("c", col + 10), bb.getHoleLocal("c", col + 11), true, pic),
          M.buildCeramicCap(bb.getHoleLocal("i", col + 8), bb.getHoleLocal("i", col + 9), true, pic),
          M.buildCrystal20MHz(bb.getHoleLocal("c", col + 12), bb.getHoleLocal("c", col + 13), pic),
          ...[12, 13].map(offset => M.buildCeramicCap(bb.getHoleLocal("b", col + offset), bb.getRailLocal("bot-", col + offset), false, pic)));
        add(icsp, M.buildICSPHeader(bb, 1, icsp, `ICSP${index}`));
      }
    }

    const has = id => layout.modules.includes(id);
    const { BB1, BB2 } = boards;
    const loc = id => layout.positions[id];
    if (has("RC522")) place("RC522", M.buildRC522InKiosk(...loc("RC522"), pins, "RC522", layout.rfidAngle));
    if (has("R307")) place("R307", M.buildR307InTower(...loc("R307"), pins, "R307"));
    if (has("LCD1602")) {
      const lcd = M.buildLCDInWall(...loc("LCD1602"), pins, "LCD1602");
      place("LCD1602", lcd);
      const screen = lcd.group.children.find(child => child.geometry.type === "PlaneGeometry");
      const { map, context } = S.texture(640, 200, () => {});
      movingTextures.add(screen);
      screen.material.map.dispose();
      screen.material.map = map;
      screen.material.emissive.setHex(0x629d3e);
      screen.material.emissiveIntensity = .35;
      let previous, currentRows;
      layout.getLcd = () => currentRows;
      layout.setLcd = (rows, highlight = false) => {
        const key = [rows.join("\n"), highlight].join("|");
        if (key === previous) return;
        previous = key;
        currentRows = rows;
        context.fillStyle = "#cce978";
        context.fillRect(0, 0, 640, 200);
        context.textBaseline = "top";
        context.textAlign = "center";
        context.font = "bold 52px monospace";
        [36, 112].forEach((y, row) => {
          for (let col = 0; col < 16; col++) {
            const countCell = rows[1].startsWith("FREE:") ? row === 1 && col >= 6 && col <= 7 : row === 0;
            const x = 22 + col * 37.25;
            context.fillStyle = highlight && countCell ? "#f4fca8" : "#a8cd66";
            context.fillRect(x, y - 8, 33, 67);
            context.fillStyle = "#23351a";
            context.fillText(rows[row][col] ?? " ", x + 16.5, y);
          }
        });
        map.needsUpdate = true;
      };
      layout.setLcd(["SMART PARKING", "FREE: 05   14:32"]);
      add("LCD1602", M.buildContrastPot10k(BB2, 42, "LCD1602"));
      attach(BB2, "LCD1602", M.buildResistor(BB2.getHoleLocal("e", 46), BB2.getHoleLocal("f", 46), ["red", "red", "brown", "gold"], "LCD1602"));
    }
    for (const lane of ["ENTRY", "EXIT"]) {
      const sonar = `HCSR04_${lane}`, servo = `SERVO_${lane}`;
      if (has(sonar)) {
        const model = M.buildHCSR04InPortal(...loc(sonar), pins, sonar, lane, sonar);
        if (layout.sonarFacesUp) {
          model.group.scale.y = -1;
          model.anchor.y = loc(sonar)[1] + 16;
        }
        add(sonar, model);
      }
      if (has(servo)) place(servo, M.buildSG90InPillar(...loc(servo), pins, servo, lane, servo));
    }
    if (has("FC51_ARRAY")) {
      loc("FC51_ARRAY").forEach(([x, y, z, side], i) => {
        place(`FC51_${i + 1}`, M.buildFC51InBay(x, y, z, side, pins, i + 1, "FC51_ARRAY"));
        anchors.FC51_ARRAY ??= anchors[`FC51_${i + 1}`];
      });
    }
    if (has("AMS1117")) add("AMS1117", M.buildAMS1117(BB1, 2, "AMS1117"));
    if (has("SN74LS245N")) {
      const chip = "SN74LS245N";
      add(chip, M.buildSN74LS245N(BB1, ls245Column, chip));
      attach(BB1, chip,
        // Pin 19 is grounded, so the neighboring strip gives the bypass cap a short return.
        M.buildCeramicCap(BB1.getHoleLocal("i", ls245Column), BB1.getHoleLocal("i", ls245Column + 1), true, chip),
        ...pullUpColumns.map(col => M.buildResistor(
          BB1.getHoleLocal("i", col), BB1.getRailLocal("top+", col), resistor22, chip)));
    }
    if (has("DIVIDERS")) {
      attach(BB1, "DIVIDERS", ...(layout.dividerColumns ?? dividerColumns).flatMap(col => [
        M.buildResistor(BB1.getHoleLocal("f", col), BB1.getHoleLocal("e", col), resistor22, "DIVIDERS"),
        M.buildResistor(BB1.getHoleLocal("b", col), BB1.getRailLocal("bot-", col), ["orange", "orange", "red", "gold"], "DIVIDERS")
      ]));
    }
    if (has("B1_UI")) {
      add("B1_UI", M.buildPushButton(BB1, 6, 8, "#16a34a", "ENR", "B1_UI"));
      add("B1_UI", M.buildPushButton(BB1, 10, 12, "#dc2626", "DEL", "B1_UI"));
      attach(BB1, "B1_UI", ...[0x22c55e, 0xef4444, 0xeab308].flatMap((color, i) => {
        const col = 57 + 2 * i;
        return [
          M.buildLED(BB1.getHoleLocal("c", col), BB1.getRailLocal("bot-", col), color, "B1_UI"),
          M.buildResistor(BB1.getHoleLocal("e", col), BB1.getHoleLocal("f", col), ["orange", "orange", "brown", "gold"], "B1_UI")
        ];
      }));
    }
    if (has("B2_LOG_BTN")) add("B2_LOG_BTN", M.buildPushButton(BB2, 7, 9, "#2563eb", "LOG", "B2_LOG_BTN"));
    if (has("DFPLAYER")) {
      add("DFPLAYER", M.buildDFPlayerMini(BB2, 52, "DFPLAYER"));
      add("SPEAKER", M.buildSpeaker(...loc("SPEAKER"), pins, "DFPLAYER"));
      attach(BB2, "DFPLAYER", M.buildResistor(BB2.getHoleLocal("e", 49), BB2.getHoleLocal("f", 49), ["brown", "black", "red", "gold"], "DFPLAYER"));
    }
    if (has("AT24C256")) {
      add("AT24C256", M.buildAT24C256(BB2, 36, "AT24C256"));
      attach(BB2, "AT24C256", ...[38, 39].map(col => M.buildResistor(
        BB2.getHoleLocal("i", col), BB2.getRailLocal("top+", col), ["yellow", "violet", "red", "gold"], "AT24C256", 5)));
    }
    if (has("PSU_5V")) {
      add("PSU_5V", M.buildPowerSupply(...loc("PSU_5V"), pins, "PSU_5V", "5 V LOGIC", "2 A min. · Regulated", "#e85454", "PSU_5V"));
      for (const bb of Object.values(boards)) add("PSU_5V", M.buildElectrolyticCap(bb.getRailWorld("top+", 4), bb.getRailWorld("top-", 4), "100µF", false, "PSU_5V"));
    }
    if (has("PSU_SERVO")) {
      add("PSU_SERVO", M.buildPowerSupply(...loc("PSU_SERVO"), pins, "PSU_SERVO", "5 V SERVO", "1 A min. · Common GND", "#a371ed", "PSU_SERVO"));
      add("PSU_SERVO", M.buildElectrolyticCap(BB2.getRailWorld("bot+", 56), BB2.getRailWorld("bot-", 56), "1000µF", true, "PSU_SERVO"));
    }

    S.batchStatic(modelGroup, movingTextures);
    return { boards, pins, anchors, setLcd: layout.setLcd, getLcd: layout.getLcd };
  }

  window.ParkingHardware = { electronics, firstColumn, dividerColumns, pullUpColumns };
})();
