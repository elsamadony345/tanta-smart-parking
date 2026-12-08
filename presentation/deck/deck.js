(() => {
  const { slides } = ParkingDeck;
  const $ = id => document.getElementById(id);
  const stage = $("slide"), details = $("details"), dialog = $("slide-index");
  const phaseList = slides.filter(slide => slide.kind === "journey");
  const chapterNames = { system: "System", journey: "Car journey", hardware: "Hardware" };
  const byID = new Map(slides.map((slide, i) => [slide.id, i]));
  const pad = n => String(n).padStart(2, "0");
  const audio = new Audio();
  audio.preload = "metadata";
  let current = -1;
  let viewer, garage, wiring, wiringModel, programmer, traceTable, traceNote, sceneStatus, lcdLines, statValues, soundLine, clipButton, reasonLine;
  let mode = "3d", journeyMode = "3d", power = false, pinnedWire = null, hoveredWire = null, framedWire = null;
  let modelUnavailable = false, garageUnavailable = false;
  let pendingClip = false;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function line(text, className = "detail-copy") {
    return el("p", className, text);
  }

  function assumption(message) {
    const p = el("p", "assumption");
    p.append(el("b", "", "ASSUMPTION"), " ", message);
    return p;
  }

  const journeyFunctions = {
    idle: ["Spots_Update()", "countFree()", "LCD_ShowNormalStatus()"],
    arrive: ["Sonar_ReadMM()", "Sonar_Update()", "LCD_ShowScanPrompt()"],
    authenticate: ["fp_identify()", "User_FindByFinger()", "RFID_ReadCard()", "User_FindByCard()"],
    transmit: ["Link_SendAuth()", "Link_RxIsr()", "Link_Poll()"],
    welcome: ["entry_open()", "LCD_ShowWelcome()", "DF_PlayTrack()", "Log_Write()"],
    pass: ["Sonar_Update()", "arm()", "entry_close()"],
    park: ["Spots_Update()", "countFree()", "LCD_ShowNormalStatus()"],
    "exit-scan": ["update_gate()", "fp_identify()", "User_FindByFinger()", "Link_SendAuth()"],
    goodbye: ["exit_open()", "LCD_ShowCarExiting()", "DF_PlayTrack()", "exit_close()"],
    denied: ["on_link()", "LCD_ShowDenied()", "hold_message()"],
    "lot-full": ["freeAvailable()", "LCD_ShowParkingFull()", "DF_PlayTrack()", "Log_Write()"]
  };

  const datasheets = {
    rc522: ["03 - RC522 RFID/MFRC522 - NXP Datasheet.pdf", "NXP MFRC522"],
    r307: ["04 - R307 Fingerprint/R307 Fingerprint Module User Manual v1.2 - Hangzhou Grow.pdf", "Grow R307"],
    lcd: ["09 - LCD 16x2 (HD44780)/1602A 16x2 LCD Module - TC1602A Datasheet (Adafruit).pdf", "TC1602A pinout"],
    audio: ["10 - DFPlayer Mini/DFPlayer Mini Manual - DFRobot DFR0299.pdf", "DFRobot DFR0299"],
    eeprom: ["05 - AT24C256 EEPROM/AT24C256C - Microchip Datasheet (DS20006042).pdf", "Microchip AT24C256C"],
    sonar: ["06 - HC-SR04 Ultrasonic/HC-SR04 - Datasheet (ElecFreaks, via SparkFun).pdf", "ElecFreaks HC-SR04"],
    slots: ["07 - FC-51 IR Sensor/FC-51 - Module Guide (Italian).pdf", "FC-51 module guide"],
    servos: ["08 - SG90 Servo/SG90 - Datasheet (TowerPro).pdf", "TowerPro SG90"],
    shifter: ["assets/bss138.pdf", "onsemi BSS138"],
    pic1: ["01 - PIC16F877A (MCU)/PIC16F87XA (PIC16F877A) - Datasheet (DS39582C).pdf", "Microchip PIC16F877A"],
    pic2: ["01 - PIC16F877A (MCU)/PIC16F87XA (PIC16F877A) - Datasheet (DS39582C).pdf", "Microchip PIC16F877A"]
  };

  function sourceBlock(slide) {
    const src = ParkingSource[slide.source];
    const block = el("section", "source-block");
    const link = el("a", "source-file", `${src.file}:${src.line}`);
    link.href = `https://github.com/elsamadony345/tanta-smart-parking/blob/4d32515710ed0c91465fd0205d64fe79e28dc338/SmartParking-XC8/${src.file}#L${src.line}`;
    link.target = "_blank";
    link.rel = "noopener";
    const pre = el("pre", "code");
    pre.append(el("code", "", src.code));
    block.append(el("h2", "detail-head", `Firmware / ${src.symbol}()`), link, pre);
    return block;
  }

  function systemDetails() {
    details.append(el("h2", "detail-head", "Installed electronics"));
    for (const [title, copy] of [
      ["PIC1 · Authentication", "R307 fingerprints use IDs 1–8. RC522 guest cards use IDs 9–12. Two BSS138 breakouts translate all seven SPI, reset and UART signals between PIC1 at 5 V and the readers at 3.3 V. RFID detection is still open on the bench."],
      ["PIC2 · Parking control", "Counts eight bays and operates both gates. The LCD shows the user’s name or Guest 1–4. The speaker plays tracks 0011–0018 for fingerprint users and 0001 for guests. AT24C256 detection is still open on the bench."]
    ]) {
      const board = el("div", "board-card");
      board.append(el("strong", "", title), line(copy));
      details.append(board);
    }
    const link = el("div", "system-link");
    link.append(el("strong", "", "PIC1 RD7 → PIC2 RC7/RX"), el("span", "", "9600 baud · 8N1 · Common GND"));
    details.append(link, line("The full Parking-final-v4 test passed in SimulIDE. The model uses the nine assembled CAD parts. The wiring view labels the PIC pins."),
      assumption("Illustrative breadboard mounting. The project CAD is shown in millimetres."));
    const start = el("a", "panel-action", "Start the car journey →");
    start.href = "#idle";
    details.append(start);
  }

  function journeyDetails(slide) {
    details.append(el("h2", "detail-head", slide.phase));
    const stats = el("div", "stats");
    statValues = ["Free to admit", "Occupied", "In transit"].map(key => {
      const item = el("div", "stat");
      const value = el("strong");
      item.append(value, el("span", "", key));
      stats.append(item);
      return value;
    });
    const lcd = el("div", "lcd-block");
    const readout = el("div", "lcd-screen");
    readout.setAttribute("role", "img");
    lcdLines = [el("span"), el("span")];
    readout.append(...lcdLines);
    const speaker = el("div", "audio-status");
    speaker.id = "audio-status";
    const wave = el("span", "sound-icon");
    wave.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 5; i++) wave.append(el("i"));
    soundLine = el("span");
    speaker.append(wave, soundLine);
    reasonLine = el("p", "capacity-reason");
    lcd.append(el("h2", "detail-head", "Live LCD / 16 × 2"), readout, stats, reasonLine);
    if (slide.track) lcd.append(speaker);
    clipButton = null;
    if (slide.track) {
      clipButton = el("button", "clip-button", "Play demo clip");
      clipButton.type = "button";
      clipButton.addEventListener("click", () => {
        if (!audio.paused || pendingClip) stopAudio();
        else playAudio(slide);
      });
      speaker.append(clipButton);
      lcd.append(assumption("The browser uses a synthesized demo clip for this track."));
    }
    if (slide.id === "idle") lcd.append(assumption("Example occupancy and software-clock time."));
    const functions = el("p", "function-list", journeyFunctions[slide.id].join(" · "));
    details.append(lcd);
    wiringDetails();
    const more = el("details", "journey-more");
    more.append(el("summary", "", "Firmware and timing"), line(slide.description), line(slide.detail), sourceBlock(slide), functions);
    details.append(more);
  }

  function hardwareDetails(slide) {
    details.append(el("h2", "detail-head", "What it does"), line(slide.description));
    const specs = el("div", "specs");
    slide.specs.forEach(spec => specs.append(el("span", "", spec)));
    details.append(specs);
    if (slide.id === "pic1" || slide.id === "pic2") {
      const link = el("a", "datasheet", "Program the PICs with Tanta Burners →");
      link.href = "#programming-pics";
      details.append(link);
    }
    wiringDetails();
    if (slide.note) details.append(line(slide.note, "mini"));
    if (slide.assumption) details.append(assumption(slide.assumption));
    details.append(sourceBlock(slide));
    if (datasheets[slide.id]) {
      const [file, title] = datasheets[slide.id];
      const a = el("a", "datasheet", `${title} ↗`);
      a.href = encodeURI(slide.id === "shifter" ? file : `../datasheets/${file}`);
      a.target = "_blank";
      a.rel = "noopener";
      details.append(a);
    }
  }

  function wiringDetails() {
    if (!wiring.layout.traces.length) {
      details.append(line("Show power reveals the short taps from each supply or load to its rail.", "wire-note"));
      return;
    }
    details.append(el("h2", "detail-head", "Trace a wire"));
    const table = el("table", "trace-table");
    table.setAttribute("aria-label", "Wire legend");
    const row = table.createTHead().insertRow();
    for (const key of ["#", "Trace start", "Trace end"]) row.append(el("th", "", key));
    traceTable = table.createTBody();
    for (const wire of wiring.layout.traces) {
      const item = traceTable.insertRow();
      item.dataset.trace = wire.number;
      item.style.setProperty("--wire", wire.color);
      const badge = el("button", "legend-badge", wire.number);
      badge.type = "button";
      badge.setAttribute("aria-label", `Trace wire ${wire.number}, ${ParkingWiring.source(wire)}`);
      badge.setAttribute("aria-pressed", "false");
      item.insertCell().append(badge);
      const start = item.insertCell();
      start.textContent = ParkingWiring.source(wire);
      if (wire.shift) start.append(el("small", "legend-channel", wire.via));
      item.insertCell().textContent = ParkingWiring.destination(wire);
      item.addEventListener("pointerenter", () => trace("hover", wire.number));
      item.addEventListener("pointerleave", () => trace("hover", null));
      item.addEventListener("click", () => trace("select", wire.number));
    }
    traceNote = el("p", "wire-note");
    traceNote.setAttribute("aria-live", "polite");
    details.append(table, traceNote);
    updateTrace();
  }

  function updateTrace() {
    const number = hoveredWire ?? pinnedWire;
    wiring?.focus(number);
    wiringModel?.focus(number);
    for (const tag of $("wire-model-canvas").querySelectorAll("button[data-trace]")) {
      tag.setAttribute("aria-pressed", String(Number(tag.dataset.trace) === pinnedWire));
    }
    $("focus-wire").hidden = !wiringModel || !pinnedWire;
    if (!traceTable) return;
    for (const item of traceTable.rows) {
      const active = Number(item.dataset.trace) === number;
      item.classList.toggle("is-traced", active);
      item.querySelector("button").setAttribute("aria-pressed", String(Number(item.dataset.trace) === pinnedWire));
    }
    traceTable.classList.toggle("has-trace", Boolean(number));
    const wire = wiring.layout.traces.find(entry => entry.number === number);
    traceNote.textContent = wire ? [
      `${wire.number} · ${ParkingWiring.source(wire)} → ${ParkingWiring.destination(wire)}`,
      wire.via === "—" ? "" : wire.via,
      wire.note
    ].filter(Boolean).join(" · ") : "Hover to trace. Click to pin. Esc clears.";
  }

  function frameWire(number) {
    wiring.frame(number);
    wiringModel?.frame(number);
  }

  function trace(action, number) {
    if (action === "hover") hoveredWire = number;
    if (action === "select") {
      pinnedWire = pinnedWire === number ? null : number;
      hoveredWire = pinnedWire;
      if (framedWire && framedWire !== pinnedWire) {
        framedWire = null;
        frameWire(null);
      }
    }
    if (action === "clear") {
      hoveredWire = pinnedWire = framedWire = null;
      frameWire(null);
    }
    updateTrace();
  }

  function wiringControls() {
    if (!wiring) return;
    const hardware = slides[current].kind === "hardware";
    stage.dataset.wiring = mode;
    $("wire-model").hidden = !hardware || mode === "2d";
    $("wire-diagram").hidden = hardware && mode === "3d";
    $("wiring-3d").textContent = hardware ? "3D model" : "Wiring overview";
    $("wiring-split").hidden = !hardware;
    if (!$("wire-model").hidden && !wiringModel && !modelUnavailable) {
      try {
        wiringModel = new ParkingWiringModel($("wire-model-canvas"), slides[current].id, wiring.layout.traces, trace);
        wiringModel.setTheme(document.documentElement.dataset.theme === "light");
        wiringModel.frame(framedWire);
      } catch (error) {
        modelUnavailable = true;
        $("wire-model-error").hidden = false;
        if (new URLSearchParams(location.search).has("verify")) throw error;
      }
    }
    wiringModel?.setPower(power);
    wiring.render(hardware || mode === "2d", power);
    wiring.frame(framedWire);
    updateTrace();
    for (const option of ["3d", "2d", "split"]) {
      $(`wiring-${option}`).setAttribute("aria-pressed", String(mode === option));
    }
    $("power-toggle").setAttribute("aria-pressed", String(power));
    $("power-toggle").textContent = power ? "Hide power" : "Show power";
    $("next-wire").hidden = !wiring.layout.traces.length;
    $("scene-caption").textContent = hardware && mode !== "2d"
      ? "Drag to rotate · Scroll to zoom · Right-drag to pan" : slides[current].caption;
    $("servo-rail").hidden = !wiring.layout.modules.some(tile => tile.power.includes("servo")) &&
      !wiring.layout.power?.some(([, , rails]) => rails.includes("servo"));
  }

  function applyStatus(state) {
    if (!state || !lcdLines) return;
    if (sceneStatus && sceneStatus.lcd.join("|") === state.lcd.join("|") &&
        sceneStatus.occupied === state.occupied && sceneStatus.transit === state.transit &&
        sceneStatus.reason === state.reason && sceneStatus.highlight === state.highlight) return;
    sceneStatus = state;
    [state.available, state.occupied, state.transit].forEach((n, i) => {
      if (statValues[i].textContent === pad(n)) return;
      if (statValues[i].textContent && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        statValues[i].animate([{ opacity: .5 }, { opacity: 1 }], { duration: 430 });
      }
      statValues[i].textContent = pad(n);
    });
    state.lcd.forEach((row, i) => {
      const display = row.slice(0, 16).padEnd(16, " ");
      if (state.highlight && row.startsWith("FREE:")) {
        lcdLines[i].replaceChildren(display.slice(0, 6), el("mark", "", display.slice(6, 8)), display.slice(8));
      } else if (state.highlight && i === 0 && !state.available) {
        lcdLines[i].replaceChildren(el("mark", "", display));
      } else {
        lcdLines[i].textContent = display;
      }
    });
    const readout = lcdLines[0].parentElement;
    readout.setAttribute("aria-label", "LCD reads " + state.lcd.join(", "));
    reasonLine.textContent = state.reason;
    displayAudio();
  }

  function displayAudio() {
    if (!soundLine) return;
    const track = slides[current]?.track;
    const playing = Boolean(track && !audio.paused && !audio.ended);
    soundLine.parentElement.dataset.active = String(playing);
    soundLine.replaceChildren(track ? el("b", "", `Track ${track[0]}`) : el("b", "", "Speaker idle"));
    if (track) soundLine.append(` · ${track[1]}`);
    if (clipButton) clipButton.textContent = playing || pendingClip ? "Stop clip" : "Play clip";
  }

  function stopAudio() {
    audio.pause();
    pendingClip = false;
    displayAudio();
  }

  function playAudio(slide) {
    if (!slide?.track) return;
    const src = `assets/audio/${slide.track[0]}.mp3`;
    if (audio.getAttribute("src") !== src) audio.src = src;
    audio.currentTime = 0;
    pendingClip = true;
    displayAudio();
    audio.play().then(() => { pendingClip = false; displayAudio(); }, () => {
      pendingClip = false; displayAudio();
    });
  }

  for (const event of ["playing", "pause", "ended"]) audio.addEventListener(event, displayAudio);

  function setTheme(light) {
    document.documentElement.dataset.theme = light ? "light" : "dark";
    if (garage) ParkingScene.theme(garage.world, light);
    wiringModel?.setTheme(light);
    viewer?.invalidate();
    $("theme").textContent = light ? "Dark mode" : "Light mode";
    $("theme").setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
  }

  function loadGarage() {
    if (viewer || garageUnavailable) return;
    try {
      viewer = new ParkingScene.Viewer($("scene-host"), $("scene-labels"), {
        advance: () => wiring && (pinnedWire || hoveredWire) ? trace("clear") : advance(),
        status: applyStatus, inset: $("lcd-inset")
      });
      garage = new ParkingGarage(viewer.env);
      ParkingScene.theme(garage.world, document.documentElement.dataset.theme === "light");
    } catch (error) {
      viewer?.dispose();
      viewer = garage = null;
      garageUnavailable = true;
      $("scene-error").hidden = false;
      if (new URLSearchParams(location.search).has("verify")) throw error;
    }
  }

  function show(index, { write = true, gesture = false, force = false, finalBuild = false } = {}) {
    if (index < 0 || index >= slides.length || index === current && !force) return;
    stopAudio();
    const slide = slides[index];
    current = index;
    sceneStatus = lcdLines = soundLine = clipButton = null;
    if (write) history.pushState(null, "", "#" + slide.id);
    stage.dataset.kind = slide.kind;
    stage.dataset.slide = slide.id;
    $("position").value = `${pad(index + 1)} / ${pad(slides.length)}`;
    $("prev").disabled = index === 0;
    $("next").disabled = index === slides.length - 1;
    $("progress").style.width = `calc((100% - 56px) * ${(index + 1) / slides.length})`;
    $("eyebrow").textContent = slide.eyebrow || (slide.kind === "journey"
      ? `Car journey / ${pad(phaseList.indexOf(slide) + 1)} of ${phaseList.length}` : "Hardware and firmware");
    $("slide-title").innerHTML = slide.title;
    $("subtitle").textContent = slide.subtitle;
    $("scene-caption").textContent = slide.caption;
    $("heading-actions").replaceChildren();
    if (slide.action) {
      const a = el("a", "", slide.action[0] + " →");
      a.href = "#" + slide.action[1];
      $("heading-actions").append(a);
    }
    document.querySelectorAll(".topbar [data-section], #index-links a").forEach(a => {
      const active = a.dataset.section === slide.chapter || a.hash === "#" + slide.id;
      if (active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    const hasProgramming = slide.kind === "programming";
    const hasGarage = slide.kind !== "hardware" && !hasProgramming;
    const hasWiring = slide.id in ParkingWiring.views;
    $("scene-host").hidden = !hasGarage;
    $("wiring-host").hidden = !hasWiring;
    $("programming-host").hidden = !hasProgramming;
    programmer?.dispose();
    programmer = null;
    wiringModel?.dispose();
    wiringModel = null;
    modelUnavailable = false;
    $("wire-model-error").hidden = true;
    if (hasGarage) {
      loadGarage();
    } else if (viewer) {
      ParkingScene.disposeTree(garage.scene);
      viewer.dispose();
      viewer = garage = null;
    }
    $("lcd-inset").hidden = !viewer || slide.kind !== "journey";
    $("wire-diagram").replaceChildren();
    wiring = null;
    traceTable = traceNote = null;
    pinnedWire = hoveredWire = framedWire = null;
    power = ["pic1", "pic2"].includes(slide.id);
    mode = hasGarage ? journeyMode : "3d";
    if (hasWiring) {
      wiring = new ParkingWiring.WiringView($("wire-diagram"), slide.id, trace);
      wiringControls();
    }
    details.replaceChildren();
    if (slide.kind === "journey") journeyDetails(slide);
    else if (slide.kind === "hardware") hardwareDetails(slide);
    else if (slide.kind === "system") systemDetails();
    else if (hasProgramming) {
      programmer = new ParkingProgramming.Walkthrough($("programming-host"), details);
      if (finalBuild) programmer.select(ParkingProgramming.steps.length - 1);
      const guide = el("a", "datasheet", "Build guide · Step 3 ↗");
      guide.href = "guide.html#programming-pics";
      details.append(guide);
    }
    details.scrollTop = 0;
    if (viewer) viewer.load(garage, slide);
    if (slide.kind === "journey") {
      applyStatus(ParkingDeck.journeyState(slide, viewer && !viewer.motion.matches ? 0 : Infinity));
    }
    $("replay").hidden = !viewer || slide.kind !== "journey" && slide.kind !== "system";
    $("reset-view").hidden = !viewer && !hasWiring;
    $("focus-wire").hidden = true;
    if (gesture && slide.track) playAudio(slide);
  }

  function indexLinks() {
    for (const [key, name] of Object.entries(chapterNames)) {
      const group = el("section");
      group.append(el("h3", "", name));
      slides.filter(slide => slide.chapter === key).forEach(slide => {
        const link = el("a", "", slide.title.replace(/<br>/g, " "));
        link.href = "#" + slide.id;
        group.append(link);
      });
      $("index-links").append(group);
    }
  }

  function advance(delta = 1, reveal = true) {
    if (reveal && programmer?.move(delta)) return;
    show(current + delta, { gesture: true, finalBuild: reveal && delta < 0 });
  }

  function fullscreen() {
    const body = document.documentElement;
    const request = body.requestFullscreen || body.webkitRequestFullscreen;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (document.fullscreenElement || document.webkitFullscreenElement) exit?.call(document)?.catch?.(() => {});
    else request?.call(body)?.catch?.(() => {});
  }

  function bindControls() {
    $("prev").addEventListener("click", () => advance(-1, false));
    $("next").addEventListener("click", () => advance(1, false));
    $("open-index").addEventListener("click", () => dialog.showModal());
    $("close-index").addEventListener("click", () => dialog.close());
    $("theme").addEventListener("click", () => setTheme(document.documentElement.dataset.theme !== "light"));
    $("fullscreen").addEventListener("click", fullscreen);
    $("replay").addEventListener("click", () => {
      viewer.restart();
      if (slides[current].track) playAudio(slides[current]);
    });
    $("reset-view").addEventListener("click", () => {
      if (viewer?.view) viewer.resetCamera();
      if (wiring) trace("clear");
    });
    for (const option of ["3d", "2d", "split"]) {
      $(`wiring-${option}`).addEventListener("click", () => {
        mode = option;
        if (slides[current].kind === "journey") journeyMode = mode;
        if (mode === "2d" && wiringModel) {
          wiringModel.dispose();
          wiringModel = null;
          hoveredWire = null;
        }
        wiringControls();
      });
    }
    $("power-toggle").addEventListener("click", () => { power = !power; wiringControls(); });
    $("focus-wire").addEventListener("click", () => {
      framedWire = pinnedWire;
      frameWire(framedWire);
    });
    $("next-wire").addEventListener("click", () => {
      const count = wiring.layout.traces.length;
      framedWire = ((pinnedWire ?? 0) % count) + 1;
      pinnedWire = framedWire;
      hoveredWire = null;
      frameWire(framedWire);
      updateTrace();
    });
    $("wire-diagram").addEventListener("click", event => {
      if (event.target === $("wire-diagram")) trace("clear");
    });
    window.addEventListener("hashchange", () => show(byID.get(location.hash.slice(1)) ?? 0, { write: false }));
    document.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target.closest('a[href^="#"]');
      if (link) {
        const index = byID.get(link.hash.slice(1));
        if (index !== undefined) {
          event.preventDefault();
          if (dialog.open) dialog.close();
          show(index, { gesture: true });
        }
      } else if (event.target.closest(".stage") && !event.target.closest("button, a, canvas, video, #wiring-host") &&
          !String(window.getSelection())) {
        if (wiring) trace("clear");
        else advance();
      } else if (wiring && !event.target.closest("button, a, [data-trace], #wiring-host, summary, canvas")) {
        trace("clear");
      }
    });
    document.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || dialog.open || event.defaultPrevented ||
          event.target.closest("input, select, textarea, video, [contenteditable]")) return;
      const key = event.key;
      if (key === "Escape" && wiring) {
        trace("clear");
        return;
      }
      if (key === " " && event.target.closest("button, a")) return;
      if (!["ArrowRight", "ArrowLeft", "PageDown", "PageUp", " ", "Home", "End", "f", "F"].includes(key)) return;
      event.preventDefault();
      if (key === "f" || key === "F") fullscreen();
      else if (key === "Home") show(0, { gesture: true });
      else if (key === "End") show(slides.length - 1, { gesture: true });
      else advance(key === "ArrowLeft" || key === "PageUp" ? -1 : 1);
    });
  }

  indexLinks();
  bindControls();
  setTheme(false);
  show(byID.get(location.hash.slice(1)) ?? 0, { write: false });

  // Deterministically capture a pose without changing the presentation's timings.
  if (new URLSearchParams(location.search).has("verify")) {
    window.ParkingVerification = {
      ids: slides.map(slide => slide.id),
      seek(seconds) {
        if (!viewer) return;
        if (viewer.frameId) cancelAnimationFrame(viewer.frameId);
        viewer.start = performance.now() - seconds * 1000;
        viewer.tweenDuration = 0;
        viewer.frame(performance.now());
        if (viewer.frameId) cancelAnimationFrame(viewer.frameId);
        viewer.frameId = 0;
      },
      modelLCD: () => garage.electronics.getLcd(),
      wiringModel: () => wiringModel,
      renderInfo: () => (viewer || wiringModel)?.renderer.info.render
    };
  }
})();
