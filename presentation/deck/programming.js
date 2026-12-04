(() => {
  const assets = new URL("../assets/tanta-burners/", document.currentScript.src);
  const asset = name => new URL(name, assets).href;
  const title = "Programming the PICs with Tanta Burners";
  const configWord = "0x3F72";
  const version = "v1.1.0";
  const fuseSettings = ["HS oscillator", "WDT off", "PWRTE on", "BOR on", "LVP off"];
  const firstFlash = "Use ZIF for the first flash. Use ICSP for later updates on the breadboard.";
  const steps = [
    {
      id: "searching", title: "Connect the K150",
      description: "Open Tanta Burners and plug the K150 directly into USB. The app scans for the programmer and selects its port when it confirms a single K150.",
      alt: "The Programmer panel shows Searching for K150."
    },
    {
      id: "connected", title: "Select and seat the PIC",
      description: "Under Target chip, select 16F877A and Socket → ZIF. Unplug USB and disconnect any ICSP cable before seating the chip, with pin 1 at the lever end. Lock the lever, reconnect USB, and wait for K150 (P18A).",
      alt: "The app confirms a K150 (P18A) connection and marks pin 1 beside the lever in the 16F877A socket diagram."
    },
    {
      id: "hex", title: "Choose the board’s HEX",
      description: "Use Choose HEX to load board1.hex for PIC1 or board2.hex for PIC2. Use the corresponding XC8 production build and check its Configuration field for 0x3F72 before writing.",
      alt: "The Firmware image panel lists the simulation’s servo-test HEX file and its decoded configuration."
    },
    {
      id: "programming", title: "Run Program + Verify",
      description: "Click Program + Verify and leave USB and the chip in place. The app checks the device ID, erases and writes the chip, then verifies memory and reads back the configuration bits.",
      alt: "The Chip operations timeline shows that the app is writing program memory."
    },
    {
      id: "success", title: "Confirm the readback",
      description: "Wait for the status to confirm that ROM, EEPROM and the implemented configuration bits passed verification. Label the programmed PIC by board and repeat with the other HEX.",
      alt: "The timeline is complete and the status confirms successful memory and configuration verification."
    },
    {
      id: "error", title: "Troubleshoot a device ID error",
      description: "If the device ID check fails, unplug USB. Check the selected part, pin 1 orientation, seating and ZIF lock before reconnecting and retrying.",
      alt: "The log shows a failed device ID check and points to the chip and ZIF position."
    }
  ];
  const icspSteps = [
    {
      id: "icsp", title: "Wire the breadboard",
      description: "Unplug K150 USB, turn off board 5 V, and unplug servo power before wiring. Follow the K150 silkscreen because header order varies by revision."
    },
    {
      id: "checks", title: "Check the ICSP setup",
      description: "Connect K150 USB, then select 16F877A and Socket → ICSP (on board) under Target chip. Tick all five checks in Tanta Burners to enable Program and Erase."
    },
    {
      id: "programming", title: "Load the HEX and verify",
      description: "Load board1.hex for PIC1 or board2.hex for PIC2. Check the Configuration field for 0x3F72, then click Program + Verify and wait for the memory and configuration readback."
    },
    {
      id: "restore", title: "Reconnect the pull-up",
      description: "After a successful write, Tanta Burners reminds you to reconnect the pull-up. Unplug K150 USB and remove the ICSP leads before reconnecting the 10 kΩ to +5 V and restoring board power."
    }
  ];
  const modes = [
    { id: "zif", label: "ZIF", steps },
    { id: "icsp", label: "ICSP (on board)", steps: icspSteps }
  ];
  const connections = [
    ["VPP", "MCLR · pin 1"],
    ["VDD", "VDD · pins 11 and 32"],
    ["GND", "VSS · pins 12 and 31"],
    ["PGD", "RB7 · pin 40"],
    ["PGC", "RB6 · pin 39"],
    ["PGM/NC", "Leave open"]
  ];
  const checks = [
    "ICSP leads are shorter than about 15 cm and wired as shown.",
    "The K150 ZIF socket is empty.",
    "Board 5 V is off and servo power is unplugged. The K150 powers the PIC.",
    "The +5 V end of the 10 kΩ MCLR pull-up is disconnected.",
    "RB6 and RB7 are free of other connections."
  ];
  const icspWarning = "Unplug the 10 kΩ MCLR pull-up from +5 V before programming. Plug it back in after disconnecting the K150 and before powering the board.";

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function button(className, text, action) {
    const element = node("button", className, text);
    element.type = "button";
    element.addEventListener("click", action);
    return element;
  }

  function wiringTable() {
    const table = node("table", "programming-wiring");
    const heading = table.createTHead().insertRow();
    for (const label of ["K150 header", "PIC16F877A"]) {
      const cell = node("th", "", label);
      cell.scope = "col";
      heading.append(cell);
    }
    const body = table.createTBody();
    for (const connection of connections) {
      const row = body.insertRow();
      for (const label of connection) row.insertCell().textContent = label;
    }
    return table;
  }

  function checklist() {
    const list = node("ul", "programming-checklist");
    for (const check of checks) list.append(node("li", "", check));
    return list;
  }

  function printIcsp(host) {
    const list = node("ol");
    for (const { title, description } of icspSteps) {
      const item = node("li");
      item.append(node("strong", "", title), ` · ${description}`);
      list.append(item);
    }
    host.append(node("h4", "", "ICSP (on board)"), list,
      node("p", "programming-warning", icspWarning), wiringTable(),
      node("h5", "", "Before Program or Erase"), checklist());
  }

  class Walkthrough {
    constructor(host, sidebar) {
      this.host = host;
      const figure = node("figure", "programming-carousel");
      figure.setAttribute("aria-label", "Tanta Burners screenshots");
      const media = node("div", "programming-media");
      this.image = node("img", "programming-shot");
      this.image.width = 1440;
      this.image.height = 900;
      this.video = node("video", "programming-video");
      this.video.controls = true;
      this.video.playsInline = true;
      this.video.preload = "metadata";
      this.video.hidden = true;
      this.video.setAttribute("aria-label", "Tanta Burners programming simulation video");
      this.video.addEventListener("ended", () => this.stopDemo());
      media.append(this.image, this.video);

      const toolbar = node("div", "programming-toolbar");
      this.previous = button("", "← Previous step", () => this.move(-1));
      this.next = button("", "Next step →", () => this.move(1));
      this.demo = button("programming-demo", "Play demo", () => this.toggleDemo());
      this.demo.setAttribute("aria-pressed", "false");
      this.count = node("span", "programming-count");
      toolbar.append(this.previous, this.count, this.next, this.demo);
      this.caption = node("figcaption", "programming-caption");
      figure.append(media, toolbar, this.caption);
      host.append(figure);

      const heading = node("div", "programming-heading");
      const icon = node("img", "programming-icon");
      icon.src = asset("tanta-burners-512.png");
      icon.alt = "";
      icon.width = icon.height = 36;
      heading.append(icon, node("h3", "", `Tanta Burners ${version}`));
      const tabs = node("div", "programming-tabs");
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "Programmer socket");
      this.panel = node("div", "programming-panel");
      this.panel.id = `${host.id}-panel`;
      this.panel.setAttribute("role", "tabpanel");
      this.tabs = modes.map((mode, index) => {
        const tab = button("programming-tab", mode.label, () => this.selectMode(index));
        tab.id = `${host.id}-tab-${mode.id}`;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", this.panel.id);
        tabs.append(tab);
        return tab;
      });
      tabs.addEventListener("keydown", event => {
        const indexByKey = { ArrowLeft: 1 - this.modeIndex, ArrowRight: 1 - this.modeIndex, Home: 0, End: 1 };
        if (!Object.hasOwn(indexByKey, event.key)) return;
        event.preventDefault();
        const index = indexByKey[event.key];
        this.selectMode(index);
        this.tabs[index].focus();
      });
      this.stepList = node("ol", "programming-steps");
      this.instruction = node("p", "programming-instruction");
      this.instruction.setAttribute("aria-live", "polite");
      this.warning = node("p", "programming-warning", icspWarning);
      this.wiring = wiringTable();
      this.checks = checklist();
      this.panel.append(this.stepList, this.instruction, this.warning, this.wiring, this.checks);
      this.config = node("div", "programming-config");
      const fuses = node("ul", "programming-fuses");
      for (const setting of fuseSettings) fuses.append(node("li", "", setting));
      this.config.append(node("p", "programming-config-label", "Required Smart Parking configuration"),
        node("code", "programming-word", configWord), fuses);
      const downloads = node("div", "programming-downloads");
      downloads.setAttribute("role", "group");
      downloads.setAttribute("aria-label", "Tanta Burners downloads");
      const release = "https://github.com/elsamadony345/tanta-burners/releases/latest/download/";
      for (const [platform, filename, glyph] of [
        ["Windows", "Tanta-Burners-win64.zip", "M2 4.5l8.5-1.2v8H2zm10-1.4L22 1.7v9.6H12zM2 12.8h8.5v8L2 19.5zm10 0h10v9.5l-10-1.4z"],
        ["Mac", "Tanta-Burners-macOS.zip", "M17.1 12.4a4.6 4.6 0 0 1 2.2-3.9 4.8 4.8 0 0 0-3.8-2c-1.6-.2-3 1-3.8 1-.8 0-2-1-3.3-1A4.9 4.9 0 0 0 4.3 9c-1.8 3.1-.5 7.7 1.2 10.2.8 1.2 1.8 2.5 3.1 2.4 1.2 0 1.7-.8 3.3-.8s2 .8 3.3.8 2.2-1.2 3-2.4a10.8 10.8 0 0 0 1.4-2.9 4.4 4.4 0 0 1-2.5-3.9zM14.5 4.9a4.6 4.6 0 0 0 1.1-3.3 4.8 4.8 0 0 0-3.1 1.6 4.4 4.4 0 0 0-1.1 3.2 4 4 0 0 0 3.1-1.5z"]
      ]) {
        const link = node("a", "programming-download", `Download for ${platform}`);
        link.href = release + filename;
        link.target = "_blank";
        link.rel = "noopener";
        const svgNS = "http://www.w3.org/2000/svg";
        const symbol = document.createElementNS(svgNS, "svg");
        symbol.setAttribute("viewBox", "0 0 24 24");
        symbol.setAttribute("aria-hidden", "true");
        symbol.setAttribute("focusable", "false");
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", glyph);
        symbol.append(path);
        link.prepend(symbol);
        downloads.append(link);
      }
      sidebar.append(heading, downloads, tabs, node("p", "programming-flow", firstFlash), this.panel, this.config);

      this.selectMode(0);
      this.themeObserver = new MutationObserver(() => this.updateImage());
      this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }

    updateImage() {
      const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      const shot = this.mode.id === "icsp" ? "icsp" : this.mode.steps[this.index].id;
      this.image.src = asset(`${theme}-${shot}.png`);
      this.video.poster = this.image.src;
    }

    selectMode(index) {
      if (this.modeIndex === index) return;
      this.modeIndex = index;
      this.mode = modes[index];
      this.host.dataset.mode = this.mode.id;
      this.panel.dataset.mode = this.mode.id;
      this.panel.setAttribute("aria-labelledby", this.tabs[index].id);
      this.tabs.forEach((tab, i) => {
        tab.setAttribute("aria-selected", String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
      });
      this.stepList.replaceChildren();
      this.stepButtons = this.mode.steps.map((step, stepIndex) => {
        const item = node("li");
        const control = button("programming-step", "", () => this.select(stepIndex));
        const number = node("span", "programming-step-number", String(stepIndex + 1));
        number.setAttribute("aria-hidden", "true");
        control.append(number, node("span", "", step.title));
        item.append(control);
        this.stepList.append(item);
        return control;
      });
      this.select(0);
    }

    select(index) {
      this.stopDemo();
      this.index = index;
      const step = this.mode.steps[index];
      const isIcsp = this.mode.id === "icsp";
      this.host.dataset.step = step.id;
      this.image.alt = isIcsp
        ? "Tanta Burners in ICSP mode, showing the K150 wiring diagram and five preflight checks."
        : step.alt;
      this.updateImage();
      this.updateCaption();
      this.instruction.textContent = step.description;
      this.warning.hidden = !isIcsp;
      this.wiring.hidden = step.id !== "icsp";
      this.checks.hidden = step.id !== "checks";
      this.config.hidden = isIcsp && step.id !== "programming";
      this.count.textContent = `${index + 1} / ${this.mode.steps.length}`;
      this.previous.disabled = index === 0;
      this.next.disabled = index === this.mode.steps.length - 1;
      this.stepButtons.forEach((button, i) => {
        if (index === i) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      });
    }

    move(delta) {
      const index = this.index + delta;
      if (index < 0 || index >= this.mode.steps.length) return false;
      this.select(index);
      return true;
    }

    updateCaption() {
      this.caption.textContent = this.mode.id === "icsp" && this.video.hidden
        ? "ICSP setup in Tanta Burners. The demo shows the ZIF workflow."
        : "ZIF simulation uses a servo-test HEX with configuration 0x2F4A.";
    }

    toggleDemo() {
      if (!this.video.hidden) {
        this.stopDemo();
        return;
      }
      if (!this.video.src) this.video.src = asset("demo-program.webm");
      this.video.hidden = false;
      this.image.hidden = true;
      this.demo.textContent = "Back to screenshots";
      this.demo.setAttribute("aria-pressed", "true");
      this.updateCaption();
      this.video.play().catch(() => {});
    }

    stopDemo() {
      if (this.video.hidden) return;
      this.video.pause();
      this.video.currentTime = 0;
      this.video.hidden = true;
      this.image.hidden = false;
      this.demo.textContent = "Play demo";
      this.demo.setAttribute("aria-pressed", "false");
      this.updateCaption();
    }

    dispose() {
      this.stopDemo();
      this.themeObserver.disconnect();
      this.host.replaceChildren();
    }
  }

  window.ParkingProgramming = { Walkthrough, title, steps, configWord, fuseSettings, firstFlash, printIcsp };
})();
