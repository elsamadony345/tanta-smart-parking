// Physical header order and routed channels from Parking-final-v4.sim1.
// Each channel gives the peripheral pin name and number, PIC1 DIP pin and driver.
window.ParkingShifters = {
  header: ['1', '2', 'V', 'GND', '3', '4'],
  modules: [
    { id: 'BSS1', number: 1, startCol: 38, lvRailCol: 39, role: 'FP, MISO, RST', channels: [
      { device: 'R307', pin: 'TXD', number: 3, pic: 26, toPIC: true },
      { device: 'R307', pin: 'RXD', number: 4, pic: 25 },
      { device: 'RC522', pin: 'MISO', number: 4, pic: 23, toPIC: true },
      { device: 'RC522', pin: 'RST', number: 7, pic: 34 }
    ] },
    { id: 'BSS2', number: 2, startCol: 49, lvRailCol: 51, role: 'SCK, MOSI, SDA', channels: [
      { device: 'RC522', pin: 'SCK', number: 2, pic: 18 },
      { device: 'RC522', pin: 'MOSI', number: 3, pic: 24 },
      { device: 'RC522', pin: 'SDA', number: 1, pic: 33 },
      null // HV4 and LV4 are externally open.
    ] }
  ]
};
