/* =====================================================================================
 *  Smart Parking - BOARD 1 (authentication)                    mikroC PRO for PIC
 *  PIC16F877A @ 20 MHz.  ONE file: add only this file to the mikroC project.
 *
 *  Recognises a person by FINGERPRINT (users, IDs 1..8) or RFID CARD (guests, IDs 9..12)
 *  and sends the ID to Board 2 over a one-wire link. Board 2 opens the gate, greets,
 *  logs. Board 1 has no LCD: all its prompts appear on Board 2's LCD.
 *
 *  mikroC PROJECT SETTINGS (Project -> Edit Project):
 *    MCU PIC16F877A, Oscillator Frequency 20.000000 MHz
 *    Oscillator HS, Watchdog OFF, Power-up Timer ON, Brown-out ON, LVP OFF,
 *    Data EE protection OFF, Flash write OFF, Code protection OFF
 *  Library Manager: SPI, UART, Software_UART, Button
 *
 *  PIN MAP - BOARD 1   (physical DIP-40 pin numbers; full table: README "Board 1 - physical pin table")
 *    RC3 SCK (18)  RC4 MISO (23)  RC5 MOSI (24)  RB0 SDA/CS (33)  RB1 RST (34) ... RC522 (3.3 V only!)
 *        MISO -> SN74LS245 A2->B2 + 2.2k pull-up -> RC4; SCK/MOSI/SDA/RST via 2.2k/3.3k dividers
 *    RC6 TX (25) -> 2.2k/3.3k divider -> R307 RXD     R307 TXD -> SN74LS245 A1->B1 + 2.2k pull-up -> RC7 RX (26)   (57600 baud)
 *    RD7 (30) ............ link TX -> Board 2 RC7 (pin 26) (9600) + shared GND   (RD6 (29) = unused soft-UART RX)
 *    RB2 (35) ............ ENROL button  (to GND, internal pull-up)
 *    RB4 (37) ............ DELETE button (to GND, internal pull-up)
 *    RD0 (19) / RD1 (20) / RD2 (21) ... LED green (OK) / red (denied) / yellow (admin), 330 Ohm to GND
 *    MCLR (1)  RB6 PGC (39)  RB7 PGD (40) ... ICSP; MCLR 10 kOhm to 5 V
 *    OSC1 (13) / OSC2 (14) 20 MHz + 22 pF; VDD 11/32, VSS 12/31 (100 nF per pair); all other pins unused
 *
 *  USERS
 *    fingerprint users  IDs 1..8   R307 slot = ID; names on Board 2 (same order)
 *    guest cards        IDs 9..12  card UID stored here; Board 2 shows "Guest 1".."Guest 4"
 *  ADMIN (one-shot, yellow LED on while it runs)
 *    ENROL  then tap a card = new guest,      or place a finger = new user
 *    DELETE then tap the card = delete guest, or place the finger = delete user
 *    hold ENROL + DELETE 3 s  = delete everyone
 *
 *  EEPROM (internal): 0x00..0x07 finger user 1..8 flag, 0x10..0x23 guest 1..4 (flag + UID)
 * ===================================================================================== */

/* ------------------------------- settings ------------------------------------------- */
#define N_FINGER_USERS   8
#define N_GUESTS         4
#define GUEST_ID_BASE    9
#define MAX_ID           12
#define ADMIN_WAIT       100     /* admin modes wait ~10-15 s for a card or finger */

/* Optional hard-coded guest cards (UIDs shown on Board 2 when an unknown card is tapped).
   {0,0,0,0} = empty. Stored in free guest slots at power-up. */
const unsigned char GUEST_SEEDS[N_GUESTS][4] = {
    {0x00, 0x00, 0x00, 0x00},    /* Guest 1, e.g. {0xA3, 0x1F, 0x5C, 0x9D} */
    {0x00, 0x00, 0x00, 0x00},    /* Guest 2 */
    {0x00, 0x00, 0x00, 0x00},    /* Guest 3 */
    {0x00, 0x00, 0x00, 0x00}     /* Guest 4 */
};

/* ------------------------------- pins ------------------------------------------------ */
#ifndef HOST_TEST
#define RC522_CS    PORTB.F0
#define RC522_RST   PORTB.F1
#define BTN_ENROL   PORTB.F2
#define BTN_DELETE  PORTB.F4
#define LED_GREEN   PORTD.F0
#define LED_RED     PORTD.F1
#define LED_ADMIN   PORTD.F2
#endif

/* ------------------------------- link protocol (same as Board 2) -------------------- */
#define LINK_START       0xAA
#define MSG_AUTH         'A'
#define MSG_DENIED       'D'
#define MSG_STATUS       'S'
#define MSG_SAVED        'N'
#define MSG_DELETED      'X'
#define MSG_ERROR        'E'
#define MSG_HELLO        'H'
#define MSG_UID_BASE     '0'
#define DENY_CARD        1
#define DENY_FINGER      2
#define ERR_R307         1
#define ERR_RC522        2
#define ST_REMOVE_FINGER 3
#define ST_AGAIN         4
#define ST_FAILED        5
#define ST_TIMEOUT       6
#define ST_LIST_FULL     7
#define ST_UNKNOWN_CARD  9
#define ST_FINGER_USED   10
#define ST_CLEARING      11
#define ST_ALL_DELETED   12
#define ST_ENROL_ANY     14
#define ST_DELETE_ANY    15
#define ST_UNKNOWN_FINGER 16
#define ST_CARD_KNOWN    17
#define ST_GUESTS_FULL   18

/* ------------------------------- R307 result codes ---------------------------------- */
#define FP_OK          0x00
#define FP_NO_FINGER   0x02
#define FP_NOT_FOUND   0x09
#define FP_BAD_ID      0x0B
#define FP_BAD_REPLY   0xFE
#define FP_TIMEOUT     0xFF
#define FP_LIB_SIZE    32

unsigned char rfid_ok, fp_ok;

/* ====================================================================================
 *  LINK TO BOARD 2 (software UART TX on RD7, 9600, 4-byte frames)
 * ==================================================================================== */
#ifndef HOST_TEST
void Link_Init() {
    Soft_UART_Init(&PORTD, 6, 7, 9600, 0);     /* RX RD6 (unused), TX RD7, not inverted */
}
void Link_Send(unsigned char type, unsigned char arg) {
    Soft_UART_Write(LINK_START);
    Soft_UART_Write(type);
    Soft_UART_Write(arg);
    Soft_UART_Write(type ^ arg ^ 0x55);
}
#endif
void Link_Status(unsigned char c) { Link_Send(MSG_STATUS, c); }

/* ====================================================================================
 *  INTERNAL EEPROM (datasheet sequence)
 * ==================================================================================== */
#ifndef HOST_TEST
unsigned char ee_read(unsigned char addr) {
    while (EECON1.F1) ;
    EEADR = addr;
    EECON1.F7 = 0;                  /* EEPGD = data EEPROM */
    EECON1.F0 = 1;                  /* RD */
    return EEDATA;
}
void ee_write(unsigned char addr, unsigned char v) {
    while (EECON1.F1) ;
    EEADR = addr;
    EEDATA = v;
    EECON1.F7 = 0;
    EECON1.F2 = 1;                  /* WREN */
    INTCON.F7 = 0;
    EECON2 = 0x55;
    EECON2 = 0xAA;
    EECON1.F1 = 1;                  /* WR */
    EECON1.F2 = 0;
}
#endif

/* ====================================================================================
 *  R307 FINGERPRINT (UART1 57600). Packet: EF 01 | FF FF FF FF | PID | LEN | data | SUM
 * ==================================================================================== */
#ifndef HOST_TEST
#define FP_T_BYTE   200             /* wait between reply bytes: 200 x 50 us = 10 ms */
#define FP_T_REPLY  20000           /* wait for the first byte: ~1 s */
#define FP_TRIES    100             /* wait for a finger: 100 x 200 ms = ~20 s */

unsigned char fp_cmd[8];
unsigned char fp_reply[8];

void fp_send(unsigned char n) {
    unsigned int len, sum;
    unsigned char i;
    len = n + 2;
    sum = 0x01 + (len >> 8) + (len & 0xFF);
    UART1_Write(0xEF); UART1_Write(0x01);
    for (i = 0; i < 4; i++) UART1_Write(0xFF);
    UART1_Write(0x01);
    UART1_Write(len >> 8);
    UART1_Write(len);
    for (i = 0; i < n; i++) { UART1_Write(fp_cmd[i]); sum += fp_cmd[i]; }
    UART1_Write(sum >> 8);
    UART1_Write(sum);
}

/* One byte within ticks x 50 us (registers used directly: keeps the call chain short). */
unsigned char fp_read_byte(unsigned char *value, unsigned int ticks) {
    while (1) {
        if (RCSTA.F1) { RCSTA.F4 = 0; RCSTA.F4 = 1; }      /* overrun: restart receiver */
        if (PIR1.F5) { *value = RCREG; return 1; }          /* RCIF */
        if (ticks == 0) return 0;
        ticks--;
        Delay_us(50);
    }
}

unsigned char fp_get_reply(unsigned int first_ticks) {
    unsigned char b, i, n;
    unsigned int len, sum, rsum;
    do {
        if (!fp_read_byte(&b, first_ticks)) return FP_TIMEOUT;
    } while (b != 0xEF);
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    if (b != 0x01) return FP_BAD_REPLY;
    for (i = 0; i < 4; i++) if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    if (b != 0x07) return FP_BAD_REPLY;
    sum = b;
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    len = (unsigned int)b << 8; sum += b;
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    len |= b; sum += b;
    if (len < 3 || len > 10) return FP_BAD_REPLY;
    n = len - 2;
    for (i = 0; i < n; i++) {
        if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
        fp_reply[i] = b; sum += b;
    }
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    rsum = (unsigned int)b << 8;
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    rsum |= b;
    if (rsum != sum) return FP_BAD_REPLY;
    return fp_reply[0];
}

unsigned char fp_command(unsigned char n) {
    unsigned char junk;
    if (RCSTA.F1) { RCSTA.F4 = 0; RCSTA.F4 = 1; }          /* overrun: restart receiver */
    while (PIR1.F5) junk = RCREG;                          /* throw away old bytes */
    fp_send(n);
    return fp_get_reply(FP_T_REPLY);
}

unsigned char fp_gen_img() { fp_cmd[0] = 0x01; return fp_command(1); }
unsigned char fp_img2tz(unsigned char buffer) { fp_cmd[0] = 0x02; fp_cmd[1] = buffer; return fp_command(2); }

unsigned char fp_search_lib(unsigned char buffer, unsigned int *id) {
    unsigned char r;
    fp_cmd[0] = 0x04; fp_cmd[1] = buffer;
    fp_cmd[2] = 0; fp_cmd[3] = 0;
    fp_cmd[4] = 0; fp_cmd[5] = FP_LIB_SIZE;
    r = fp_command(6);
    if (r == FP_OK) *id = ((unsigned int)fp_reply[1] << 8) | fp_reply[2];
    return r;
}

unsigned char fp_init() {
    unsigned char r = FP_TIMEOUT, i;
    UART1_Init(57600);
    Delay_ms(500);
    for (i = 0; i < 3; i++) {
        fp_cmd[0] = 0x13; fp_cmd[1] = 0; fp_cmd[2] = 0; fp_cmd[3] = 0; fp_cmd[4] = 0;   /* VfyPwd */
        r = fp_command(5);
        if (r == FP_OK) return FP_OK;
        Delay_ms(200);
    }
    return r;
}

unsigned char fp_identify(unsigned int *id) {      /* FP_NO_FINGER quickly if no finger */
    unsigned char r = fp_gen_img();
    if (r != FP_OK) return r;
    r = fp_img2tz(1);
    if (r != FP_OK) return r;
    return fp_search_lib(1, id);
}

unsigned char fp_capture(unsigned char buffer) {    /* wait for a finger -> buffer */
    unsigned char r, tries;
    for (tries = 0; tries < FP_TRIES; tries++) {
        r = fp_gen_img();
        if (r == FP_OK) return fp_img2tz(buffer);
        if (r != FP_NO_FINGER) return r;
        Delay_ms(200);
    }
    return FP_NO_FINGER;
}

unsigned char fp_wait_remove() {
    unsigned char r, tries;
    for (tries = 0; tries < FP_TRIES; tries++) {
        r = fp_gen_img();
        if (r == FP_NO_FINGER) return FP_OK;
        if (r != FP_OK) return r;
        Delay_ms(200);
    }
    return FP_TIMEOUT;
}

unsigned char fp_save(unsigned int id) {            /* buffer 1 + 2 -> template at id */
    unsigned char r;
    if (id >= FP_LIB_SIZE) return FP_BAD_ID;
    fp_cmd[0] = 0x05;                               /* RegModel */
    r = fp_command(1);
    if (r != FP_OK) return r;
    fp_cmd[0] = 0x06; fp_cmd[1] = 1; fp_cmd[2] = id >> 8; fp_cmd[3] = id;   /* Store */
    return fp_command(4);
}

unsigned char fp_delete(unsigned int id) {
    fp_cmd[0] = 0x0C; fp_cmd[1] = id >> 8; fp_cmd[2] = id; fp_cmd[3] = 0; fp_cmd[4] = 1;
    return fp_command(5);
}

unsigned char fp_delete_all() { fp_cmd[0] = 0x0D; return fp_command(1); }

/* ====================================================================================
 *  RC522 RFID (hardware SPI, mode 0, 312 kHz, conservative speed for first bring-up)
 * ==================================================================================== */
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
#define STATUS_OK       0
#define STATUS_TIMEOUT  1
#define STATUS_ERROR    2

unsigned char back_bits;
unsigned char rfid_last[4], rfid_present, rfid_misses;

unsigned char RC522_Read(unsigned char addr) {
    unsigned char val;
    RC522_CS = 0;
    SPI1_Write(((addr << 1) & 0x7E) | 0x80);
    val = SPI1_Read(0);
    RC522_CS = 1;
    return val;
}

void RC522_Write(unsigned char addr, unsigned char val) {
    RC522_CS = 0;
    SPI1_Write((addr << 1) & 0x7E);
    SPI1_Write(val);
    RC522_CS = 1;
}

unsigned char RC522_Transceive(unsigned char *snd, unsigned char snd_len,
                               unsigned char *back, unsigned char *back_len,
                               unsigned char last_bits) {
    unsigned char i, irq, n;
    unsigned int wait;
    RC522_Write(CommandReg, 0x00);                  /* Idle */
    RC522_Write(CommIrqReg, 0x7F);
    RC522_Write(FIFOLevelReg, 0x80);
    for (i = 0; i < snd_len; i++) RC522_Write(FIFODataReg, snd[i]);
    RC522_Write(BitFramingReg, last_bits);
    RC522_Write(CommandReg, 0x0C);                  /* Transceive */
    RC522_Write(BitFramingReg, last_bits | 0x80);   /* StartSend */
    wait = 2000;
    do {
        irq = RC522_Read(CommIrqReg);
        if (irq & 0x30) break;                      /* answered */
        if (irq & 0x01) return STATUS_TIMEOUT;      /* 25 ms, no card */
    } while (--wait);
    if (wait == 0) return STATUS_TIMEOUT;
    if (RC522_Read(ErrorReg) & 0x13) return STATUS_ERROR;
    n = RC522_Read(FIFOLevelReg);
    if (n > *back_len) return STATUS_ERROR;
    *back_len = n;
    for (i = 0; i < n; i++) back[i] = RC522_Read(FIFODataReg);
    back_bits = RC522_Read(ControlReg) & 0x07;
    return STATUS_OK;
}

unsigned char RC522_Request() {                     /* REQA */
    unsigned char c, atqa[2], len, st;
    RC522_Write(CollReg, RC522_Read(CollReg) & 0x7F);
    c = 0x26;
    len = 2;
    st = RC522_Transceive(&c, 1, atqa, &len, 7);
    if (st != STATUS_OK) return st;
    if (len != 2 || back_bits != 0) return STATUS_ERROR;
    return STATUS_OK;
}

unsigned char RC522_Anticoll(unsigned char *uid) {  /* 4-byte UID + BCC */
    unsigned char c[2], back[5], len, st, i;
    RC522_Write(CollReg, RC522_Read(CollReg) & 0x7F);
    c[0] = 0x93; c[1] = 0x20;
    len = 5;
    st = RC522_Transceive(c, 2, back, &len, 0);
    if (st != STATUS_OK) return st;
    if (len != 5) return STATUS_ERROR;
    if ((back[0] ^ back[1] ^ back[2] ^ back[3]) != back[4]) return STATUS_ERROR;
    if (back[0] == 0x88) return STATUS_ERROR;      /* 7-byte UID card: not supported */
    for (i = 0; i < 4; i++) uid[i] = back[i];
    return STATUS_OK;
}

unsigned char RFID_Init() {                         /* returns VersionReg (0x91/0x92 OK) */
    unsigned char t;
    TRISB.F0 = 0; TRISB.F1 = 0;
    RC522_CS = 1;
    RC522_RST = 0; Delay_ms(50);
    RC522_RST = 1; Delay_ms(50);
    /* 312 kHz (Fosc/64): conservative speed for first bring-up. With an LS245 + 2.2k
       pull-up on MISO and 2.2k/3.3k dividers on SCK/MOSI, DIV16 (1.25 MHz) is electrically
       fine but NOT yet tested. */
    SPI1_Init_Advanced(_SPI_MASTER_OSC_DIV64, _SPI_DATA_SAMPLE_MIDDLE,
                       _SPI_CLK_IDLE_LOW, _SPI_HIGH_2_LOW);     /* mode 0, 312 kHz */
    RC522_Write(CommandReg, 0x0F);                  /* soft reset */
    Delay_ms(50);
    RC522_Write(TModeReg, 0x80);                    /* 25 ms timeout */
    RC522_Write(TPrescalerReg, 0xA9);
    RC522_Write(TReloadRegH, 0x03);
    RC522_Write(TReloadRegL, 0xE8);
    RC522_Write(TxASKReg, 0x40);
    RC522_Write(ModeReg, 0x3D);
    t = RC522_Read(TxControlReg);
    if ((t & 0x03) != 0x03) RC522_Write(TxControlReg, t | 0x03);   /* antenna on */
    rfid_present = 0; rfid_misses = 0;
    return RC522_Read(VersionReg);
}

/* 1 ONCE when a new card is put on the reader (UID -> uid[0..3]); 0 otherwise. */
unsigned char RFID_GetCard(unsigned char *uid) {
    unsigned char tmp[4], i, same;
    if (RC522_Request() != STATUS_OK || RC522_Anticoll(tmp) != STATUS_OK) {
        if (rfid_misses < 3) rfid_misses++;
        if (rfid_misses >= 3) rfid_present = 0;     /* card removed */
        return 0;
    }
    rfid_misses = 0;
    same = 1;
    for (i = 0; i < 4; i++) if (tmp[i] != rfid_last[i]) same = 0;
    if (rfid_present && same) return 0;
    for (i = 0; i < 4; i++) { rfid_last[i] = tmp[i]; uid[i] = tmp[i]; }
    rfid_present = 1;
    return 1;
}
#endif   /* HOST_TEST: drivers */

/* ====================================================================================
 *  USERS: fingerprint users 1..8 (flags) and guest cards 9..12 (UIDs)
 * ==================================================================================== */
#define FLAG_USED   0xA5
#define FLAG_EMPTY  0xFF
#define GUEST_BASE  0x10
#define GUEST_REC   5

unsigned char Finger_IsUsed(unsigned int id) {
    if (id < 1 || id > N_FINGER_USERS) return 0;
    return ee_read(id - 1) == FLAG_USED;
}

unsigned char Finger_NextFree() {
    unsigned char id;
    for (id = 1; id <= N_FINGER_USERS; id++) if (!Finger_IsUsed(id)) return id;
    return 0;
}

void Finger_Set(unsigned char id, unsigned char flag) {
    if (id >= 1 && id <= N_FINGER_USERS) ee_write(id - 1, flag);
}

unsigned char Guest_FindByCard(unsigned char *uid) {     /* -> ID 9..12 or 0 */
    unsigned char g, j, a, match;
    for (g = 0; g < N_GUESTS; g++) {
        a = GUEST_BASE + g * GUEST_REC;
        if (ee_read(a) != FLAG_USED) continue;
        match = 1;
        for (j = 0; j < 4; j++) if (ee_read(a + 1 + j) != uid[j]) { match = 0; break; }
        if (match) return GUEST_ID_BASE + g;
    }
    return 0;
}

unsigned char Guest_Add(unsigned char *uid) {            /* -> new ID, 0 = full */
    unsigned char g, j, a;
    for (g = 0; g < N_GUESTS; g++) {
        a = GUEST_BASE + g * GUEST_REC;
        if (ee_read(a) == FLAG_USED) continue;
        for (j = 0; j < 4; j++) ee_write(a + 1 + j, uid[j]);
        ee_write(a, FLAG_USED);                           /* flag last: power-cut safe */
        return GUEST_ID_BASE + g;
    }
    return 0;
}

void Guest_Delete(unsigned char id) {
    if (id < GUEST_ID_BASE || id > MAX_ID) return;
    ee_write(GUEST_BASE + (id - GUEST_ID_BASE) * GUEST_REC, FLAG_EMPTY);
}

unsigned char User_Count() {
    unsigned char i, n = 0;
    for (i = 1; i <= N_FINGER_USERS; i++) if (Finger_IsUsed(i)) n++;
    for (i = 0; i < N_GUESTS; i++) if (ee_read(GUEST_BASE + i * GUEST_REC) == FLAG_USED) n++;
    return n;
}

void User_ClearAll() {
    unsigned char i;
    for (i = 1; i <= N_FINGER_USERS; i++) Finger_Set(i, FLAG_EMPTY);
    for (i = 0; i < N_GUESTS; i++) ee_write(GUEST_BASE + i * GUEST_REC, FLAG_EMPTY);
    if (fp_ok) fp_delete_all();
}

void User_SeedDefaults() {                                /* hard-coded guest cards */
    unsigned char i, j, uid[4], blank;
    for (i = 0; i < N_GUESTS; i++) {
        blank = 1;
        for (j = 0; j < 4; j++) { uid[j] = GUEST_SEEDS[i][j]; if (uid[j]) blank = 0; }
        if (blank || Guest_FindByCard(uid)) continue;
        if (Guest_Add(uid) == 0) return;
    }
}

/* ====================================================================================
 *  ADMIN MODES (one-shot)
 * ==================================================================================== */
#define ENROL_OK      1
#define ENROL_FAILED  0
#define ENROL_USED    2

/* Enrols the finger that is on the sensor NOW (GenImg already OK) into slot `slot`. */
unsigned char FP_Enroll(unsigned char slot) {
    unsigned int found;
    if (fp_img2tz(1) != FP_OK) { fp_wait_remove(); return ENROL_FAILED; }
    if (fp_search_lib(1, &found) == FP_OK && found != slot && Finger_IsUsed(found)) {
        fp_wait_remove();
        return ENROL_USED;                                /* already someone's finger */
    }
    Link_Status(ST_REMOVE_FINGER);
    if (fp_wait_remove() != FP_OK) return ENROL_FAILED;
    Link_Status(ST_AGAIN);
    if (fp_capture(2) != FP_OK) return ENROL_FAILED;
    if (fp_save(slot) != FP_OK) return ENROL_FAILED;
    fp_wait_remove();
    return ENROL_OK;
}

unsigned char AddUser_Mode() {                            /* card -> guest, finger -> user */
    unsigned char uid[4], id, t, r;
    Link_Status(ST_ENROL_ANY);
    for (t = 0; t < ADMIN_WAIT; t++) {
        if (rfid_ok && RFID_GetCard(uid)) {
            if (Guest_FindByCard(uid)) { Link_Status(ST_CARD_KNOWN); return 0; }
            id = Guest_Add(uid);
            if (id == 0) { Link_Status(ST_GUESTS_FULL); return 0; }
            Link_Send(MSG_SAVED, id);
            return id;
        }
        if (fp_ok) {
            r = fp_gen_img();
            if (r == FP_OK) {
                id = Finger_NextFree();
                if (id == 0) { Link_Status(ST_LIST_FULL); fp_wait_remove(); return 0; }
                r = FP_Enroll(id);
                if (r == ENROL_USED) { Link_Status(ST_FINGER_USED); return 0; }
                if (r != ENROL_OK)   { Link_Status(ST_FAILED); return 0; }
                Finger_Set(id, FLAG_USED);
                Link_Send(MSG_SAVED, id);
                return id;
            }
        }
        Delay_ms(100);
    }
    Link_Status(ST_TIMEOUT);
    return 0;
}

void DeleteUser_Mode() {                                  /* tap the card or place the finger */
    unsigned char uid[4], id, t, r;
    unsigned int found;
    Link_Status(ST_DELETE_ANY);
    for (t = 0; t < ADMIN_WAIT; t++) {
        if (rfid_ok && RFID_GetCard(uid)) {
            id = Guest_FindByCard(uid);
            if (id) { Guest_Delete(id); Link_Send(MSG_DELETED, id); }
            else    Link_Status(ST_UNKNOWN_CARD);
            return;
        }
        if (fp_ok && fp_gen_img() == FP_OK) {
            r = fp_img2tz(1);
            if (r == FP_OK) r = fp_search_lib(1, &found);
            if (r == FP_OK && Finger_IsUsed(found)) {
                fp_delete(found);
                Finger_Set(found, FLAG_EMPTY);
                Link_Send(MSG_DELETED, found);
            } else {
                Link_Status(ST_UNKNOWN_FINGER);
            }
            fp_wait_remove();
            return;
        }
        Delay_ms(100);
    }
    Link_Status(ST_TIMEOUT);
}

/* ====================================================================================
 *  NORMAL MODE
 * ==================================================================================== */
void blink(unsigned char green) {
    if (green) LED_GREEN = 1; else LED_RED = 1;
    Delay_ms(300);
    LED_GREEN = 0; LED_RED = 0;
}

void handle_card(unsigned char *uid) {
    unsigned char id = Guest_FindByCard(uid), i;
    if (id) {
        Link_Send(MSG_AUTH, id);
        blink(1);
    } else {
        Link_Send(MSG_DENIED, DENY_CARD);
        for (i = 0; i < 4; i++) Link_Send(MSG_UID_BASE + i, uid[i]);   /* UID on Board 2's LCD */
        blink(0);
    }
}

void handle_finger() {
    unsigned int fid;
    unsigned char r = fp_identify(&fid);
    if (r == FP_NO_FINGER) return;
    if (r == FP_OK && Finger_IsUsed(fid)) {
        Link_Send(MSG_AUTH, fid);
        blink(1);
        fp_wait_remove();                                 /* report once per touch */
    } else if (r == FP_OK || r == FP_NOT_FOUND) {
        Link_Send(MSG_DENIED, DENY_FINGER);
        blink(0);
        fp_wait_remove();
    } else if (r == FP_TIMEOUT || r == FP_BAD_REPLY) {
        fp_ok = 0;                                        /* sensor lost: retry later */
        Link_Send(MSG_ERROR, ERR_R307);
    }
}

#define ACT_NONE    0
#define ACT_ENROL   1
#define ACT_DELETE  2
#define ACT_CLEAR   3

unsigned char handle_buttons() {
    unsigned int held;
    if (BTN_ENROL == 0 && BTN_DELETE == 0) {             /* both: clear all after 3 s */
        for (held = 0; held < 300 && BTN_ENROL == 0 && BTN_DELETE == 0; held++) Delay_ms(10);
        if (held >= 300) return ACT_CLEAR;
        return ACT_NONE;
    }
    if (Button(&PORTB, 2, 30, 0)) {
        while (BTN_ENROL == 0) { if (BTN_DELETE == 0) return ACT_NONE; }
        return ACT_ENROL;
    }
    if (Button(&PORTB, 4, 30, 0)) {
        while (BTN_DELETE == 0) { if (BTN_ENROL == 0) return ACT_NONE; }
        return ACT_DELETE;
    }
    return ACT_NONE;
}

#ifndef HOST_TEST
void main() {
    unsigned char uid[4], version, act;
    unsigned int retry = 0;

    ADCON1 = 0x06;                       /* all digital */
    CMCON  = 0x07;
    OPTION_REG.F7 = 0;                   /* PORTB pull-ups on (buttons to GND) */
    TRISB.F2 = 1; TRISB.F4 = 1;
    TRISD.F0 = 0; TRISD.F1 = 0; TRISD.F2 = 0;
    LED_GREEN = 0; LED_RED = 0; LED_ADMIN = 1;

    Link_Init();
    Delay_ms(1500);                      /* let Board 2 finish its start-up */

    version = RFID_Init();
    rfid_ok = (version != 0x00 && version != 0xFF);
    if (!rfid_ok) Link_Send(MSG_ERROR, ERR_RC522);

    fp_ok = (fp_init() == FP_OK);
    if (!fp_ok) Link_Send(MSG_ERROR, ERR_R307);

    User_SeedDefaults();
    Link_Send(MSG_HELLO, User_Count());
    LED_ADMIN = 0;

    while (1) {
        if (rfid_ok && RFID_GetCard(uid)) handle_card(uid);
        if (fp_ok) handle_finger();

        act = handle_buttons();
        if (act == ACT_ENROL) {
            LED_ADMIN = 1; AddUser_Mode(); LED_ADMIN = 0;
        } else if (act == ACT_DELETE) {
            LED_ADMIN = 1; DeleteUser_Mode(); LED_ADMIN = 0;
        } else if (act == ACT_CLEAR) {
            LED_ADMIN = 1;
            Link_Status(ST_CLEARING);
            User_ClearAll();
            Link_Status(ST_ALL_DELETED);
            while (BTN_ENROL == 0 || BTN_DELETE == 0) ;
            LED_ADMIN = 0;
        }

        if (!fp_ok && ++retry >= 500) {  /* sensor missing: try again every ~10 s */
            retry = 0;
            fp_ok = (fp_init() == FP_OK);
        }
        Delay_ms(20);
    }
}
#endif
