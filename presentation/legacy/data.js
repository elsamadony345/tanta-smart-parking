/* Wiring data from PROJECT_BRIEF §§2–8. The breadboard placement is a proposed layout. */
(() => {
  const pinNames = [
    '', 'MCLR/VPP', 'RA0', 'RA1', 'RA2', 'RA3', 'RA4', 'RA5', 'RE0', 'RE1', 'RE2',
    'VDD', 'VSS', 'OSC1', 'OSC2', 'RC0', 'RC1', 'RC2/CCP1', 'RC3/SCK/SCL',
    'RD0', 'RD1', 'RD2', 'RD3', 'RC4/SDI/SDA', 'RC5/SDO', 'RC6/TX', 'RC7/RX',
    'RD4', 'RD5', 'RD6', 'RD7', 'VSS', 'VDD', 'RB0/INT', 'RB1', 'RB2', 'RB3/PGM',
    'RB4', 'RB5', 'RB6/PGC', 'RB7/PGD'
  ];
  const pinLabel = number => `${pinNames[number]} · pin ${number}`;
  const boards = {
    b1: { title: 'BB1', name: 'PIC1 · Authentication', x: 0, z: 0, aux: '3.3 V · BSS138 LV / RC522 / R307 touch' },
    a: { title: 'BB2', name: 'PIC2 · Gates and lot', x: 0, z: 30, aux: 'Servo 5 V' }
  };
  const colors = {
    red:   { hex: '#ed4654', label: '5 V' },
    orange:{ hex: '#ff8c3a', label: '3.3 V' },
    black: { hex: '#242b39', label: 'Ground' },
    yellow:{ hex: '#eabc30', label: 'PIC input' },
    green: { hex: '#26ba75', label: 'PIC output' },
    blue:  { hex: '#398af4', label: 'SPI / I²C' },
    white: { hex: '#f5f8ff', label: 'UART' },
    purple:{ hex: '#ae6cf7', label: 'Servo signal' }
  };
  const steps = [
    {
      "n": 0,
      "title": "Prepare the bench",
      "goal": "Check the parts, tools and programmer before powering either PIC.",
      "kit": "BOM, datasheets, multimeter, K150, MPLAB X 6.35, XC8 4.00 and EasyPIC-XC8 v0.4.0.",
      "actions": [
        "Count and label the parts using the BOM. The breadboard count in hand was never recorded. Identify each actual module pin from the silk and its datasheet.",
        "Gather the supplied datasheets from the repo or the course Drive “Samadony Embedded Systems Project”. Identify PIC pin 1 and use continuity mode to locate rail breaks.",
        "Open Tanta Burners and connect the K150 over USB. Confirm the app detects K150 (P18A). The working Mac setup reported firmware 3."
      ],
      "summary": [
        [
          "K150 programmer",
          "Tanta Burners · firmware 3 · protocol P18A"
        ],
        [
          "Tools",
          "MPLAB X 6.35 · XC8 4.00 · EasyPIC-XC8 v0.4.0"
        ]
      ],
      "test": "Check the programmer connection and identify the stock and open BOM items.",
      "pass": "Tanta Burners detects the programmer and the bench parts are identified.",
      "mistakes": "Assuming the breadboard count before checking the parts."
    },
    {
      "n": 1,
      "title": "Build both XC8 projects",
      "goal": "Produce one correct PIC16F877A HEX image per board.",
      "kit": "SmartParking-XC8 source, MPLAB X 6.35, XC8 4.00 and EasyPIC-XC8 v0.4.0.",
      "actions": [
        "Create a Standalone Project for PIC16F877A in MPLAB X. Select XC8 v4.00 and Tool: none.",
        "Add board1/main.c as the only C source. Add the EasyPIC-XC8 include directory and the board1 folder to XC8’s Preprocessing and messages include directory setting. Repeat for a separate project with board2/main.c and its own folder.",
        "Build both projects. Check the log for warning 1393 (possible hardware stack overflow) and record the reported Flash and RAM use. Find the HEX files under dist/default/production/ and label copies board1.hex and board2.hex."
      ],
      "summary": [
        [
          "PIC1 source",
          "board1/main.c"
        ],
        [
          "PIC2 source",
          "board2/main.c"
        ],
        [
          "Build gate",
          "Zero errors and no warning 1393"
        ]
      ],
      "test": "Build and record the Flash and RAM use for both images.",
      "pass": "Two labelled HEX files are available with no warning 1393.",
      "mistakes": "Adding header files as C compiler inputs or assuming the host tests establish the XC8 memory budget."
    },
    {
      "n": 2,
      "title": "Build the power rails",
      "goal": "Establish common ground, logic 5 V, servo 5 V and the Board 1 3.3 V rail.",
      "kit": "Two regulated supplies, 3.3 V regulator and three bulk capacitors.",
      "actions": [
        "Assumption – confirm: use the planned two 830-point boards. Measure the 5 V logic supply (≥2 A) and the separate 5 V servo supply (≥1 A) before connecting them.",
        "Orient A–E above the trench and F–J below. On each rail, count sockets left to right, ignoring the plastic gaps. Fit rail bridges where continuity testing showed a centre break.",
        "Fit 47–100 µF across each logic rail and 470–1000 µF across the servo rail. Observe polarity. Confirm the regulator IN, OUT and GND against its actual labels.",
        "Tie grounds as drawn. Leave the two 5 V positives separate."
      ],
      "summary": [
        [
          "Logic 5 V",
          "Top rails on BB1 and BB2"
        ],
        [
          "Board 1 3.3 V",
          "AMS1117-3.3 → both BSS138 LV headers, RC522 VCC and R307 pin 6 (touch supply)"
        ],
        [
          "Servo 5 V",
          "BB2 auxiliary · separate feed"
        ],
        [
          "Returns",
          "All grounds common"
        ]
      ],
      "test": "Measure every rail to common ground and check isolation of the two 5 V positives with power off.",
      "pass": "Both logic rails and the servo rail read 5 V, BB1 auxiliary reads 3.3 V, and all returns have continuity.",
      "mistakes": "Feeding the servos from the logic rail, reversing an electrolytic or leaving half of a split rail unpowered."
    },
    {
      "n": 3,
      "title": "Bring up both PICs",
      "goal": "Prove both PIC16F877A minimum systems at 20 MHz.",
      "kit": "Two PICs, crystals, capacitor sets, 10 kΩ pull-ups, ICSP headers, K150 with Tanta Burners and a reusable LED test branch.",
      "actions": [
        "On each breadboard seat the PIC across the trench with the notch toward lower row numbers. Pin 1 goes at E6 and pin 40 at F6.",
        "Place the crystal in strips 18 and 19. Connect the 22 pF capacitors and both 100 nF decouplers using the placement table. Connect both VDD/VSS pairs, the 10 kΩ MCLR pull-up to +5 V and the normally open RESET from MCLR to GND.",
        "Flash both PICs in the K150 ZIF socket first. Verify configuration 0x3F72 and return each labelled PIC to its matching breadboard. For later updates, use Tanta Burners v1.1.0 in ICSP mode as shown below.",
        "Assumption – confirm: use a temporary RD0 blink circuit if you need a standalone clock check. Remove the temporary LED branch after each blink test. PIC2 RD0 becomes a spot input."
      ],
      "summary": [
        [
          "VDD / VSS",
          "11, 32 → 5 V · 12, 31 → GND"
        ],
        [
          "20 MHz crystal",
          "OSC1 (13) · OSC2 (14)"
        ],
        [
          "MCLR / ICSP",
          "1 · PGD 40 · PGC 39"
        ],
        [
          "Config word",
          "0x3F72 · LVP off"
        ]
      ],
      "test": "Run the blink and compare its interval with the test delay compiled for 20 MHz.",
      "pass": "Both PICs program and timing agrees with the test delay.",
      "mistakes": "A missing power pair, reversed ZIF orientation, wrong board HEX, wrong oscillator mode or forgotten temporary LED."
    },
    {
      "n": 4,
      "title": "Connect the LCD",
      "goal": "Get the PIC2 boot message on the 16×2 LCD.",
      "kit": "16×2 LCD, 10 kΩ pot, 220 Ω and the display harness.",
      "actions": [
        "Locate LCD pin 1 and connect VSS, VDD and RW. Leave D0–D3 open. Route RS/E to PORTE and D4–D7 in ascending order to RA0–RA3.",
        "Connect the 10 kΩ pot ends to 5 V and GND. Connect its wiper to V0. Put the 220 Ω in series with the A backlight pin and connect K to GND.",
        "Boot the Board 2 firmware and sweep the pot gently until characters are clear."
      ],
      "summary": [
        [
          "RS (4) / E (6)",
          "RE0 (8) / RE1 (9)"
        ],
        [
          "D4–D7 (11–14)",
          "RA0–RA3 (2–5)"
        ],
        [
          "VSS / RW / K",
          "GND · pins 1 / 5 / 16"
        ],
        [
          "VDD / V0 / A",
          "5 V / pot wiper / 5 V via 220 Ω"
        ]
      ],
      "test": "Boot PIC2 with the LCD wired and adjust contrast.",
      "pass": "The boot screen reads “SMART PARKING” / “Starting...”.",
      "mistakes": "Swapped data lines, floating RW or confusing contrast and backlight."
    },
    {
      "n": 5,
      "title": "Calibrate the servos",
      "goal": "Fit the entry servo first, then repeat with exit.",
      "kit": "Two SG90s, actual arms and separate servo supply.",
      "actions": [
        "Turn both supplies off. Connect entry signal RC2 pin 17 with the purple jumper to the servo’s orange lead. Connect red to servo 5 V and brown to its GND. Verify the logic and servo grounds are common.",
        "Use the installed 470–1000 µF cap. Check steady motion unloaded, then fit the actual arm and calibrate CLOSED_US and OPEN_US in board2/servo.h. The supplied defaults are 1443 and 2000 µs. Assumption – confirm: use a temporary servo test image to check both endpoints before the link is available.",
        "Repeat for the exit servo on RC1 pin 16. Check both endpoints without forcing the mechanism."
      ],
      "summary": [
        [
          "Entry orange lead",
          "RC2/CCP1 (17)"
        ],
        [
          "Exit orange lead",
          "RC1 (16)"
        ],
        [
          "Servo power",
          "BB2 auxiliary 5 V · shared GND"
        ]
      ],
      "test": "Check each servo and arm for steady motion and repeatable travel.",
      "pass": "Both arms reach the calibrated positions without binding or resetting PIC2.",
      "mistakes": "Using logic 5 V, leaving grounds separate or using the Proteus pulse widths without mechanical calibration."
    },
    {
      "n": 6,
      "title": "Calibrate the lane sensors",
      "goal": "Detect one lane first, then connect and test the other.",
      "kit": "Two HC-SR04 modules and labelled harness leads.",
      "actions": [
        "Wire entry VCC/GND and route TRIG to RB0, ECHO to RB1. Power-cycle Board 2 with the entry lane empty so the firmware can capture its floor reading.",
        "Move a car in and out of the beam. The firmware checks a valid reading plus 15 mm is strictly below the floor. It filters successive readings before the state flips.",
        "Connect the exit sensor using RB2 and RB3. Boot again with both lanes empty and repeat the same check for exit."
      ],
      "summary": [
        [
          "Entry TRIG / ECHO",
          "RB0 (33) / RB1 (34)"
        ],
        [
          "Exit TRIG / ECHO",
          "RB2 (35) / RB3 (36)"
        ],
        [
          "VCC / GND",
          "BB2 logic 5 V / common GND"
        ]
      ],
      "test": "Place and remove a car under each sensor after empty-lane boot calibration.",
      "pass": "“ENTRY: scan card” or “EXIT: scan card” / “or fingerprint” appears for that lane, then clears.",
      "mistakes": "Booting with a car in the lane, reversing TRIG/ECHO or leaving LVP enabled on RB3."
    },
    {
      "n": 7,
      "title": "Wire the eight spot sensors",
      "goal": "Tune each FC-51 with the real toy cars.",
      "kit": "Eight FC-51s and labelled harness leads.",
      "actions": [
        "Remove any PIC2 blink circuit and check PORTD is configured for inputs. Label FC-51 #1–#8 to match the spots.",
        "Connect VCC and GND to the BB2 logic rails. Route each OUT directly to its PIC2 pin using the table.",
        "Tune each pot with a car in and out of the actual bay. Verify LOW means occupied. If the actual units behave oppositely, check CAR_PRESENT in board2/ir_spots.h."
      ],
      "summary": [
        [
          "FC-51 #1–#4",
          "RD0–RD3 (19, 20, 21, 22)"
        ],
        [
          "FC-51 #5–#8",
          "RD4–RD7 (27, 28, 29, 30)"
        ],
        [
          "VCC / GND",
          "BB2 logic 5 V / common GND"
        ]
      ],
      "test": "Park in each space in turn and check the free count.",
      "pass": "Each occupied bay lowers the available count by one during this sensor test.",
      "mistakes": "Assuming PORTD occupies consecutive DIP pins. RD0–RD3 are pins 19–22 and RD4–RD7 are pins 27–30."
    },
    {
      "n": 8,
      "title": "Wire Board 1 level shifting, RFID and the link",
      "goal": "Build both signal interfaces and verify the voltages before plugging in the readers.",
      "kit": "Two four-channel BSS138 breakouts, RC522, ENROL and DELETE switches with 10 kΩ pull-ups, three LEDs with 330 Ω resistors, and jumpers.",
      "actions": [
        "On each breakout, wire HV to logic +5 V, LV to the AMS1117 3.3 V rail and both GND pins to common ground. Check the header labels on the actual module.",
        "Connect the PIC1 signals to the numbered HV pins and the matching reader pins to LV. Use the table below for the RC522. Leave RC522 IRQ and both pins of module #2 channel 4 open.",
        "Reserve module #1 channels 1 and 2 for the R307 UART in step 9.",
        "Wire each LED from its PIC output through 330 Ω to the anode, with the cathode at GND. Wire each active-low button from its PIC input to GND, with 10 kΩ from that input to logic +5 V. Connect PIC1 RD7 to PIC2 RC7 (9600 baud, 8N1) and join board grounds.",
        "Complete voltage checks 1–4 below. Keep the PIC and readers out during the channel tests."
      ],
      "summary": [
        ["Admin I/O", "RD0–RD2 (19–21) with 330 Ω each · RB2 (35) ENROL / RB4 (37) DELETE"],
        ["RC522 MISO (4)", "MISO → #1 LV3 / HV3 → RC4/SDI (23)"],
        ["RC522 RST (7)", "RB1 (34) → #1 HV4 / LV4 → RST"],
        ["RC522 SCK (2)", "RC3/SCK (18) → #2 HV1 / LV1 → SCK"],
        ["RC522 MOSI (3)", "RC5/SDO (24) → #2 HV2 / LV2 → MOSI"],
        ["RC522 SDA/NSS (1)", "RB0 (33) → #2 HV3 / LV3 → SDA/NSS"],
        ["Link", "PIC1 RD7 (30) → PIC2 RC7 (26) + common GND"]
      ],
      "test": "Measure each module’s supply pins and test both sides of all seven used channels before connecting either reader.",
      "pass": "With drivers disconnected, each released HVx is near 5 V and LVx near 3.3 V. Grounding either side pulls its partner low.",
      "mistakes": "Feeding the RC522 5 V, swapping HV and LV, or connecting the interboard link to RC6/TX."
    },
    {
      "n": 9,
      "title": "Wire the R307 and test both readers",
      "goal": "Verify the SPI and UART paths, then enrol a guest card and a separate fingerprint user.",
      "kit": "R307 harness, wired BSS138 #1 and a test card.",
      "actions": [
        "Check the harness pin numbers. Pin 1 takes 5 V, pin 2 goes to GND, and pin 6 takes 3.3 V from the AMS1117 for touch detection only. Leave pin 5 (TOUCH) open.",
        "Route PIC1 RC6/TX (25) to #1 HV2 and LV2 to R307 RXD (4). Route R307 TXD (3) to #1 LV1 and HV1 to PIC1 RC7/RX (26). The UART runs at 57,600 baud.",
        "Complete the unloaded channel tests before installing the PIC or either reader. Power down before making connections. Connect the R307 first and complete check 5. Then connect the RC522 to the 3.3 V supply and complete checks 6–7.",
        "Press ENROL and tap a card to save a guest (IDs 9–12). For a fingerprint user (IDs 1–8), press ENROL again, present a finger, lift it, then present the same finger again."
      ],
      "summary": [
        ["R307 RXD (4)", "RC6/TX (25) → #1 HV2 / LV2 → RXD"],
        ["R307 TXD (3)", "TXD → #1 LV1 / HV1 → RC7/RX (26)"],
        ["R307 power", "Pin 1: 5 V · pin 2: GND · pin 6: 3.3 V · pin 5 open"]
      ],
      "test": "Enrol a guest card and a fingerprint separately, then authenticate each at a waiting lane.",
      "pass": "USER SAVED appears with the enrolled name or Guest 1–4. Each credential opens the gate under its own ID.",
      "mistakes": "Swapping TXD and RXD, powering pin 1 at 3.3 V or treating a fingerprint and card as a single enrolment."
    },
    {
      "n": 10,
      "title": "Bring up sound",
      "goal": "Verify the DFPlayer actually plays the requested clip.",
      "kit": "DFPlayer Mini, FAT32 microSD, speaker and 1 kΩ UART series resistor.",
      "actions": [
        "Confirm DFPlayer VCC pin 1 and GND pin 7. Connect PIC2 RC6/TX to RX pin 2 through 1 kΩ and leave module TX open. Wire the speaker across physical pins 6 and 8.",
        "The firmware uses 0x03, which plays by copy order. For current-code testing use sequential copy positions and check the played clip. Without enough positions, track 100/101 cannot work as numbered.",
        "The handoff recommends switching to 0x12 and /MP3/0001.mp3-style paths. This change is open. Test the actual SD card and module combination before signing off."
      ],
      "summary": [
        [
          "RX (2)",
          "RC6/TX (25) via 1 kΩ · 9600 baud"
        ],
        [
          "VCC (1) / GND (7)",
          "Logic 5 V / common GND"
        ],
        [
          "Speaker",
          "Across pins 6 and 8 · 4–8 Ω, ≤3 W"
        ]
      ],
      "test": "Command a known clip and check the full/goodbye indices using the chosen SD plan.",
      "pass": "Each command plays its intended clip. Any 0x03 index issue remains open until it passes.",
      "mistakes": "Grounding a speaker output or assuming filenames control 0x03."
    },
    {
      "n": 11,
      "title": "Add the log memory",
      "goal": "Write and read timestamped events via the AT24C256.",
      "kit": "AT24C256, two 4.7 kΩ pull-ups if absent and the log button.",
      "actions": [
        "Identify the module pins. Ground A0–A2 and WP. Connect VCC and GND, SCL to RC3 and SDA to RC4. Check for existing pull-ups before adding 4.7 kΩ to 5 V on each line.",
        "Wire the log switch from PIC2 RB4 pin 37 to GND. Fit 10 kΩ from RB4 to +5 V. Check that LOG reads low when pressed.",
        "Trigger a logged event. Press RB4 repeatedly to move to older entries and wait five seconds to check the return to idle."
      ],
      "summary": [
        [
          "SCL / SDA",
          "RC3/SCL (18) / RC4/SDA (23)"
        ],
        [
          "Address / straps",
          "0x50 · A0–A2 and WP at GND"
        ],
        [
          "Log button",
          "RB4 (37) → switch → GND"
        ]
      ],
      "test": "Press the log button after one accepted or denied scan.",
      "pass": "The newest event and time appear. Subsequent presses go back in time.",
      "mistakes": "Double-fitting pull-ups, leaving WP high or confusing the 7-bit address with wire bytes 0xA0/0xA1."
    },
    {
      "n": 12,
      "title": "Prepare the user data and audio",
      "goal": "Match named fingerprint users to their own voices and give guest cards a shared welcome.",
      "kit": "Captured card UIDs, names, clips, firmware sources and microSD.",
      "actions": [
        "Set the eight names in Board 2 users_table.h in fingerprint enrolment order. The first finger gets ID 1. Leave IDs 9–12 as Guest 1–4. To seed guest cards, optionally copy verified UIDs into Board 1 users_seed.h.",
        "Record personal clips 0011–0018 (track 10 + ID) for fingerprint users. Prepare 0001 for all guests, plus denial, full and goodbye clips.",
        "Build and flash the updated images, then check a known ID maps to the right person. Validate track numbers according to the resolved SD command."
      ],
      "summary": [
        [
          "PIC1",
          "users_seed.h · optional guest card UIDs"
        ],
        [
          "PIC2",
          "users_table.h · names for IDs 1–8, Guest 1–4 for 9–12"
        ],
        [
          "Audio",
          "Fingerprints 0011–0018 · guests 0001"
        ]
      ],
      "test": "Scan a known fingerprint and guest card separately. Check each LCD name and voice track.",
      "pass": "The fingerprint plays its personal greeting. The guest displays Guest 1–4 and plays 0001.",
      "mistakes": "Enrolling fingers in an order different from users_table.h or assuming 0x03 plays by filename."
    },
    {
      "n": 13,
      "title": "Mount in the printed model",
      "goal": "Install the tested harnesses using the real model’s cable routes.",
      "kit": "Printed assembly, two gate units and arms, kiosk, tower, LCD, sensors, two planned breadboards and speaker.",
      "actions": [
        "Fit Board 1 in the front-left corner next to the kiosk. Fit Board 2 front-right under the LCD wall, beside the exit gate. Put the speaker beside Board 2.",
        "Route both HC-SR04 and servo harnesses down the servo pillars, through the gate tile and into the 2.5 mm underside channels. Route the RC522 and R307 through the underside spine to Board 1.",
        "Lead each FC-51 out of its open bay and clip its wires into the 10 mm outer-edge trays. The left row to Board 2 can run about 40–50 cm.",
        "Route the LCD leads inside the raised wall and down its right corner. Recheck harness labels, power separation, arm clearance and empty-lane calibration."
      ],
      "summary": [
        [
          "Front left",
          "BB1 near RFID kiosk"
        ],
        [
          "Front right",
          "BB2 and speaker by exit gate / LCD wall"
        ],
        [
          "Gate & median",
          "Pillars → tile channels · kiosk/tower → underside spine"
        ],
        [
          "Spot sensors & LCD",
          "Outer-edge trays · inside wall/down right corner"
        ]
      ],
      "test": "Test both gates and every spot after reconnecting the mounted harnesses.",
      "pass": "Neither arm binds, both readers work at the median, and all eight bays and both lanes detect cars.",
      "mistakes": "Crossed lane harnesses, pinched arm wiring or swapped spot numbers."
    },
    {
      "n": 14,
      "title": "Run the acceptance tests",
      "goal": "Complete three clean runs of the full demonstrator.",
      "kit": "Known and unknown credentials, cars, assembled model and a test log.",
      "actions": [
        "Run known entry and exit, a denied card, a denied finger and a full-lot entry attempt. Compare the LCD and log against the test matrix.",
        "Leave a car under an open arm beyond 1.5 seconds. Remove it and time the close after detection clears. Test saved-side selection with both lanes waiting, then scan with neither lane waiting.",
        "Scroll events with RB4 and power-cycle both boards. Check saved card/finger credentials. Repeat until the complete run passes three times in a row."
      ],
      "summary": [
        [
          "Access",
          "Entry, exit, unknown card and finger"
        ],
        [
          "Availability",
          "Full lot stays closed on entry"
        ],
        [
          "Safety",
          "Arm holds while car is detected"
        ],
        [
          "Retention",
          "Log scroll and users survive reboot"
        ]
      ],
      "test": "Run the whole acceptance matrix three times on hardware.",
      "pass": "Three consecutive runs meet the expected results with the final build.",
      "mistakes": "Starting with a car under the sensor, testing only entry or treating host tests as hardware sign-off."
    }
  ];

  const scenario = [
    ['Boot and idle','Boot with both lanes empty.','SMART PARKING / Starting..., then FREE: 05   14:32 is the format when five spaces are free. Clock example only.'],
    ['Fingerprint entry','Leave a free space and present a known fingerprint at the entry lane.','WELCOME! / name, personal track 0011–0018, entry arm opens, I log. One place is reserved.'],
    ['Guest entry','Tap a known guest card with a space free.','WELCOME! / Guest 1–4, generic track 0001, entry arm opens, I log.'],
    ['Known exit','Scan at the waiting exit lane.','GOODBYE! / name, track 0101, exit arm opens, O log.'],
    ['Denied card','Tap an unregistered card with a lane occupied.','ACCESS DENIED / Unknown card, then UID xx xx xx xx. Track 0002 and D log.'],
    ['Denied finger','Scan an unenrolled fingerprint.','ACCESS DENIED / Unknown finger. Track 0002 and D log.'],
    ['Lot full','Occupy every space and authenticate at entry.','PARKING FULL! / NO FREE SPACES, track 0100, F log. Entry gate remains closed.'],
    ['Barrier hold','Keep the car under the sensor, then clear the lane.','Arm stays open while a car is seen and closes 1.5 s after detection clears.'],
    ['Two lanes or neither','Queue a car at each gate. Scan an outside user, then an inside user. Also scan with neither lane waiting.','A user recorded outside takes entry. A user recorded inside takes exit. With no lane waiting, the LCD shows the user name / Drive to a gate and neither opens.'],
    ['Log scroll','Press PIC2 RB4 after a set of logged events.','Newest first, each press moves back, then idle after 5 s.'],
    ['Delete individually','Press DELETE and scan a saved card or finger.','USER DELETED with the matching name. Its credential is denied afterward.'],
    ['Clear all','With test credentials, hold ENROL + DELETE for 3 s.','CLEAR ALL / All deleted. Fingerprint templates and guest cards are cleared.'],
    ['Power cycle','Power-cycle and scan seeded and live-enrolled credentials.','Saved credentials remain usable. Verify three clean full runs.']
  ];
  const bom = [
    ['Core', 'PIC16F877A DIP-40 · 20 MHz crystal', '2 of each'],
    ['Core', '22 pF crystal capacitors · 100 nF decouplers', '4 of each'],
    ['Core', 'K150 · labelled 5-contact ICSP header', '1 programmer · 2 headers'],
    ['Core', '10 kΩ MCLR resistor · normally open RESET switch', '2 resistors · 2 switches'],
    ['Power', '830-point breadboard · 47–100 µF electrolytic', '2 of each · Assumption – confirm actual count'],
    ['Power', 'Regulated 5 V ≥2 A logic supply (or set LM2596) · separate 5 V ≥1 A servo supply', '1 of each · check current ratings'],
    ['Power', 'AMS1117-3.3 module · 470–1000 µF servo bulk cap', '1 of each · verify regulator pin labels and supply sizing'],
    ['PIC1', 'RC522 and team cards · R307 with matching connector', '1 reader · team cards · 1 fingerprint module'],
    ['PIC1', 'Four-channel BSS138 breakout with onboard 10 kΩ pull-ups', '2 modules'],
    ['Controls', '10 kΩ pull-up from ENROL, DELETE and LOG to logic +5 V', '3 resistors'],
    ['PIC1', 'Green, red and yellow LEDs · 330 Ω', '1 of each LED · 3 resistors'],
    ['PIC1', 'ENROL and DELETE momentary buttons', '2'],
    ['PIC2', '16×2 LCD · 10 kΩ contrast pot · 220 Ω', '1 of each'],
    ['PIC2', 'HC-SR04 sensors · FC-51 sensors · SG90 servos', '2 / 8 / 2'],
    ['PIC2', 'DFPlayer Mini · microSD · 4–8 Ω speaker ≤3 W · 1 kΩ', '1 of each'],
    ['PIC2', 'AT24C256 · 4.7 kΩ pull-ups · log button', '1 EEPROM · 2 pull-ups if absent · 1 button'],
    ['Bench', 'Jumpers, mating connectors and labelled adapters · multimeter', 'As needed · Assumption – confirm connector and adapter fit'],
    ['Model', 'Left hall · right hall · gate tile · RFID kiosk · R307 tower', '1 of each'],
    ['Model', 'Gate units · barrier arms', '2 of each']
  ];
  const issues = [
    ['Build and simulation results','PIC1 uses 3,606 XC8 words and passed 31/31 host tests. PIC2 uses 7,163 words and passed 42/42. The full Parking-final-v4 test passed in SimulIDE.'],
    ['Open bench checks','RFID detection on PIC1 and AT24C256 detection on PIC2 remain open. Trace the RC522 SPI connections and check for an EEPROM ACK at 0x50.'],
    ['DFPlayer file addressing','The firmware uses 0x03, which indexes the copy order. The handoff recommends 0x12 with /MP3/0001.mp3-style numeric filenames. This has not been applied. Tracks 0100 and 0101 only work with the current command if those copy positions exist.'],
    ['DFPlayer speaker labels','The Flyron drawing agrees with the brief but its pin table swaps the speaker labels. Connect the speaker across physical pins 6 and 8 and check the actual silk.'],
    ['Power and level shifting','Two four-channel BSS138 modules translate the reader signals. Record the released levels and SPI edges during bring-up.'],
    ['Demo schedule','The original deadline was 29 Nov 2026 and has passed. A replacement demo date has not been set.']
  ];
  const modelParts = [
    ['01', 'Hall left', '198.5 × 186 × 23 mm'], ['02', 'Hall right · LCD', '192 × 186 × 77 mm'],
    ['03', 'Gate tile', '168 × 186.5 × 3 mm'], ['04 ×2', 'Gate units', '66 × 40 × 79 mm'],
    ['05 ×2', 'Barrier arms', '68.5 × 14 × 3 mm'], ['06', 'RFID kiosk', '31 × 44.4 × 87.4 mm'],
    ['07', 'R307 slide-in tower', '28 × 30 × 49.5 mm']
  ];

  const parts = [];
  const wires = [];
  const occupied = new Map();
  let step = 0;
  const railNames = { 'L+': 'logic 5 V', 'L−': 'logic GND', 'A+': 'auxiliary positive', 'A−': 'auxiliary GND' };

  function point(board, hole) {
    const rail = /^([LA][+−])(\d+)$/.exec(hole);
    if (rail) {
      const index = Number(rail[2]) - 1;
      if (index < 0 || index >= 50) throw new Error(`Invalid rail socket ${hole}`);
      const railZ = { 'L+': 0, 'L−': 1, 'A+': 15, 'A−': 16 };
      return { board, hole, x: 4 + index + Math.floor(index / 5), z: railZ[rail[1]], rail: rail[1] };
    }
    const [, letter, number] = /^([A-J])(\d+)$/.exec(hole) || [];
    if (!letter || Number(number) < 1 || Number(number) > 63) throw new Error(`Invalid terminal ${hole}`);
    const index = 'ABCDEFGHIJ'.indexOf(letter);
    return { board, hole, x: Number(number) - 1, z: 2.5 + index + (index >= 5 ? 2 : 0) };
  }

  function available(p) {
    return (occupied.get(p.board + p.hole) ?? 0) <= step;
  }

  function occupy(p, until = Infinity) {
    if (!p.hole) return p;
    if (!available(p)) throw new Error(`Step ${step}: used socket ${p.board} ${p.hole}`);
    occupied.set(p.board + p.hole, until);
    return p;
  }

  function tap(board, strip, letters) {
    const p = Array.from(letters, letter => point(board, letter + strip)).find(available);
    if (!p) throw new Error(`Step ${step}: no empty socket on ${board} strip ${strip}`);
    return p;
  }

  function rail(board, name, socket) {
    if (socket) return point(board, name + socket);
    for (let index = 1; index <= 50; index++) {
      const p = point(board, name + index);
      if (available(p)) return p;
    }
    throw new Error(`Step ${step}: no open ${board} ${name} sockets`);
  }

  function railNear(board, name, x) {
    const candidates = Array.from({ length: 50 }, (_, i) => rail(board, name, i+1));
    candidates.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));
    const socket = candidates.find(available);
    if (!socket) throw new Error(`Step ${step}: no open ${board} ${name} sockets`);
    return socket;
  }

  function pic(board, number) {
    const strip = number <= 20 ? number + 5 : 46 - number;
    const p = tap(board, strip, number <= 20 ? 'DCBA' : 'GHIJ');
    return { ...p, name: `${board === 'b1' ? 'PIC1' : 'PIC2'} ${pinLabel(number)}`, pic: number };
  }

  function part(board, name, type, pads, options = {}) {
    const { until = Infinity, note = '', external = null } = options;
    const id = `part-${parts.length + 1}`;
    const pins = {};
    Object.entries(pads).forEach(([label, hole], index) => {
      const p = external ? { board, x: external[0] + index * 1.55, z: external[1] } :
        typeof hole === 'string' ? point(board, hole) : hole;
      if (!external) occupy(p, until);
      pins[label] = { ...p, id, label, part: name, name: `${name} ${label}`, pad: index };
    });
    parts.push({ id, name, board, type, pins, step, until, note, external });
    return pins;
  }

  function wire(from, to, color, via = 'Direct jumper', until = Infinity, extra = {}) {
    function jumperEnd(p) {
      if (!p.id) return occupy(p, until);
      if (!p.hole) return p;
      const letter = p.hole[0];
      const letters = 'ABCDE'.includes(letter) ? 'ABCDE' : 'JIHGF';
      const sameStrip = tap(p.board, p.hole.slice(1), letters);
      occupy(sameStrip, until);
      return { ...p, ...sameStrip, contact: p.hole };
    }
    wires.push({ id: `w${wires.length + 1}`, from: jumperEnd(from), to: jumperEnd(to), color, via, step, until, ...extra });
  }

  function textPoint(p) {
    const at = p.hole ? `${boards[p.board].title} ${p.hole}` : 'off-board';
    return { name: p.name || (p.rail ? railNames[p.rail] : 'Patch strip'), at };
  }

  function capacitor(board, name, plus, minus, polarized = false) {
    return part(board, name, polarized ? 'bulk' : 'cap',
      { [polarized ? '+' : 'Lead 1']: plus, [polarized ? '−' : 'Lead 2']: minus },
      { note: polarized ? 'Match the marked − lead to GND.' : 'Ceramic · either orientation.' });
  }

  function regulatorLayout() {
    const reg = part('b1', '3.3 V regulator', 'regulator', { IN: 'A34', GND: 'A35', OUT: 'A36' },
      { note: 'Assumption – confirm: use the named adapter contacts regardless of the module’s pad order.' });
    wire(rail('b1','L+'), reg.IN, 'red');
    wire(rail('b1','L−'), reg.GND, 'black');
    wire(reg.OUT, rail('b1','A+'), 'orange');
    wire(rail('b1','L−'), rail('b1','A−'), 'black');
  }

  step = 2;
  for (const board of Object.keys(boards)) {
    const names = ['L+', 'L−', 'A+', 'A−'];
    names.forEach(name => {
      const color = name.endsWith('−') ? 'black' : board === 'b1' && name === 'A+' ? 'orange' : 'red';
      wire(rail(board,name,25),rail(board,name,26),color,'Across centre rail gap · fit if split');
    });
    capacitor(board,'47–100 µF logic bulk',rail(board,'L+',4),rail(board,'L−',4),true);
  }
  const logic = part('b1','Logic supply','supply',{ '+5 V': '', GND: '' },{ external:[5,-4] });
  const servoPower = part('a','Servo supply','supply',{ '+5 V': '', GND: '' },{ external:[6,21] });
  wire(logic['+5 V'],rail('b1','L+'),'red');
  wire(logic.GND,rail('b1','L−'),'black');
  wire(rail('b1','L+'),rail('a','L+'),'red');
  wire(rail('b1','L−'),rail('a','L−'),'black');
  wire(servoPower['+5 V'],rail('a','A+'),'red');
  wire(servoPower.GND,rail('a','A−'),'black');
  wire(rail('a','L−'),rail('a','A−'),'black');
  capacitor('a','470–1000 µF servo bulk',rail('a','A+',5),rail('a','A−',5),true);
  regulatorLayout();

  function led(board, name, pin, column, until) {
    const lamp = part(board,name,'led',{ Anode:'B'+column, Cathode:'B'+(column+1) },
      { until, note:'Anode to the 330 Ω resistor, cathode to common ground.' });
    const series = part(board,name+' 330 Ω','resistor',{ 'PIC side':'F'+column, 'LED anode':'E'+column },{ until });
    wire(pic(board,pin),series['PIC side'],'green','PIC output → 330 Ω → LED anode',until);
    wire(lamp.Cathode,railNear(board,'L−',column),'black','LED cathode to GND',until);
  }

  function minimumSystem(board, blinkUntil) {
    const pads = Object.fromEntries(pinNames.slice(1).map((name,index) => {
      const p = index + 1;
      return [`${p} ${name}`,p <= 20 ? 'E'+(p+5) : 'F'+(46-p)];
    }));
    part(board,board === 'b1' ? 'PIC1 · PIC16F877A' : 'PIC2 · PIC16F877A','pic',pads,
      { note: 'Notch toward lower numbers. Verify pin 1 at E6 and pin 40 opposite it at F6.' });
    const header = part(board,'ICSP header','header',
      { VPP: 'G26', VDD: 'G27', GND: 'G28', PGD: 'G29', PGC: 'G30' },
      { note: 'Assumption – confirm: this is bench header order. Match the K150 cable by signals.' });
    capacitor(board,'100 nF at VDD 11 / VSS 12',pic(board,11),pic(board,12));
    capacitor(board,'100 nF at VDD 32 / VSS 31',pic(board,32),pic(board,31));
    part(board,'20 MHz crystal','crystal',{ OSC1: pic(board,13), OSC2: pic(board,14) });
    for (const pin of [13,14]) capacitor(board,`22 pF for ${pinNames[pin]}`,pic(board,pin),railNear(board,'L−',pin+4));
    part(board,'MCLR 10 kΩ pull-up','resistor',{ 'MCLR/VPP (1)': pic(board,1), '+5 V': railNear(board,'L+',5) });
    wire(rail(board,'L+'),pic(board,11),'red');
    wire(rail(board,'L+'),pic(board,32),'red');
    wire(rail(board,'L−'),pic(board,12),'black');
    wire(rail(board,'L−'),pic(board,31),'black');
    const reset = part(board,'RESET','button',{ Signal:'B1', GND:'B3' });
    wire(reset.Signal,pic(board,1),'yellow','Normally open RESET');
    wire(rail(board,'L−'),reset.GND,'black');
    wire(header.VPP,pic(board,1),'yellow','ICSP programming only');
    wire(header.PGD,pic(board,40),'green','ICSP bidirectional data · Assumption – confirm jumper colour');
    wire(header.PGC,pic(board,39),'yellow','ICSP programming only');
    wire(rail(board,'L+'),header.VDD,'red');
    wire(rail(board,'L−'),header.GND,'black');
    led(board,'Temporary green blink LED',19,31,blinkUntil);
  }

  step = 3;
  minimumSystem('b1',4);
  minimumSystem('a',4);

  step = 4;
  const lcd = part('a','16×2 LCD','display',
    { 'VSS (1)':'', 'VDD (2)':'', 'V0 (3)':'', 'RS (4)':'', 'RW (5)':'', 'E (6)':'',
      'D0 (7)':'', 'D1 (8)':'', 'D2 (9)':'', 'D3 (10)':'', 'D4 (11)':'', 'D5 (12)':'',
      'D6 (13)':'', 'D7 (14)':'', 'A (15)':'', 'K (16)':'' },
    { external:[34,-5], note: 'Leave D0, D1, D2 and D3 open.' });
  const pot = part('a','10 kΩ contrast pot','pot',{ '+5 V': 'B33', Wiper: 'B34', GND: 'B35' },
    { note: 'Assumption – confirm: fit a labelled three-contact adapter if the pot legs do not span these strips.' });
  const backlight = part('a','LCD 220 Ω backlight series','resistor',{ '+5 V': railNear('a','L+',36), 'A side': 'B37' });
  for (const [name,pin] of [['RS (4)',8],['E (6)',9],['D4 (11)',2],['D5 (12)',3],['D6 (13)',4],['D7 (14)',5]]) {
    wire(pic('a',pin),lcd[name],'green');
  }
  for (const name of ['VSS (1)','RW (5)','K (16)']) wire(rail('a','L−'),lcd[name],'black');
  wire(rail('a','L+'),lcd['VDD (2)'],'red');
  wire(rail('a','L+'),pot['+5 V'],'red');
  wire(rail('a','L−'),pot.GND,'black');
  wire(pot.Wiper,lcd['V0 (3)'],'green','10 kΩ pot wiper · Assumption – confirm jumper colour');
  wire(backlight['A side'],lcd['A (15)'],'red','5 V through 220 Ω series');

  function sensor(name,type,labels,x,z) {
    const module = part('a',name,type,Object.fromEntries(labels.map(label=>[label,''])),{ external:[x,z] });
    wire(rail('a','L+'),module.VCC,'red');
    wire(rail('a','L−'),module.GND,'black');
    return module;
  }

  step = 5;
  for (const [lane,pin,x] of [['Entry',17,30],['Exit',16,48]]) {
    const motor = part('a',lane+' SG90','servo',{ 'Signal (orange)':'', '5 V (red)':'', 'GND (brown)':'' },
      { external:[x,21] });
    wire(rail('a','A+'),motor['5 V (red)'],'red');
    wire(rail('a','A−'),motor['GND (brown)'],'black');
    wire(pic('a',pin),motor['Signal (orange)'],'purple','Purple jumper → orange servo lead');
  }

  step = 6;
  for (const [lane,trig,echo,x] of [['Entry',33,34,7],['Exit',35,36,22]]) {
    const us = sensor(lane+' HC-SR04','sonar',['VCC','TRIG','ECHO','GND'],x,-4);
    wire(pic('a',trig),us.TRIG,'green');
    wire(us.ECHO,pic('a',echo),'yellow');
  }

  step = 7;
  [19,20,21,22,27,28,29,30].forEach((pin,index) => {
    const module = sensor('FC-51 #'+(index+1),'ir',['VCC','OUT','GND'], index < 4 ? 72 : 85, 1 + (index%4)*4.9);
    wire(module.OUT,pic('a',pin),'yellow');
  });

  step = 8;
  led('b1','Green LED',19,56,Infinity);
  led('b1','Red LED',20,58,Infinity);
  led('b1','Yellow admin LED',21,60,Infinity);
  for (const [board,name,pin,col] of [['b1','ENROL',35,55],['b1','DELETE',37,59]]) {
    const key = part(board,name,'button',{ Signal:'H'+col, GND:'H'+(col+2) },
      { note: 'Assumption – confirm: adapt to the two separate terminal strips if the switch footprint differs.' });
    part(board,name+' 10 kΩ pull-up','resistor',{ Signal:'I'+col, '+5 V':railNear(board,'L+',col) });
    wire(key.Signal,pic(board,pin),'yellow','Active LOW · 10 kΩ to +5 V');
    wire(rail(board,'L−'),key.GND,'black');
  }

  wire(pic('b1',30),pic('a',26),'white','PIC1 software TX → PIC2 hardware RX · 9600 baud');
  wire(rail('b1','L−'),rail('a','L−'),'black','Dedicated ground return alongside UART');

  const shifterPads = {};
  for (const module of ParkingShifters.modules) {
    const pads = {};
    for (const [side,row] of [['HV','G'],['LV','E']]) {
      ParkingShifters.header.forEach((key, offset) => {
        const label = key === 'V' ? side : key === 'GND' ? side + '-GND' : side + key;
        pads[label] = row + (module.startCol + offset);
      });
    }
    const pins = part('b1','BSS138 #' + module.number,'shifter',pads,
      { note: module.role + (module.number === 2 ? '. Leave HV4 and LV4 open.' : '.') });
    shifterPads[module.id] = pins;
    for (const [key,railName,color] of [['HV','L+','red'],['LV','A+','orange'],['HV-GND','L−','black'],['LV-GND','A−','black']]) {
      wire(rail('b1',railName),pins[key],color);
    }
  }

  function connectReader(device, pins, color) {
    for (const module of ParkingShifters.modules) {
      module.channels.forEach((signal, index) => {
        if (signal?.device !== device) return;
        const channel = index + 1;
        const pads = shifterPads[module.id];
        const label = device === 'R307' ? signal.pin + ' (' + signal.number + ')' :
          signal.pin === 'SDA' ? 'SDA / SS' : signal.pin;
        const picPin = pic('b1',signal.pic);
        const via = 'BSS138 #' + module.number + ' · HV' + channel + ' / LV' + channel;
        const hv = pads['HV' + channel], lv = pads['LV' + channel];
        if (signal.toPIC) {
          wire(pins[label],lv,color,via);
          wire(hv,picPin,color,via);
        } else {
          wire(picPin,hv,color,via);
          wire(lv,pins[label],color,via);
        }
      });
    }
  }

  const rfid = part('b1','RC522','rfid',
    { 'SDA / SS':'', SCK:'', MOSI:'', MISO:'', IRQ:'', GND:'', RST:'', '3.3 V':'' },
    { external:[70,3], note: 'Match the pin labels on the reader. Leave IRQ open.' });
  wire(rail('b1','A+'),rfid['3.3 V'],'orange','AMS1117-3.3 output');
  wire(rail('b1','L−'),rfid.GND,'black');
  connectReader('RC522',rfid,'blue');

  step = 9;
  const finger = part('b1','R307','finger',
    { 'VCC (1)':'', 'GND (2)':'', 'TXD (3)':'', 'RXD (4)':'', 'TOUCH (5)':'', '3.3VT (6)':'' },
    { external:[70,12], note: 'Verify harness pin numbers. Leave TOUCH (5) open. Pin 6 supplies touch detection only.' });
  wire(rail('b1','L+'),finger['VCC (1)'],'red','5 V main supply');
  wire(rail('b1','L−'),finger['GND (2)'],'black');
  wire(rail('b1','A+'),finger['3.3VT (6)'],'orange','AMS1117-3.3 output · touch supply only');
  connectReader('R307',finger,'white');

  step = 10;
  const audio = part('a','DFPlayer Mini','audio',
    { 'VCC (1)':'F36', 'RX (2)':'F37', 'Pin 6 (speaker)':'F38', 'GND (7)':'F39', 'Pin 8 (speaker)':'F40' },
    { note: 'Assumption – confirm: use a labelled breakout with these five contacts. Keep DFPlayer TX open.' });
  const speaker = part('a','Speaker','speaker',{ 'Terminal 1':'', 'Terminal 2':'' },{ external:[73,13] });
  part('a','DFPlayer 1 kΩ UART series','resistor',{ 'PIC2 TX side':'H34', 'DFPlayer RX side':'H37' },
    { note: 'G34 and H34 share strip 34. H37 and DFPlayer RX at F37 share strip 37.' });
  wire(pic('a',25), { ...point('a','G34'), name:'DFPlayer 1 kΩ TX side' }, 'white', '9600 baud · through 1 kΩ to DFPlayer RX');
  wire(rail('a','L+'),audio['VCC (1)'],'red');
  wire(rail('a','L−'),audio['GND (7)'],'black');
  wire(audio['Pin 6 (speaker)'],speaker['Terminal 1'],'green','Speaker pair · Assumption – confirm jumper colour');
  wire(audio['Pin 8 (speaker)'],speaker['Terminal 2'],'green','Speaker pair · Assumption – confirm jumper colour');

  step = 11;
  const ee = part('a','AT24C256','eeprom',
    { SCL:'F45', SDA:'F46', VCC:'F47', GND:'F48', A0:'F49', A1:'F50', A2:'F51', WP:'F52' },
    { note: 'Assumption – confirm: these are labelled adapter contacts. If the module straps A0–A2/WP, verify them to ground.' });
  for (const [label,pin,strip,feed] of [['SCL',18,45,43],['SDA',23,46,44]]) {
    wire(pic('a',pin),ee[label],'blue','I²C bus · 4.7 kΩ pull-up if absent');
    part('a',label+' 4.7 kΩ pull-up','resistor',{ [label]:'I'+strip, '+5 V':'I'+feed },
      { note: 'Fit only if an equivalent pull-up is absent.' });
    wire(rail('a','L+'), { ...point('a','J'+feed), name:label+' pull-up 5 V side' }, 'red', 'Fit with external pull-up only');
  }
  wire(rail('a','L+'),ee.VCC,'red');
  for (const label of ['GND','A0','A1','A2','WP']) wire(rail('a','L−'),ee[label],'black',label === 'GND' ? 'Direct jumper' : 'Direct jumper if not grounded on module');

  const logButton = part('a','Log button','button',{ Signal:'H58', GND:'H60' },
    { note: 'Assumption – confirm: adapt the two terminal strips to the physical switch.' });
  part('a','LOG 10 kΩ pull-up','resistor',{ Signal:'I58', '+5 V':railNear('a','L+',58) });
  wire(logButton.Signal,pic('a',37),'yellow','Active LOW · 10 kΩ to +5 V');
  wire(rail('a','L−'),logButton.GND,'black');

  function assignments(board) {
    const minimumPins = {
      1:'10 kΩ pull-up · ICSP VPP', 11:'5 V · 100 nF to VSS 12', 12:'GND',
      13:'20 MHz crystal · 22 pF to GND', 14:'20 MHz crystal · 22 pF to GND',
      31:'GND', 32:'5 V · 100 nF to VSS 31', 39:'ICSP PGC', 40:'ICSP PGD'
    };
    const boardPins = board === 'b1' ? {
      18:'RC522 SCK · BSS138 #2 ch1', 19:'Green status LED · 330 Ω',
      20:'Red status LED · 330 Ω', 21:'Yellow admin LED · 330 Ω', 23:'RC522 MISO · BSS138 #1 ch3',
      24:'RC522 MOSI · BSS138 #2 ch2', 25:'R307 RXD · BSS138 #1 ch2', 26:'R307 TXD · BSS138 #1 ch1',
      30:'Link TX to PIC2 RC7 (26)', 33:'RC522 SDA/SS · BSS138 #2 ch3', 34:'RC522 RST · BSS138 #1 ch4',
      35:'ENROL button · pull-up', 37:'DELETE button · pull-up'
    } : {
      2:'LCD D4', 3:'LCD D5', 4:'LCD D6', 5:'LCD D7', 8:'LCD RS', 9:'LCD E',
      16:'Exit SG90 signal', 17:'Entry SG90 signal', 18:'AT24C256 SCL · pull-up',
      19:'FC-51 #1 OUT', 20:'FC-51 #2 OUT', 21:'FC-51 #3 OUT', 22:'FC-51 #4 OUT',
      23:'AT24C256 SDA · pull-up', 25:'DFPlayer RX · 1 kΩ series', 26:'Link RX from PIC1 RD7 (30)',
      27:'FC-51 #5 OUT', 28:'FC-51 #6 OUT', 29:'FC-51 #7 OUT', 30:'FC-51 #8 OUT',
      33:'Entry HC-SR04 TRIG', 34:'Entry HC-SR04 ECHO', 35:'Exit HC-SR04 TRIG',
      36:'Exit HC-SR04 ECHO · LVP off', 37:'Log button · pull-up'
    };
    const documentedFree = [7,10,15,24,38];
    return pinNames.slice(1).map((name,index) => {
      const number = index + 1;
      const use = minimumPins[number] || boardPins[number] ||
        (board === 'a' && documentedFree.includes(number) ? 'Free in §5' : 'No assignment in brief');
      return [number,name,(number <= 20 ? 'E'+(number+5) : 'F'+(46-number)),use];
    });
  }

  window.Parking = { steps, boards, colors, parts, wires, pinNames, assignments, point, textPoint, scenario, bom, issues, modelParts };
})();
