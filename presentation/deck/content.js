(() => {
  const system = [
    {
      id: "title", kind: "cover", chapter: "system", eyebrow: "Tanta University / Embedded Systems",
      title: "Smart<br>Parking", subtitle: "From the first scan to the last open barrier.",
      caption: "Garage CAD / 1:64-scale cars", action: ["See the system", "overview"]
    },
    {
      id: "overview", kind: "system", chapter: "system", eyebrow: "System architecture",
      title: "Two PICs, one garage", subtitle: "Authentication at the kiosk. Decisions at the lanes.",
      caption: "Exploded assembly / Printed parts and electronics"
    }
  ];

  const journey = [
    {
      id: "idle", title: "Five bays are free", subtitle: "Eight sensors count parked cars before the first scan.",
      phase: "Lot ready", description: "PIC2 samples PORTD once every 20 ms. The stable FC-51 readings give three occupied bays and five free bays in this example.",
      detail: "Once per second the idle LCD refreshes the software clock and countFree() minus carsInTransit.",
      source: "idle", focus: "hall"
    },
    {
      id: "arrive", title: "A car reaches the kiosk", subtitle: "The entry sonar puts the lane into G_WAIT_AUTH.",
      phase: "Entry / Waiting for a scan", description: "HC-SR04 measures the distance below the entry portal. Two consecutive qualifying readings confirm a car is present.",
      detail: "The lane waits while the car stays under the sensor. The scan message holds for 3 seconds.",
      source: "arrive", lcd: ["ENTRY: scan card", "or fingerprint"], focus: "entry"
    },
    {
      id: "authenticate", title: "PIC1 recognises the driver", subtitle: "An enrolled finger identifies User 01 at both gates.",
      phase: "Kiosk / User 01", description: "The R307 searches its fingerprint templates. PIC1 verifies the returned slot is an enrolled fingerprint ID (1–8). The RC522 maps a stored card UID to a guest ID (9–12).",
      detail: "This run uses fingerprint ID 01. Each guest taps their own card for entry and exit.",
      source: "auth", lcd: ["ENTRY: scan card", "or fingerprint"], focus: "kiosk"
    },
    {
      id: "transmit", title: "The user ID crosses the link", subtitle: "PIC1 RD7 → PIC2 RC7/RX at 9600 baud, 8N1.",
      phase: "Link / AA 41 01 15", description: "PIC1 sends a four-byte MSG_AUTH frame. PIC2 validates it and checks the user’s saved side. A user outside takes entry and a user inside takes exit when that lane is waiting.",
      detail: "AA is the start byte, 41 is ‘A’, 01 is the user ID, and 15 is the XOR check. Both boards share ground.",
      source: "link", lcd: ["ENTRY: scan card", "or fingerprint"], focus: "link"
    },
    {
      id: "welcome", title: "Welcome, User 01", subtitle: "PIC2 admits the car, raises the arm and requests track 0011.",
      phase: "Entry / Authorised", description: "PIC2 opens the arm and shows the enrolled user’s name. Fingerprint IDs 1–8 get personal tracks 0011–0018. Guest 1–4 hear the generic welcome, 0001.",
      detail: "PIC2 logs ‘I’ and reserves one place while the car is in transit. Physical occupancy stays at three.",
      source: "welcome", lcd: ["WELCOME!", "User 01"], track: ["0011", "User 01 greeting"], focus: "welcome"
    },
    {
      id: "pass", title: "The car clears the arm", subtitle: "The entry barrier waits for the filtered sonar to clear.",
      phase: "Entry / G_OPEN → G_IDLE", description: "The arm stays up while sonar reports a car. After 1.5 seconds with no car reported, PIC2 closes the arm.",
      detail: "The greeting has expired. The 1-second idle refresh shows 04 while the car is still in transit.",
      source: "pass", focus: "inside"
    },
    {
      id: "park", title: "Bay 2 turns occupied", subtitle: "Its FC-51 pulls RD1 low. PIC2 counts one more parked car.",
      phase: "Hall / Bay 2 occupied", description: "Once the PORTD reading stays stable, the physical free count falls from five to four. PIC2 releases the transit reservation.",
      detail: "The idle LCD still shows 04 because the reservation already reduced the admission count. Any outstanding reservations expire 60 seconds after the last entry.",
      source: "park", focus: "bay"
    },
    {
      id: "exit-scan", title: "A freed bay and an exit scan", subtitle: "The spot clears as the car backs out. Exit sonar asks for a credential.",
      phase: "Exit / Waiting for a scan", description: "Bay 2 returns to free as the car leaves it. The exit HC-SR04 enters G_WAIT_AUTH when the car reaches the exit portal.",
      detail: "User 01 touches the R307. PIC1 sends the same ID again, and PIC2 selects the exit lane.",
      source: "exitScan", lcd: ["EXIT: scan card", "or fingerprint"], focus: "exit"
    },
    {
      id: "goodbye", title: "Goodbye, User 01", subtitle: "The exit arm opens and the queue requests track 0101.",
      phase: "Exit / Authorised", description: "PIC2 opens the exit arm, shows the user’s name, requests track 101, marks the user outside and logs ‘O’.",
      detail: "GOODBYE! holds for three seconds. The idle LCD returns to 05 because Bay 2 is free again.",
      source: "goodbye", lcd: ["GOODBYE!", "User 01"], track: ["0101", "Goodbye"], focus: "depart"
    },
    {
      id: "denied", title: "An unknown fingerprint is denied", subtitle: "The entry arm stays down and the available count stays at 05.",
      phase: "Alternative scan / Access denied", description: "PIC1 reports an unknown finger. PIC2 logs the denial and holds ACCESS DENIED for three seconds.",
      detail: "No entry was authorised, so no space is reserved. The normal idle screen returns when the message expires.",
      source: "denied", focus: "entry"
    },
    {
      id: "lot-full", title: "A full lot stays closed", subtitle: "With zero admission places, a recognised user still has to wait.",
      phase: "Alternative run / No free spaces", description: "PIC2 shows PARKING FULL!, requests track 0100 and logs ‘F’. The arm stays down and the lane stays in G_WAIT_AUTH.",
      detail: "Later, the final bay fills and the idle LCD switches to the full screen. The same message holds for three seconds when an authenticated entry is refused.",
      source: "full", lcd: ["PARKING FULL!", "NO FREE SPACES"], track: ["0100", "Lot full"], focus: "full"
    }
  ].map(slide => ({ ...slide, kind: "journey", chapter: "journey", caption: "Garage / Drag to orbit · Scroll to zoom" }));

  const modules = [
    ["rc522", "RC522 RFID reader", "PCB antenna → UID → PIC1", "Reads a 13.56 MHz guest card and looks up its UID in IDs 9–12. BSS138 #1 channels 3 and 4 carry MISO and RST. On #2, channels 1–3 carry SCK, MOSI and SDA/NSS.",
      ["3.3 V rail", "SPI · 312.5 kHz (Fosc/64)"], "rc522", "", "The RC522 reads guest cards on the real kiosk and in SimulIDE. IRQ is unused."],
    ["r307", "R307 fingerprint reader", "Optical image → template slot → PIC1", "Template slots 1–8 match fingerprint user IDs. R307 TXD (3) drives #1 LV1 toward PIC1 RC7/RX (26). PIC1 RC6/TX (25) drives #1 HV2 toward R307 RXD (4).",
      ["Pin 1: 5 V", "UART · 57,600 baud"], "r307", "", "Pin 2 is GND. Leave TOUCH (5) open and supply pin 6 at 3.3 V for touch detection. Check idle TXD near 3.3 V at LV1 and near 5 V at HV1."],
    ["lcd", "16×2 LCD + contrast pot", "Six PIC2 outputs drive the display in 4-bit mode", "The HD44780-compatible display holds two 16-character lines. The 10 kΩ pot sets V0 and the 220 Ω resistor feeds the backlight.",
      ["5 V", "HD44780 · 4-bit"], "lcd", "", "D0–D3 are unused. RW is tied to GND."],
    ["audio", "DFPlayer Mini + speaker", "PIC2 TX queues the requested voice track", "PIC2 sends 0011–0018 for named fingerprint users and 0001 for guests. The 4–8 Ω speaker connects across SPK_1 and SPK_2. PIC2 RC6/TX reaches DFPlayer RX through 1 kΩ.",
      ["5 V", "UART · 9600 baud"], "audio", "Speaker model and clip files are illustrative.", "Command 0x12 plays numbered files in /MP3. Track 0100 announces a full lot and 0101 says goodbye."],
    ["eeprom", "24C04 log memory", "PIC2 writes timestamped events over I²C", "Each 8-byte event fills half of one 16-byte page. The 512-byte circular log holds 64 records. PIC2’s internal EEPROM keeps the write index.",
      ["5 V", "I²C · 100 kHz · 0x50/0x51"], "eeprom", "", "PIC2 reads the log on hardware and in SimulIDE. Address bit 8 selects the 256-byte block. One word-address byte selects its offset. Both bus lines connect directly to PIC2 with 4.7 kΩ pull-ups to 5 V."],
    ["sonar", "HC-SR04 ×2", "One downward-looking rangefinder per lane", "PIC2 sends a 10 µs trigger and times ECHO with Timer0. It alternates lanes every 60 ms, so each sensor is sampled every 120 ms.",
      ["5 V", "40 kHz ultrasound"], "sonar", "", "Each working gate detects a car when its echo distance falls more than 15 mm below the empty-lane baseline."],
    ["slots", "FC-51 ×8", "Eight parking bays feed eight PORTD bits", "The LM393 modules report presence at each bay. Firmware treats OUT low as occupied and accepts a changed mask after three further matching 20 ms reads.",
      ["5 V", "Active-low digital in"], "slots", "", "All eight bay sensors report occupancy on the working garage."],
    ["servos", "SG90 ×2", "Independent barrier pulses from the Timer1 interrupt", "PIC2 drives entry on RC2 and exit on RC1. The servo rail has its own 5 V supply and shares ground with PIC2.",
      ["20 ms frame", "893 µs open / 1,693 µs closed"], "servos", "", "Both gates use the pulse widths calibrated on the physical garage."],
    ["shifter", "Two BSS138 level shifters", "Seven channels connect PIC1 to the readers", "On both breakouts, HV is logic 5 V, LV is AMS1117 3.3 V and both grounds are common. Each MOSFET passes a low in either direction. The onboard 10 kΩ pull-ups restore each released side to its local rail.",
      ["4 channels per module", "#2 HV4 / LV4 open"], "shifter", "", "The reader link works on hardware. The following rise times are design estimates. At 20 MHz, Fosc/64 gives 312.5 kHz SPI and a 1.6 µs half-cycle. With an assumed 20–50 pF load, the estimated 10–90% rise time is about 0.4–1.1 µs."],
    ["regulator", "AMS1117-3.3 regulator", "3.3 V for both LV headers, RC522 and R307 pin 6.", "The AMS1117 supplies both BSS138 LV headers and the RC522. The R307’s pin 6 supplies touch detection only. Its main supply on pin 1 is 5 V. The rails share ground.",
      ["5 V in", "3.3 V out"], "regulator", "Verify VIN, GND and VOUT on the installed module.", "With the PIC and modules out, the AMS1117 output should measure 3.2–3.4 V."],
    ["controls", "LEDs + push-buttons", "Board 1 manages credentials. Board 2 browses the log.", "Press ENROL or DELETE, then tap a guest card or present a fingerprint. The LCD prompts Card or finger. ENROL, DELETE and LOG each have a 10 kΩ pull-up to +5 V. Hold ENROL and DELETE for 3 s to clear all credentials and fingerprint templates.",
      ["5 V logic", "Active-low buttons"], "controls", "Switch package and breadboard placement are illustrative."],
    ["power", "Logic + servo supplies", "Two 5 V rails with a common return", "The shared 5 V rail sagged to about 4.1 V under servo load. A separate servo supply, common ground and 470–1000 µF at the servos stopped the PIC resets.",
      ["Logic ≥2 A", "Servos ≥1 A"], "power", "Supply ratings and breadboard placement are design targets."],
    ["pic1", "PIC1 minimum system", "20 MHz authentication controller in a DIP-40 package", "Wire both VDD/VSS pairs, decouple each with 100 nF, wire RESET from MCLR to GND, pull MCLR up with 10 kΩ, and fit the crystal and its two 22 pF loads.",
      ["5 V", "20 MHz · HS"], "pic1", "ICSP connector orientation and 830-point breadboard layout are illustrative."],
    ["pic2", "PIC2 minimum system", "20 MHz gate, display and parking controller", "PIC2 uses the same minimum system. Its hardware UART has RX for PIC1 and TX for DFPlayer. RB6 and RB7 remain available to ICSP.",
      ["5 V", "20 MHz · HS"], "pic2", "ICSP connector orientation and 830-point breadboard layout are illustrative."],
    ["link", "PIC1 → PIC2 UART link", "RD7 (30) → RC7/RX (26), with common GND", "The software UART on PIC1 sends the start byte, message type, argument and check byte. PIC2’s RX interrupt queues bytes for Link_Poll().",
      ["5 V logic", "9600 baud · 8N1"], "link", "Jumper lengths and routing bends are illustrative.", "Check = type XOR arg XOR 0x55."]
  ].map(([id, title, subtitle, description, specs, source, assumption, note]) => ({
    id, title, subtitle, description, specs, source, assumption, note, kind: "hardware", chapter: "hardware",
    caption: "Select a wire, terminal or legend row to trace it"
  }));

  const programming = {
    id: "programming-pics", kind: "programming", chapter: "hardware",
    eyebrow: "Build step 3 / Flash both PICs",
    title: "Programming the PICs with Tanta Burners",
    subtitle: "K150 USB programmer · PIC16F877A",
    caption: "Use ← and → to step through the walkthrough."
  };

  const closing = {
    id: "closing", kind: "cover", chapter: "system", eyebrow: "Tanta University / Embedded Systems",
    title: "Questions?", subtitle: "Two controllers. Eight bays. One complete parking cycle.",
    caption: "Garage CAD / 1:64-scale cars", action: ["Replay the car journey", "idle"]
  };

  const pad = number => String(number).padStart(2, "0");
  function idleRows(available) {
    return available ? ["SMART PARKING", `FREE: ${pad(available)}   14:32`] : ["PARKING FULL!", "NO FREE SPACES"];
  }

  function ramp(value) {
    const x = Math.max(0, Math.min(1, value));
    return x * x * (3 - 2 * x);
  }

  function journeyState(slide, t) {
    let occupied = 3, transit = 0, lcd, entry = 0, exit = 0, highlight = false;
    let reason = "Five IR bays are free and zero cars are in transit.";
    switch (slide.id) {
      case "arrive":
        if (t >= 2.15 && t < 5.15) lcd = slide.lcd;
        reason = "Sonar detects the car. Capacity changes only after admission.";
        break;
      case "authenticate":
      case "transmit":
        lcd = slide.lcd;
        reason = "The scan leaves bay occupancy and reservations unchanged.";
        break;
      case "welcome":
        transit = 1;
        entry = ramp(t / .73);
        if (t < 3) lcd = slide.lcd;
        highlight = t >= 3 && t < 3.8;
        reason = t < 3 ? "Entry reserves one place while WELCOME! holds for 3 s."
          : "The greeting clears. Five IR-free bays minus one reservation gives 04.";
        break;
      case "pass":
        transit = 1;
        entry = 1 - ramp((t - 3.12) / .66);
        reason = "One car is still in transit, so only four places can be offered.";
        break;
      case "park":
        occupied = t < 3.15 ? 3 : 4;
        transit = t < 3.15 ? 1 : 0;
        reason = transit ? "Bay 2 is still free. The approaching car has a reservation."
          : "Bay 2 fills and clears one reservation. The LCD stays at 04.";
        break;
      case "exit-scan":
        occupied = t < 1.04 ? 4 : 3;
        lcd = t < 2 ? idleRows(4) : t >= 4.72 ? slide.lcd : idleRows(5);
        highlight = t >= 2 && t < 2.8;
        reason = occupied === 4 ? "Bay 2 remains occupied until the car clears its sensor."
          : t < 2 ? "Bay 2 is free. The next 1 s LCD refresh will show 05."
            : "Bay 2 is free again. The exit scan adds no reservation.";
        break;
      case "goodbye":
        exit = ramp(t / .64) * (1 - ramp((t - 3.56) / .62));
        if (t < 3) lcd = slide.lcd;
        highlight = t >= 3 && t < 3.8;
        reason = t < 3 ? "Bay 2 is already free while GOODBYE! holds for 3 s."
          : "The goodbye clears. Five free bays and no reservations give 05.";
        break;
      case "denied":
        if (t < 3) lcd = ["ACCESS DENIED", "Unknown finger"];
        reason = "The denied scan reserves no space. Admission capacity stays at 05.";
        break;
      case "lot-full":
        occupied = t < 1 ? 7 : 8;
        if (t >= 2.5 && t < 3.3) lcd = ["ENTRY: scan card", "or fingerprint"];
        highlight = t >= 1 && t < 1.8;
        reason = t < 1 ? "Later in the day, one IR bay is still free."
          : t < 2.5 ? "The last bay fills. Available reaches zero and the idle display changes."
            : t < 3.3 ? "The sonar shows the scan prompt while capacity stays at zero."
              : t < 6.3 ? "An authenticated entry is refused. The full message holds for 3 s."
                : "The hold expires. The idle screen still shows PARKING FULL!";
        break;
    }
    const available = Math.max(0, 8 - occupied - transit);
    return { lcd: lcd || idleRows(available), occupied, transit, available, entry, exit, reason, highlight };
  }

  const hardware = modules.flatMap(slide => slide.id === "link" ? [programming, slide] : [slide]);
  window.ParkingDeck = { slides: [...system, ...journey, ...hardware, closing], idleRows, journeyState };
})();
