(() => {
  const assets = new URL("../assets/tanta-burners/", document.currentScript.src);
  const asset = name => new URL(name, assets).href;
  const title = "Programming the PICs with Tanta Burners";
  const configWord = "0x3F72";
  const fuseSettings = ["HS oscillator", "WDT off", "PWRTE on", "BOR on", "LVP off"];
  const steps = [
    {
      id: "searching", title: "Connect the K150",
      description: "Open Tanta Burners and plug the K150 directly into USB. The app scans for the programmer and selects its port when it confirms a single K150.",
      alt: "The Programmer panel shows Searching for K150."
    },
    {
      id: "connected", title: "Select and seat the PIC",
      description: "Select 16F877A. Unplug USB and disconnect any ICSP cable before seating the chip in the ZIF socket, with pin 1 at the lever end. Lock the lever, reconnect USB, and wait for K150 (P18A).",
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
      const caption = node("figcaption", "programming-caption",
        "Simulation captures use a servo-test HEX with configuration 0x2F4A.");
      figure.append(media, toolbar, caption);
      host.append(figure);

      const heading = node("div", "programming-heading");
      const icon = node("img", "programming-icon");
      icon.src = asset("tanta-burners-512.png");
      icon.alt = "";
      icon.width = icon.height = 36;
      heading.append(icon, node("h3", "", "Programming steps"));
      const stepList = node("ol", "programming-steps");
      this.stepButtons = steps.map((step, index) => {
        const item = node("li");
        const control = button("programming-step", "", () => this.select(index));
        const number = node("span", "programming-step-number", String(index + 1));
        number.setAttribute("aria-hidden", "true");
        control.append(number, node("span", "", step.title));
        item.append(control);
        stepList.append(item);
        return control;
      });
      this.instruction = node("p", "programming-instruction");
      this.instruction.setAttribute("aria-live", "polite");
      const config = node("div", "programming-config");
      const fuses = node("ul", "programming-fuses");
      for (const setting of fuseSettings) fuses.append(node("li", "", setting));
      config.append(node("p", "programming-config-label", "Required Smart Parking configuration"),
        node("code", "programming-word", configWord), fuses);
      const download = node("a", "datasheet", "Download Tanta Burners");
      download.href = "https://github.com/elsamadony345/tanta-burners/releases/latest";
      download.target = "_blank";
      download.rel = "noopener";
      sidebar.append(heading, stepList, this.instruction, config, download);

      this.select(0);
      this.themeObserver = new MutationObserver(() => this.updateImage());
      this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }

    updateImage() {
      const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      this.image.src = asset(`${theme}-${steps[this.index].id}.png`);
      this.video.poster = this.image.src;
    }

    select(index) {
      this.stopDemo();
      this.index = index;
      const step = steps[index];
      this.host.dataset.step = step.id;
      this.image.alt = step.alt;
      this.updateImage();
      this.instruction.textContent = step.description;
      this.count.textContent = `${index + 1} / ${steps.length}`;
      this.previous.disabled = index === 0;
      this.next.disabled = index === steps.length - 1;
      this.stepButtons.forEach((button, i) => {
        if (index === i) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      });
    }

    move(delta) {
      const index = this.index + delta;
      if (index < 0 || index >= steps.length) return false;
      this.select(index);
      return true;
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
    }

    dispose() {
      this.stopDemo();
      this.themeObserver.disconnect();
      this.host.replaceChildren();
    }
  }

  window.ParkingProgramming = { Walkthrough, title, steps, configWord, fuseSettings };
})();
