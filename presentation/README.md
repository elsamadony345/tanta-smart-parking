# Smart Parking presentation

Double-click [index.html](index.html) in a browser. The 30-slide deck runs offline from `file://` with its bundled scripts, font, diagrams, CAD, audio and Tanta Burners walkthrough. The garage and the hardware models use WebGL. The interactive SVG schematics also work without WebGL. Firmware links point to the source revision used for the excerpts. The TI SN74LS245N datasheet is bundled locally, and other datasheet links resolve within the surrounding repository.

Use **← / →** or **Space** to move through the deck, **All slides** to jump to a named slide and **F** for fullscreen. Drag the garage to orbit and scroll to zoom. **Replay** restarts the garage animation and its demo clip where available. The header links to the [build guide](guide.html).

## Programming both PICs

[Programming the PICs with Tanta Burners](index.html#programming-pics) follows the two minimum-system slides. Keyboard and carousel controls step through USB detection, ZIF placement, HEX selection, programming, readback and a device ID error. The screenshots follow the deck theme and the demo video plays from disk. The same walkthrough is in [build step 3](guide.html#programming-pics).

Label the XC8 production images `board1.hex` and `board2.hex`. Check for `0x3F72` with HS oscillator, WDT off, PWRTE on, BOR on and LVP off. The bundled screenshots and video show the app’s servo-test simulation.

## Tracing a wire

- Each hardware slide opens in **3D model**. Drag to rotate, scroll to zoom, and right-drag to pan. **2D schematic** opens the orthogonal drawing and **Split** displays both views with the same active trace.
- Hover a wire, tag or legend row to highlight it. Click to hold the trace, use **Focus wire** to zoom to the pinned route, or use **Next wire ▶** to step through the legend. **Reset view** restores the starting camera and clears the trace. Press **Esc** or click an empty part of the diagram to clear the trace.
- **Show power** reveals additional rail jumpers or taps. The buses identify 5 V logic, common GND and 3.3 V, with a separate 5 V servo rail where applicable. Numbered signals use matching trace colours in both views. Physical power jumpers follow the brief’s red, orange and black convention.
- The pin-1 row reads 1 through 20 and the facing row reads 40 through 21. Bay 1 and Bay 2 connect to the pin-1 side. Bays 3–8 connect across the DIP channel, in the left-to-right order 8, 7, 6, 5, 4, 3. The side legend identifies the endpoints and any divider, shifter or series resistor along the route.
- On car-journey slides, **Wiring overview** and **2D schematic** sit below the garage and the active LCD.

## Car journey

The live panel and the close-up of the LCD mounted on the CAD model show the same 16-character lines. The example clock reads 14:32. The firmware refreshes the idle LCD every second and restores it after a three-second message hold.

| Moment | Free to admit | Occupied | In transit | LCD |
| --- | ---: | ---: | ---: | --- |
| Idle before entry | 05 | 03 | 00 | `SMART PARKING` / `FREE: 05   14:32` |
| Entry authorised | 04 | 03 | 01 | `WELCOME!` / `User 01` for 3 s |
| Car driving to Bay 2 | 04 | 03 | 01 | `SMART PARKING` / `FREE: 04   14:32` |
| Bay 2 becomes occupied | 04 | 04 | 00 | `SMART PARKING` / `FREE: 04   14:32` |
| Bay 2 clears before exit | 05 | 03 | 00 | `FREE: 05` at the next idle refresh, then the exit scan prompt |
| Exit authorised | 05 | 03 | 00 | `GOODBYE!` / `User 01` for 3 s, then `FREE: 05` |
| Unknown fingerprint | 05 | 03 | 00 | `ACCESS DENIED` / `Unknown finger` for 3 s, then `FREE: 05` |
| Later, the final bay fills | 00 | 08 | 00 | `PARKING FULL!` / `NO FREE SPACES` |

The displayed admission count is `max(0, countFree() - carsInTransit)`. Entry reserves one place. When an IR sensor reports a new occupied bay, both physical free bays and transit fall by one, leaving admission availability unchanged. The firmware clears any outstanding transit reservations 60 seconds after the last admitted entry.

## Assumptions and build notes

- **ASSUMPTION** Occupancy, the 14:32 clock and the car motions are examples. The car journey uses the project’s assembled garage CAD and User 01, an enrolled fingerprint user who scans the same finger at both gates. Guest cards occupy IDs 9–12 and play the generic welcome 0001.
- **ASSUMPTION** Wiring views are teaching layouts with illustrative jumper lengths and module positions. Board 1 follows the 4 December wiring reference. Two SN74LS245N outputs use 2.2 kΩ pull-ups and five 2.2 kΩ / 3.3 kΩ dividers lower PIC outputs to 3.0 V. Run the guide’s bring-up checks to verify the board on the bench.
- **ASSUMPTION** Browser demo audio is synthesized for tracks 0011, 0100 and 0101. The firmware’s DFPlayer command `0x03` plays by card file order. Physical playback depends on the installed files.
- Sensor polarity, power implementation, servo endpoints and level shifters still require the bench checks in the build guide.
