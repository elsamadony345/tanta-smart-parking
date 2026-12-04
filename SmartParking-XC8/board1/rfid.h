/* rfid.h - RC522 / MFRC522 card reader (Role 2, Smart Parking, Board 1)
 * Ported from mikroC to XC8 + EasyPIC-XC8. Function names unchanged.
 *
 * Wiring: SCK -> RC3   MISO -> RC4   MOSI -> RC5   SDA(CS) -> RB0   RST -> RB1   IRQ: not used
 *         3V3 -> 3.3 V regulator (AMS1117), NEVER 5 V. The PIC is 5 V:
 *         MISO via SN74LS245 A2->B2 + 2.2k pull-up to 5 V (RC4 is a Schmitt input, needs ~4 V);
 *         SCK/MOSI/SDA/RST via 2.2k/3.3k dividers (5 V -> 3.0 V).
 *
 *   RFID_Init();          once at start-up; returns the chip version (0x91 or 0x92 = OK,
 *                         0x00 / 0xFF = not connected or no power)
 *   RFID_GetCard(uid);    main loop: returns 1 ONCE per new card, UID in uid[0..3]
 * Cards with a 7-byte UID are ignored (use the 4-byte MIFARE Classic cards of the kit).  */
#ifndef RFID_H
#define RFID_H

#define RC522_CS             RB0_bit
#define RC522_CS_Direction   TRISB0_bit
#define RC522_RST            RB1_bit
#define RC522_RST_Direction  TRISB1_bit

/* MFRC522 registers */
#define CommandReg    0x01
#define CommIrqReg    0x04
#define ErrorReg      0x06
#define FIFODataReg   0x09
#define FIFOLevelReg  0x0A
#define ControlReg    0x0C
#define BitFramingReg 0x0D
#define CollReg       0x0E
#define ModeReg       0x11
#define TxControlReg  0x14
#define TxASKReg      0x15
#define TModeReg      0x2A
#define TPrescalerReg 0x2B
#define TReloadRegH   0x2C
#define TReloadRegL   0x2D
#define VersionReg    0x37

#define PCD_Idle       0x00
#define PCD_Transceive 0x0C
#define PCD_SoftReset  0x0F
#define PICC_REQA      0x26
#define PICC_SEL_CL1   0x93

#define STATUS_OK       0
#define STATUS_TIMEOUT  1   /* no card answered */
#define STATUS_ERROR    2   /* a card answered but something was wrong */
#define STATUS_LONG_UID 3   /* 7-byte UID card (not supported) */

static unsigned char back_bits;     /* valid bits in the last received byte (0 = all 8) */
static unsigned char rc522_error;   /* ErrorReg value of the last error */

static unsigned char RC522_Read(unsigned char addr) {
    unsigned char val;
    RC522_CS = 0;
    SPI1_Write((unsigned char)(((addr << 1) & 0x7Eu) | 0x80u));   /* bit7 = 1: read */
    val = SPI1_Read(0);
    RC522_CS = 1;
    return val;
}

static void RC522_Write(unsigned char addr, unsigned char val) {
    RC522_CS = 0;
    SPI1_Write((unsigned char)((addr << 1) & 0x7Eu));             /* bit7 = 0: write */
    SPI1_Write(val);
    RC522_CS = 1;
}

static void RC522_AntennaOn(void) {
    unsigned char t = RC522_Read(TxControlReg);
    if ((t & 0x03u) != 0x03u) RC522_Write(TxControlReg, (unsigned char)(t | 0x03u));
}

/* Same start-up values as the Arduino MFRC522 library (PCD_Init). */
static void RC522_Init(void) {
    RC522_Write(CommandReg, PCD_SoftReset);
    Delay_ms(50);
    RC522_Write(TModeReg, 0x80);        /* timer: 25 us per tick x 1000 = 25 ms timeout */
    RC522_Write(TPrescalerReg, 0xA9);
    RC522_Write(TReloadRegH, 0x03);
    RC522_Write(TReloadRegL, 0xE8);
    RC522_Write(TxASKReg, 0x40);        /* 100 % ASK (MIFARE) */
    RC522_Write(ModeReg, 0x3D);         /* CRC preset 0x6363 */
    RC522_AntennaOn();
}

static unsigned char RC522_Transceive(unsigned char *send, unsigned char send_len,
                                      unsigned char *back, unsigned char *back_len,
                                      unsigned char last_bits) {
    unsigned char i, irq, n;
    unsigned int wait;

    RC522_Write(CommandReg, PCD_Idle);
    RC522_Write(CommIrqReg, 0x7F);
    RC522_Write(FIFOLevelReg, 0x80);
    for (i = 0; i < send_len; i++) RC522_Write(FIFODataReg, send[i]);
    RC522_Write(BitFramingReg, last_bits);
    RC522_Write(CommandReg, PCD_Transceive);
    RC522_Write(BitFramingReg, (unsigned char)(last_bits | 0x80u));   /* StartSend */

    wait = 2000;
    do {
        irq = RC522_Read(CommIrqReg);
        if (irq & 0x30u) break;                    /* RxIRq / IdleIRq: answered */
        if (irq & 0x01u) return STATUS_TIMEOUT;    /* TimerIRq: 25 ms, no answer */
    } while (--wait);
    if (wait == 0u) return STATUS_TIMEOUT;

    rc522_error = RC522_Read(ErrorReg);
    if (rc522_error & 0x13u) return STATUS_ERROR;

    n = RC522_Read(FIFOLevelReg);
    if (n > *back_len) return STATUS_ERROR;
    *back_len = n;
    for (i = 0; i < n; i++) back[i] = RC522_Read(FIFODataReg);
    back_bits = RC522_Read(ControlReg) & 0x07u;
    return STATUS_OK;
}

static unsigned char RC522_Request(unsigned char *atqa) {     /* REQA */
    unsigned char cmd, len, st;
    RC522_Write(CollReg, RC522_Read(CollReg) & 0x7Fu);
    cmd = PICC_REQA;
    len = 2;
    st = RC522_Transceive(&cmd, 1, atqa, &len, 7);              /* 7-bit short frame */
    if (st != STATUS_OK) return st;
    if (len != 2u || back_bits != 0u) return STATUS_ERROR;
    return STATUS_OK;
}

static unsigned char RC522_Anticoll(unsigned char *uid) {     /* UID + BCC, cascade 1 */
    unsigned char cmd[2], back[5];
    unsigned char len, st, i, bcc;
    RC522_Write(CollReg, RC522_Read(CollReg) & 0x7Fu);
    cmd[0] = PICC_SEL_CL1;
    cmd[1] = 0x20;
    len = 5;
    st = RC522_Transceive(cmd, 2, back, &len, 0);
    if (st != STATUS_OK) return st;
    if (len != 5u) return STATUS_ERROR;
    bcc = back[0] ^ back[1] ^ back[2] ^ back[3];
    if (bcc != back[4]) return STATUS_ERROR;
    if (back[0] == 0x88u) return STATUS_LONG_UID;              /* cascade tag: 7-byte UID */
    for (i = 0; i < 4u; i++) uid[i] = back[i];
    return STATUS_OK;
}

/* ===== card reading for the main program ===== */

#define RFID_MISS_LIMIT 3

static unsigned char rfid_last[4];
static unsigned char rfid_present;
static unsigned char rfid_misses;

/* Returns the VersionReg value: 0x91 / 0x92 = genuine chip found. */
static unsigned char RFID_Init(void) {
    RC522_CS_Direction  = 0;
    RC522_RST_Direction = 0;
    RC522_CS = 1;
    RC522_RST = 0; Delay_ms(50);         /* hardware reset */
    RC522_RST = 1; Delay_ms(50);
    /* 312 kHz (Fosc/64): conservative speed for first bring-up. With an LS245 + 2.2k
       pull-up on MISO and 2.2k/3.3k dividers on SCK/MOSI, DIV16 (1.25 MHz) is electrically
       fine but NOT yet tested. */
    SPI1_Init_Advanced(_SPI_MASTER_OSC_DIV64, _SPI_DATA_SAMPLE_MIDDLE,
                       _SPI_CLK_IDLE_LOW, _SPI_ACTIVE_2_IDLE);
    RC522_Init();
    rfid_present = 0;
    rfid_misses = 0;
    return RC522_Read(VersionReg);
}

/* 1 ONCE when a new card is put on the reader (UID -> uid[0..3]); 0 otherwise. */
static unsigned char RFID_GetCard(unsigned char *uid) {
    unsigned char atqa[2], tmp[4];
    unsigned char i, same;

    if (RC522_Request(atqa) != STATUS_OK || RC522_Anticoll(tmp) != STATUS_OK) {
        if (rfid_misses < RFID_MISS_LIMIT) rfid_misses++;
        if (rfid_misses >= RFID_MISS_LIMIT) rfid_present = 0;   /* card removed */
        return 0;
    }
    rfid_misses = 0;

    same = 1;
    for (i = 0; i < 4u; i++) if (tmp[i] != rfid_last[i]) same = 0;
    if (rfid_present && same) return 0;                         /* still the same card */

    for (i = 0; i < 4u; i++) { rfid_last[i] = tmp[i]; uid[i] = tmp[i]; }
    rfid_present = 1;
    return 1;
}

#endif
