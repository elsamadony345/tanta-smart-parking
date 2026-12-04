/* =====================================================================================
 *  Smart Parking - BOARD 2 (gates, spots, LCD, voice, log)       mikroC PRO for PIC
 *  PIC16F877A @ 20 MHz.  ONE file: add only this file to the mikroC project.
 *
 *  Same behaviour and pins as the XC8 version (SmartParking-XC8/board2), ported to mikroC.
 *  Board 1 says WHO was recognised (user ID over the link). Board 2 decides entry or exit
 *  from which lane's HC-SR04 sees a car, checks free spots, opens the arm, greets by name
 *  and voice, and logs the event with the time.
 *
 *  mikroC PROJECT SETTINGS (Project -> Edit Project):
 *    MCU PIC16F877A, Oscillator Frequency 20.000000 MHz
 *    Oscillator HS, Watchdog OFF, Power-up Timer ON, Brown-out ON, LVP OFF,
 *    Data EE protection OFF, Flash write OFF, Code protection OFF
 *  Library Manager: Lcd, Lcd_Constants, I2C, UART   (no others needed)
 *
 *  PIN MAP - BOARD 2
 *    RD0..RD7 ........ spot IR sensors 1..8 (FC-51 OUT, LOW = car)
 *    RC2 / RC1 ....... entry / exit servo signal
 *    RC6 TX .......... DFPlayer RX (through 1 kOhm)   } same UART, 9600 baud
 *    RC7 RX .......... link from Board 1 (PIC1 RD7)   }  (join the GNDs of both boards)
 *    RC3 SCL, RC4 SDA  AT24C256 (4.7 kOhm pull-ups to 5 V, A0..A2 and WP to GND)
 *    RE0 RS, RE1 EN, RA0..RA3 D4..D7 ... LCD 16x2 (R/W to GND, 10 k pot on V0)
 *    RB0 TRIG / RB1 ECHO ... HC-SR04 entry      RB2 TRIG / RB3 ECHO ... HC-SR04 exit
 *    RB4 ............. LOG button to GND (each press = an older event)
 *    RB6 RB7 MCLR .... ICSP; MCLR 10 kOhm to 5 V
 *
 *  SD CARD (DFPlayer): folder "MP3" in the root, files 0001.mp3 ... (4 digits first):
 *    0001 guest welcome, 0002 denied, 0011..0018 user 1..8 greeting, 0100 lot full,
 *    0101 goodbye
 *    (command 0x12 = play /MP3/nnnn by its NUMBER, not by copy order)
 *
 *  Before power-up: both lanes EMPTY (the HC-SR04s measure the floor at start-up).
 * ===================================================================================== */

/* ------------------------------- settings ------------------------------------------- */
#define DF_VOLUME        20      /* 0..30 */
#define CLOSED_US        1443    /* servo pulse, arm closed  (calibrate on the real servo) */
#define OPEN_US          2000    /* servo pulse, arm open                                   */
#define CLOCK_START_H    12      /* clock at power-up (there is no RTC)                     */
#define CLOCK_START_M    0
#define N_FINGER_USERS   8       /* IDs 1..8  = fingerprint users (names below)            */
#define N_GUESTS         4       /* IDs 9..12 = guest cards ("Guest 1".."Guest 4")       */
#define GUEST_ID_BASE    9
#define MAX_USERS        12      /* highest ID */
#define N_SPOTS          8
#define CAR_PRESENT      0       /* FC-51 OUT level when a car is there (0 = LOW)           */
#define SONAR_MARGIN_MM  15      /* car = echo this much shorter than the empty floor       */

/* ------------------------------- pins / bits ---------------------------------------- */
#ifndef HOST_TEST
sbit LCD_RS at RE0_bit;
sbit LCD_EN at RE1_bit;
sbit LCD_D4 at RA0_bit;
sbit LCD_D5 at RA1_bit;
sbit LCD_D6 at RA2_bit;
sbit LCD_D7 at RA3_bit;
sbit LCD_RS_Direction at TRISE0_bit;
sbit LCD_EN_Direction at TRISE1_bit;
sbit LCD_D4_Direction at TRISA0_bit;
sbit LCD_D5_Direction at TRISA1_bit;
sbit LCD_D6_Direction at TRISA2_bit;
sbit LCD_D7_Direction at TRISA3_bit;

#define SERVO_ENTRY_PIN  PORTC.F2
#define SERVO_EXIT_PIN   PORTC.F1
#define TRIG_ENTRY       PORTB.F0
#define ECHO_ENTRY       PORTB.F1
#define TRIG_EXIT        PORTB.F2
#define ECHO_EXIT        PORTB.F3
#define BTN_LOG          PORTB.F4
#define F_GIE            INTCON.F7
#define F_PEIE           INTCON.F6
#define F_T0IF           INTCON.F2
#define F_TMR1IF         PIR1.F0
#define F_TMR1IE         PIE1.F0
#define F_TXIF           PIR1.F4
#define F_RCIF           PIR1.F5
#define F_RCIE           PIE1.F5
#define F_OERR           RCSTA.F1
#define F_CREN           RCSTA.F4
#endif

/* ------------------------------- link protocol (same as Board 1) -------------------- */
#define LINK_START       0xAA
#define MSG_AUTH         'A'     /* arg = user ID                       */
#define MSG_DENIED       'D'     /* arg = 1 card, 2 finger              */
#define MSG_STATUS       'S'     /* arg = ST_* admin prompt             */
#define MSG_SAVED        'N'     /* arg = user ID added                 */
#define MSG_DELETED      'X'     /* arg = user ID deleted               */
#define MSG_ERROR        'E'     /* arg = 1 R307, 2 RC522               */
#define MSG_HELLO        'H'     /* arg = users stored                  */
#define MSG_UID_BASE     '0'     /* '0'..'3' = UID bytes of an unknown card */
#define DENY_FINGER      2
#define ERR_R307         1
#define ST_ENROL_SCAN    1
#define ST_PLACE_FINGER  2
#define ST_REMOVE_FINGER 3
#define ST_AGAIN         4
#define ST_FAILED        5
#define ST_TIMEOUT       6
#define ST_LIST_FULL     7
#define ST_DELETE_SCAN   8
#define ST_UNKNOWN_CARD  9
#define ST_FINGER_USED   10
#define ST_CLEARING      11
#define ST_ALL_DELETED   12
#define ST_REENROL       13
#define ST_ENROL_ANY     14
#define ST_DELETE_ANY    15
#define ST_UNKNOWN_FINGER 16
#define ST_CARD_KNOWN    17
#define ST_GUESTS_FULL   18

/* ------------------------------- texts (in ROM, saves RAM) -------------------------- */
const char T_SMART[]    = "SMART PARKING";
const char T_START[]    = "Starting...";
const char T_FREE[]     = "FREE: ";
const char T_FULL1[]    = "PARKING FULL!";
const char T_FULL2[]    = "NO FREE SPACES";
const char T_WELCOME[]  = "WELCOME!";
const char T_GOODBYE[]  = "GOODBYE!";
const char T_GATE1[]    = "GATE OPENING";
const char T_GATE2[]    = "PLEASE WAIT";
const char T_ENTRY[]    = "ENTRY: scan card";
const char T_EXIT[]     = "EXIT: scan card";
const char T_ORFP[]     = "or fingerprint";
const char T_DRIVE[]    = "Drive to a gate";
const char T_DENIED[]   = "ACCESS DENIED";
const char T_UFINGER[]  = "Unknown finger";
const char T_UCARD[]    = "Unknown card";
const char T_UID[]      = "UID";
const char T_ADD[]      = "ADD USER";
const char T_SCAN[]     = "Scan card...";
const char T_PLACE[]    = "Place finger";
const char T_REMOVE[]   = "Remove finger";
const char T_AGAIN[]    = "Same finger agn";
const char T_FFAIL[]    = "Finger failed";
const char T_ADMIN[]    = "ADMIN";
const char T_TIMEOUT[]  = "Timeout";
const char T_LFULL[]    = "Users full (8)";
const char T_DELUSER[]  = "DELETE USER";
const char T_FUSED[]    = "Finger used";
const char T_CLRALL[]   = "CLEAR ALL";
const char T_CLRING[]   = "Clearing...";
const char T_ALLDEL[]   = "All deleted";
const char T_KNOWN[]    = "Known card";
const char T_NEWFP[]    = "New finger...";
const char T_QMARK[]    = "?";
const char T_ADDANY[]   = "ADD USER/GUEST";
const char T_CORF[]     = "Card or finger";
const char T_DELETE[]   = "DELETE";
const char T_ADDGUEST[] = "ADD GUEST";
const char T_CKNOWN[]   = "Card already in";
const char T_GFULL[]    = "Guests full (4)";
const char T_SAVED[]    = "USER SAVED";
const char T_DELETED[]  = "USER DELETED";
const char T_B1ERR[]    = "BOARD 1 ERROR";
const char T_FPRINT[]   = "Fingerprint";
const char T_CREADER[]  = "Card reader";
const char T_B1OK[]     = "BOARD 1 READY";
const char T_USERS[]    = "Users stored:";
const char T_LOG[]      = "LOG";
const char T_NOLOG[]    = "No AT24C256";
const char T_EMPTY[]    = "Empty";
const char T_HASH[]     = "#";
const char T_D[]        = "d";
const char T_DASH[]     = "-";
const char T_EV_IN[]    = "IN ";
const char T_EV_OUT[]   = "OUT";
const char T_EV_DEN[]   = "DEN";
const char T_EV_FUL[]   = "FUL";
const char T_EV_ADD[]   = "ADD";
const char T_EV_DEL[]   = "DEL";
const char T_EV_BOO[]   = "BOO";
const char HEX_DIGITS[] = "0123456789ABCDEF";

/* Line n = user ID n. IDs 1..8 = fingerprint users: put their NAMES here in the order
   they will be enrolled (first finger enrolled = ID 1). Max 10 characters.
   IDs 9..12 = guest cards: no names. */
const char USER_NAMES[MAX_USERS + 1][11] = {
    "Guest",
    "User 1", "User 2", "User 3", "User 4",
    "User 5", "User 6", "User 7", "User 8",
    "Guest 1", "Guest 2", "Guest 3", "Guest 4"
};

/* ------------------------------- timing ---------------------------------------------- */
#define FRAMES(ms)       ((ms) / 20)        /* milliseconds -> 20 ms servo frames */
#define HOLD_MSG         FRAMES(3000)       /* message screens stay 3 s           */
#define CLOSE_AFTER      FRAMES(1500)       /* arm closes 1.5 s after the car left */
#define TRANSIT_TIMEOUT  FRAMES(60000)      /* an entered car must park in 60 s    */

/* ====================================================================================
 *  INTERNAL EEPROM (own routines: datasheet sequence, interrupts off only for unlock)
 *    0x00/0x01 log write index, 0x02 log wrapped, 0x11..0x1C inside flag of ID 1..12
 * ==================================================================================== */
#ifdef HOST_TEST
unsigned char ee_mem[256];
unsigned char ee_read(unsigned char addr) { return ee_mem[addr]; }
void ee_write(unsigned char addr, unsigned char v) { ee_mem[addr] = v; }
#else
unsigned char ee_read(unsigned char addr) {
    while (EECON1.F1) ;                     /* a write still running */
    EEADR = addr;
    EECON1.F7 = 0;                          /* EEPGD = data EEPROM */
    EECON1.F0 = 1;                          /* RD */
    return EEDATA;
}
void ee_write(unsigned char addr, unsigned char v) {
    unsigned char gie;
    while (EECON1.F1) ;                     /* wait for the previous write */
    EEADR = addr;
    EEDATA = v;
    EECON1.F7 = 0;                          /* EEPGD = data EEPROM */
    EECON1.F2 = 1;                          /* WREN */
    gie = INTCON.F7;
    INTCON.F7 = 0;
    EECON2 = 0x55;
    EECON2 = 0xAA;
    EECON1.F1 = 1;                          /* WR: the chip writes for ~4 ms by itself */
    if (gie) INTCON.F7 = 1;
    EECON1.F2 = 0;
}
#endif

/* ====================================================================================
 *  SOFT CLOCK + SERVOS (Timer1, 20 ms frames, both pulses scheduled in the ISR)
 * ==================================================================================== */
volatile unsigned int  clk_frames;
volatile unsigned char clk_sub, clk_s, clk_m, clk_h, clk_day;

#define SERVO_HALF_FRAME 50000              /* 10 ms in Timer1 ticks (0.2 us each)  */
volatile unsigned int entryPulse;           /* pulse widths in ticks (us x 5)       */
volatile unsigned int exitPulse;
unsigned int frameEntry, frameExit, servoDuration;   /* ISR only */
unsigned char stage;
unsigned char servoFrameStart;

void entry_open()  { F_GIE = 0; entryPulse = OPEN_US * 5;   F_GIE = 1; }
void entry_close() { F_GIE = 0; entryPulse = CLOSED_US * 5; F_GIE = 1; }
void exit_open()   { F_GIE = 0; exitPulse  = OPEN_US * 5;   F_GIE = 1; }
void exit_close()  { F_GIE = 0; exitPulse  = CLOSED_US * 5; F_GIE = 1; }

unsigned int Clock_Frames() {
    unsigned int f;
    F_GIE = 0; f = clk_frames; F_GIE = 1;
    return f;
}

void Clock_Get(unsigned char *d, unsigned char *h, unsigned char *m, unsigned char *s) {
    F_GIE = 0;
    *d = clk_day; *h = clk_h; *m = clk_m; *s = clk_s;
    F_GIE = 1;
}

/* ====================================================================================
 *  LINK FROM BOARD 1 (UART RX interrupt -> 16-byte queue -> Link_Poll parser)
 * ==================================================================================== */
#define LINK_QSIZE 16
volatile unsigned char lnkQ[LINK_QSIZE];
volatile unsigned char lnkHead, lnkTail;
unsigned char lnkState, lnkType, lnkArg;

unsigned char Link_Poll(unsigned char *type, unsigned char *arg) {
    unsigned char b;
    while (lnkTail != lnkHead) {
        b = lnkQ[lnkTail];
        lnkTail = (lnkTail + 1) & (LINK_QSIZE - 1);
        switch (lnkState) {
            case 0: if (b == LINK_START) lnkState = 1; break;
            case 1: lnkType = b; lnkState = 2; break;
            case 2: lnkArg = b;  lnkState = 3; break;
            default:
                if (b == (unsigned char)(lnkType ^ lnkArg ^ 0x55)) {
                    lnkState = 0;
                    *type = lnkType; *arg = lnkArg;
                    return 1;
                }
                lnkState = (b == LINK_START) ? 1 : 0;   /* bad check: maybe a new start */
        }
    }
    return 0;
}

/* ====================================================================================
 *  INTERRUPT: servo frames + clock (Timer1), link bytes (UART RX). No function calls.
 * ==================================================================================== */
void interrupt() {
    unsigned int preload;
    unsigned char b, next;

    if (F_TMR1IF && F_TMR1IE) {
        F_TMR1IF = 0;
        servoFrameStart = 0;
        if (stage == 1) {                                /* end the shorter pulse */
            if (frameEntry <= frameExit) SERVO_ENTRY_PIN = 0;
            if (frameExit <= frameEntry) SERVO_EXIT_PIN = 0;
            if (frameEntry == frameExit) { servoDuration = SERVO_HALF_FRAME; stage = 3; }
            else {
                if (frameEntry > frameExit) servoDuration = frameEntry - frameExit;
                else                        servoDuration = frameExit - frameEntry;
                stage = 2;
            }
        } else if (stage == 2) {                         /* end the longer pulse */
            if (frameEntry > frameExit) SERVO_ENTRY_PIN = 0; else SERVO_EXIT_PIN = 0;
            servoDuration = SERVO_HALF_FRAME;
            stage = 3;
        } else if (stage == 3) {                         /* rest of the 20 ms frame */
            if (frameEntry > frameExit) servoDuration = SERVO_HALF_FRAME - frameEntry;
            else                        servoDuration = SERVO_HALF_FRAME - frameExit;
            stage = 4;
        } else {                                         /* 4: start a new frame */
            frameEntry = entryPulse;
            frameExit  = exitPulse;
            SERVO_ENTRY_PIN = 1;
            SERVO_EXIT_PIN = 1;
            if (frameEntry <= frameExit) servoDuration = frameEntry; else servoDuration = frameExit;
            stage = 1;
            servoFrameStart = 1;
        }
        preload = 0 - servoDuration;                     /* Timer1 counts up to overflow */
        TMR1H = preload >> 8;
        TMR1L = preload;

        if (servoFrameStart) {                           /* clock: once per 20 ms frame */
            clk_frames++;
            if (++clk_sub >= 50) {
                clk_sub = 0;
                if (++clk_s >= 60) {
                    clk_s = 0;
                    if (++clk_m >= 60) {
                        clk_m = 0;
                        if (++clk_h >= 24) { clk_h = 0; clk_day++; }
                    }
                }
            }
        }
    }

    if (F_RCIF && F_RCIE) {
        if (F_OERR) { F_CREN = 0; F_CREN = 1; }          /* overrun: restart the receiver */
        b = RCREG;
        next = (lnkHead + 1) & (LINK_QSIZE - 1);
        if (next != lnkTail) { lnkQ[lnkHead] = b; lnkHead = next; }   /* drop if full */
    }
}

/* ====================================================================================
 *  SPOTS (8 x FC-51 on PORTD, each must be stable 3 scans = 60 ms)
 * ==================================================================================== */
unsigned char spot_state, spot_last, spot_same;

unsigned char spots_raw() {
    if (CAR_PRESENT == 0) return ~PORTD;
    return PORTD;
}

void Spots_Init() {
    TRISD = 0xFF;
    spot_last = spots_raw();
    spot_state = spot_last;
    spot_same = 0;
}

void Spots_Update() {
    unsigned char raw = spots_raw();
    if (raw != spot_last) { spot_last = raw; spot_same = 0; return; }
    if (spot_same < 3) spot_same++;
    if (spot_same >= 3) spot_state = raw;
}

unsigned char countFree() {
    unsigned char i, occupied = 0, m = 1;
    for (i = 0; i < N_SPOTS; i++) { if (spot_state & m) occupied++; m <<= 1; }
    return N_SPOTS - occupied;
}

/* ====================================================================================
 *  HC-SR04 at both gates (Timer0 1:16 = 3.2 us per tick), result in mm
 * ==================================================================================== */
#define SONAR_NONE 0xFFFF
unsigned int  sonar_floor[2];
unsigned char sonar_car[2], sonar_cnt[2], sonar_next;

unsigned char sonar_echo(unsigned char s) {
    if (s == 0) return ECHO_ENTRY;
    return ECHO_EXIT;
}

unsigned int Sonar_ReadMM(unsigned char s) {
    unsigned char ovf = 0, tm;
    unsigned int ticks;

    if (s == 0) { TRIG_ENTRY = 1; Delay_us(10); TRIG_ENTRY = 0; }
    else        { TRIG_EXIT  = 1; Delay_us(10); TRIG_EXIT  = 0; }

    TMR0 = 0; F_T0IF = 0;
    while (!sonar_echo(s)) {                     /* echo starts ~0.5 ms after the trigger */
        if (F_T0IF) { F_T0IF = 0; if (++ovf >= 5) return SONAR_NONE; }
    }
    TMR0 = 0; F_T0IF = 0; ovf = 0;
    while (sonar_echo(s)) {                      /* echo length = distance x 2 / 343 m/s */
        if (F_T0IF) { F_T0IF = 0; if (++ovf >= 8) return SONAR_NONE; }
    }
    tm = TMR0;
    if (F_T0IF && tm < 128) ovf++;               /* overflow at the very end */
    ticks = ((unsigned int)ovf << 8) + tm;
    /* mm = ticks x 3.2 us x 0.1715 mm/us = ticks x 35/64 = ticks/2 + ticks/32 + ticks/64 */
    return (ticks >> 1) + (ticks >> 5) + (ticks >> 6);
}

void Sonar_Init() {
    TRIG_ENTRY = 0; TRIG_EXIT = 0;
    OPTION_REG = 0x03;          /* RBPU=0: PORTB pull-ups on (RB4 button), Timer0 1:16 */
    sonar_car[0] = 0; sonar_car[1] = 0;
    sonar_cnt[0] = 0; sonar_cnt[1] = 0;
    sonar_next = 0;
}

void Sonar_Calibrate() {        /* lanes must be EMPTY */
    unsigned char s, i;
    unsigned int d, best;
    for (s = 0; s < 2; s++) {
        best = 0;
        for (i = 0; i < 5; i++) {
            d = Sonar_ReadMM(s);
            if (d != SONAR_NONE && d > best) best = d;
            Delay_ms(60);
        }
        if (best) sonar_floor[s] = best; else sonar_floor[s] = 1000;
    }
}

void Sonar_Update() {           /* one sensor per call, alternating; 2 on / 3 off filter */
    unsigned char s = sonar_next, near;
    unsigned int d = Sonar_ReadMM(s);
    near = 0;
    if (d != SONAR_NONE && d + SONAR_MARGIN_MM < sonar_floor[s]) near = 1;
    sonar_next ^= 1;
    if (near == sonar_car[s]) { sonar_cnt[s] = 0; return; }
    sonar_cnt[s]++;
    if ((near && sonar_cnt[s] >= 2) || (!near && sonar_cnt[s] >= 3)) {
        sonar_car[s] = near;
        sonar_cnt[s] = 0;
    }
}

/* ====================================================================================
 *  DFPLAYER (UART1 TX, 9600, non-blocking 64-byte queue)
 * ==================================================================================== */
#define DF_QSIZE 64
unsigned char dfQ[DF_QSIZE];
unsigned char dfHead, dfTail, dfCount;

#define DF_TRACK_WELCOME   1
#define DF_TRACK_DENIED    2
#define DF_TRACK_LOT_FULL  100
#define DF_TRACK_GOODBYE   101

void DF_Push(unsigned char b) {
    if (dfCount >= DF_QSIZE) return;
    dfQ[dfHead] = b;
    dfHead = (dfHead + 1) & (DF_QSIZE - 1);
    dfCount++;
}

/* 10-byte frame: 7E FF 06 cmd 00 hi lo chkH chkL EF */
void DF_Frame(unsigned char cmd, unsigned char hi, unsigned char lo) {
    unsigned int chk;
    if (DF_QSIZE - dfCount < 10) return;         /* no room: drop the whole command */
    chk = 0 - (0xFF + 0x06 + cmd + hi + lo);
    DF_Push(0x7E); DF_Push(0xFF); DF_Push(0x06); DF_Push(cmd); DF_Push(0x00);
    DF_Push(hi); DF_Push(lo);
    DF_Push(chk >> 8); DF_Push(chk);
    DF_Push(0xEF);
}

void DF_Task() {                                 /* call often: sends one byte if free */
    if (dfCount && F_TXIF) {
        TXREG = dfQ[dfTail];
        dfTail = (dfTail + 1) & (DF_QSIZE - 1);
        dfCount--;
    }
}

void DF_PlayTrack(unsigned int track) {          /* plays /MP3/nnnn.mp3 (by number) */
    DF_Frame(0x12, track >> 8, track);
}

void DF_Init(unsigned char volume) {
    dfHead = 0; dfTail = 0; dfCount = 0;
    UART1_Init(9600);
    Delay_ms(1000);                              /* DFPlayer boot */
    if (volume > 30) volume = 30;
    DF_Frame(0x06, 0x00, volume);
    while (dfCount) DF_Task();
    Delay_ms(100);
}

/* ====================================================================================
 *  USERS: names + inside/outside (internal EEPROM 0x10 + ID)
 * ==================================================================================== */
#define INSIDE_BASE 0x10

const char *User_Name(unsigned char id) {
    if (id >= 1 && id <= MAX_USERS) return USER_NAMES[id];
    return USER_NAMES[0];
}

void User_SetInside(unsigned char id, unsigned char inside) {
    if (id == 0 || id > MAX_USERS) return;
    if (ee_read(INSIDE_BASE + id) != inside) ee_write(INSIDE_BASE + id, inside);
}

/* ====================================================================================
 *  LOG in the AT24C256 (I2C 0xA0): 8-byte records, 4096 events, index in PIC EEPROM
 *    record: day | hour | min | sec | event | user | free | 0x5A
 * ==================================================================================== */
#define LOG_W     0xA0
#define LOG_R     0xA1
#define LOG_MAX   4096
#define LOG_MARK  0x5A
#define EV_IN      'I'
#define EV_OUT     'O'
#define EV_DENIED  'D'
#define EV_FULL    'F'
#define EV_ADDED   'A'
#define EV_DELETED 'X'
#define EV_BOOT    'B'

unsigned int  log_next;
unsigned char log_wrapped, log_ok;

unsigned char log_ready() {                      /* ACK polling, max ~10 ms */
    unsigned char i;
    for (i = 0; i < 20; i++) {
        I2C1_Start();
        if (I2C1_Wr(LOG_W) == 0) return 1;      /* ACK: ready, bus left started */
        I2C1_Stop();
        Delay_us(500);
    }
    return 0;
}

void Log_Init() {
    I2C1_Init(100000);
    log_next = ee_read(0x00) | ((unsigned int)ee_read(0x01) << 8);
    log_wrapped = (ee_read(0x02) == 1);
    if (log_next >= LOG_MAX) { log_next = 0; log_wrapped = 0; }   /* blank EEPROM */
    log_ok = log_ready();
    I2C1_Stop();
}

unsigned int Log_Count() {
    if (log_wrapped) return LOG_MAX;
    return log_next;
}

void Log_Write(unsigned char event, unsigned char id, unsigned char freeSpots) {
    unsigned char rec[8], i;
    unsigned int addr;
    if (!log_ok) return;
    Clock_Get(&rec[0], &rec[1], &rec[2], &rec[3]);
    rec[4] = event; rec[5] = id; rec[6] = freeSpots; rec[7] = LOG_MARK;
    addr = log_next << 3;                        /* x8: never crosses a 64-byte page */
    if (!log_ready()) { I2C1_Stop(); log_ok = 0; return; }
    I2C1_Wr(addr >> 8);
    I2C1_Wr(addr);
    for (i = 0; i < 8; i++) I2C1_Wr(rec[i]);
    I2C1_Stop();                                 /* the chip writes ~5 ms by itself */
    if (++log_next >= LOG_MAX) { log_next = 0; log_wrapped = 1; ee_write(0x02, 1); }
    ee_write(0x00, log_next);
    ee_write(0x01, log_next >> 8);
}

unsigned char Log_Read(unsigned int n, unsigned char *rec) {   /* n = 0 is the newest */
    unsigned int idx, addr;
    unsigned char i;
    if (!log_ok || n >= Log_Count()) return 0;
    idx = (log_next + LOG_MAX - 1 - n) & (LOG_MAX - 1);
    addr = idx << 3;
    if (!log_ready()) { I2C1_Stop(); return 0; }
    I2C1_Wr(addr >> 8);
    I2C1_Wr(addr);
    I2C1_Repeated_Start();
    I2C1_Wr(LOG_R);
    for (i = 0; i < 8; i++) {
        if (i < 7) rec[i] = I2C1_Rd(1); else rec[i] = I2C1_Rd(0);
    }
    I2C1_Stop();
    return rec[7] == LOG_MARK;
}

/* ====================================================================================
 *  LCD SCREENS (16x2; rows padded with spaces, no clear = no flicker)
 *  ROM texts (const char *) go through these helpers; RAM buffers are never passed.
 * ==================================================================================== */
void lcd_rom(const char *t) {                    /* text at the cursor, max 16 chars */
    unsigned char n = 0;
    while (*t && n < 16) { Lcd_Chr_Cp(*t); t++; n++; }
}

void lcd_line(unsigned char row, const char *t) {
    unsigned char col = 0;
    if (row == 1) Lcd_Cmd(_LCD_FIRST_ROW); else Lcd_Cmd(_LCD_SECOND_ROW);
    while (*t && col < 16) { Lcd_Chr_Cp(*t); t++; col++; }
    while (col < 16) { Lcd_Chr_Cp(' '); col++; }
}

/* Both rows, padded. Written out (not via lcd_line) to save one call level: the PIC's
   return stack is only 8 deep and these screens are drawn from deep inside main(). */
void LCD_ShowMessage(const char *l1, const char *l2) {
    unsigned char row, col;
    const char *t;
    for (row = 0; row < 2; row++) {
        if (row == 0) { Lcd_Cmd(_LCD_FIRST_ROW);  t = l1; }
        else          { Lcd_Cmd(_LCD_SECOND_ROW); t = l2; }
        for (col = 0; col < 16; col++) {
            if (*t) { Lcd_Chr_Cp(*t); t++; } else Lcd_Chr_Cp(' ');
        }
    }
}

void lcd_2digits(unsigned char v) {
    Lcd_Chr_Cp('0' + v / 10);
    Lcd_Chr_Cp('0' + v % 10);
}

void lcd_hex(unsigned char v) {
    Lcd_Chr_Cp(HEX_DIGITS[v >> 4]);
    Lcd_Chr_Cp(HEX_DIGITS[v & 0x0F]);
}

void lcd_uint(unsigned int v) {                  /* 1..65535 without leading zeros */
    unsigned int div = 10000;
    unsigned char started = 0, dgt;
    while (div) {
        dgt = v / div;
        v = v % div;
        if (dgt || started || div == 1) { Lcd_Chr_Cp('0' + dgt); started = 1; }
        div = div / 10;
    }
}

void LCD_Init_Display() {
    Delay_ms(300);
    Lcd_Init();
    Lcd_Cmd(_LCD_CLEAR);
    Lcd_Cmd(_LCD_CURSOR_OFF);
}

void LCD_ShowParkingFull()            { LCD_ShowMessage(T_FULL1, T_FULL2); }
void LCD_ShowWelcome(unsigned char id)    { LCD_ShowMessage(T_WELCOME, User_Name(id)); }
void LCD_ShowCarExiting(unsigned char id) { LCD_ShowMessage(T_GOODBYE, User_Name(id)); }
void LCD_ShowGateOpening()            { LCD_ShowMessage(T_GATE1, T_GATE2); }

void LCD_ShowScanPrompt(unsigned char entry) {
    if (entry) LCD_ShowMessage(T_ENTRY, T_ORFP); else LCD_ShowMessage(T_EXIT, T_ORFP);
}

void LCD_ShowDenied(unsigned char reason) {
    if (reason == DENY_FINGER) LCD_ShowMessage(T_DENIED, T_UFINGER);
    else                       LCD_ShowMessage(T_DENIED, T_UCARD);
}

/* Idle screen:  SMART PARKING  /  FREE: 05   12:34 */
void LCD_ShowNormalStatus(unsigned char freeSpots) {
    unsigned char d, h, m, s;
    if (freeSpots == 0) { LCD_ShowParkingFull(); return; }
    if (freeSpots > 99) freeSpots = 99;
    Clock_Get(&d, &h, &m, &s);
    lcd_line(1, T_SMART);
    lcd_line(2, T_FREE);
    Lcd_Cmd(_LCD_SECOND_ROW + 6);                /* column 7 */
    lcd_2digits(freeSpots);
    Lcd_Cmd(_LCD_SECOND_ROW + 11);               /* column 12 */
    lcd_2digits(h);
    Lcd_Chr_Cp(':');
    lcd_2digits(m);
}

void LCD_ShowUid(unsigned char *uid) {           /* copy these 4 bytes into Board 1's seeds */
    unsigned char i;
    lcd_line(2, T_UID);
    Lcd_Cmd(_LCD_SECOND_ROW + 4);
    for (i = 0; i < 4; i++) { lcd_hex(uid[i]); Lcd_Chr_Cp(' '); }
}

void LCD_ShowAdmin(unsigned char c) {
    switch (c) {
        case ST_ENROL_SCAN:    LCD_ShowMessage(T_ADD, T_SCAN); break;
        case ST_PLACE_FINGER:  LCD_ShowMessage(T_ADD, T_PLACE); break;
        case ST_REMOVE_FINGER: LCD_ShowMessage(T_ADD, T_REMOVE); break;
        case ST_AGAIN:         LCD_ShowMessage(T_ADD, T_AGAIN); break;
        case ST_FAILED:        LCD_ShowMessage(T_ADD, T_FFAIL); break;
        case ST_TIMEOUT:       LCD_ShowMessage(T_ADMIN, T_TIMEOUT); break;
        case ST_LIST_FULL:     LCD_ShowMessage(T_ADD, T_LFULL); break;
        case ST_DELETE_SCAN:   LCD_ShowMessage(T_DELUSER, T_SCAN); break;
        case ST_UNKNOWN_CARD:  LCD_ShowMessage(T_DELUSER, T_UCARD); break;
        case ST_FINGER_USED:   LCD_ShowMessage(T_ADD, T_FUSED); break;
        case ST_CLEARING:      LCD_ShowMessage(T_CLRALL, T_CLRING); break;
        case ST_ALL_DELETED:   LCD_ShowMessage(T_CLRALL, T_ALLDEL); break;
        case ST_REENROL:       LCD_ShowMessage(T_KNOWN, T_NEWFP); break;
        case ST_ENROL_ANY:     LCD_ShowMessage(T_ADDANY, T_CORF); break;
        case ST_DELETE_ANY:    LCD_ShowMessage(T_DELETE, T_CORF); break;
        case ST_UNKNOWN_FINGER:LCD_ShowMessage(T_DELUSER, T_UFINGER); break;
        case ST_CARD_KNOWN:    LCD_ShowMessage(T_ADDGUEST, T_CKNOWN); break;
        case ST_GUESTS_FULL:   LCD_ShowMessage(T_ADDGUEST, T_GFULL); break;
        default:               LCD_ShowMessage(T_ADMIN, T_QMARK); break;
    }
}

void LCD_ShowError(unsigned char c) {
    if (c == ERR_R307) LCD_ShowMessage(T_B1ERR, T_FPRINT);
    else               LCD_ShowMessage(T_B1ERR, T_CREADER);
}

/* Log viewer:  #12 IN  User 03  /  d0 14:32:07 F5 */
void LCD_ShowLog(unsigned int n, unsigned char *rec) {
    const char *what;
    switch (rec[4]) {
        case EV_IN:      what = T_EV_IN;  break;
        case EV_OUT:     what = T_EV_OUT; break;
        case EV_DENIED:  what = T_EV_DEN; break;
        case EV_FULL:    what = T_EV_FUL; break;
        case EV_ADDED:   what = T_EV_ADD; break;
        case EV_DELETED: what = T_EV_DEL; break;
        default:         what = T_EV_BOO; break;
    }
    lcd_line(1, T_HASH);
    Lcd_Cmd(_LCD_FIRST_ROW + 1);
    lcd_uint(n + 1);
    Lcd_Chr_Cp(' ');
    lcd_rom(what);
    Lcd_Chr_Cp(' ');
    if (rec[5]) lcd_rom(User_Name(rec[5])); else lcd_rom(T_DASH);
    lcd_line(2, T_D);
    Lcd_Cmd(_LCD_SECOND_ROW + 1);
    Lcd_Chr_Cp('0' + rec[0] % 10);
    Lcd_Chr_Cp(' ');
    lcd_2digits(rec[1]); Lcd_Chr_Cp(':'); lcd_2digits(rec[2]); Lcd_Chr_Cp(':'); lcd_2digits(rec[3]);
    Lcd_Chr_Cp(' '); Lcd_Chr_Cp('F');
    Lcd_Chr_Cp('0' + rec[6] % 10);
}

/* ====================================================================================
 *  GATES (one state machine per lane) and messages from Board 1
 * ==================================================================================== */
#define G_IDLE      0
#define G_WAIT_AUTH 1
#define G_OPEN      2
#define LANE_ENTRY  0
#define LANE_EXIT   1

unsigned char gState[2];
unsigned int  gSince[2], gLastCar[2];
unsigned char carsInTransit;
unsigned int  transitSince;
unsigned char lastFree;
unsigned int  msgUntil;
unsigned char msgActive;
unsigned char uidBuf[4], uidCount;

unsigned char freeAvailable() {
    unsigned char f = countFree();
    if (f > carsInTransit) return f - carsInTransit;
    return 0;
}

void hold_message() {
    msgActive = 1;
    msgUntil = Clock_Frames() + HOLD_MSG;
}

void on_auth(unsigned char id) {
    unsigned char lane;
    unsigned int now = Clock_Frames();

    if (gState[LANE_ENTRY] == G_WAIT_AUTH && gState[LANE_EXIT] == G_WAIT_AUTH) {
        if ((unsigned int)(now - gSince[LANE_ENTRY]) >= (unsigned int)(now - gSince[LANE_EXIT]))
            lane = LANE_ENTRY;                   /* both waiting: first arrival wins */
        else
            lane = LANE_EXIT;
    } else if (gState[LANE_ENTRY] == G_WAIT_AUTH) lane = LANE_ENTRY;
    else if (gState[LANE_EXIT] == G_WAIT_AUTH)   lane = LANE_EXIT;
    else {
        LCD_ShowMessage(User_Name(id), T_DRIVE);
        hold_message();
        return;
    }

    if (lane == LANE_ENTRY) {
        if (freeAvailable() == 0) {
            LCD_ShowParkingFull();
            DF_PlayTrack(DF_TRACK_LOT_FULL);
            Log_Write(EV_FULL, id, 0);
            hold_message();
            return;                              /* stays waiting until it drives away */
        }
        entry_open();
        LCD_ShowWelcome(id);
        if (id >= GUEST_ID_BASE) DF_PlayTrack(DF_TRACK_WELCOME);   /* guests: generic */
        else                     DF_PlayTrack(10 + id);            /* users: 0011..0018 */
        User_SetInside(id, 1);
        carsInTransit++;
        transitSince = now;
        Log_Write(EV_IN, id, freeAvailable());
    } else {
        exit_open();
        LCD_ShowCarExiting(id);
        DF_PlayTrack(DF_TRACK_GOODBYE);
        User_SetInside(id, 0);
        Log_Write(EV_OUT, id, freeAvailable());
    }
    gState[lane] = G_OPEN;
    gSince[lane] = now;
    gLastCar[lane] = now;
    hold_message();
}

void on_link(unsigned char type, unsigned char arg) {
    if (type >= MSG_UID_BASE && type < MSG_UID_BASE + 4) {   /* UID of an unknown card */
        uidBuf[type - MSG_UID_BASE] = arg;
        if (++uidCount == 4) { LCD_ShowUid(uidBuf); hold_message(); }
        return;
    }
    switch (type) {
        case MSG_DENIED:
            uidCount = 0;
            LCD_ShowDenied(arg);
            DF_PlayTrack(DF_TRACK_DENIED);
            Log_Write(EV_DENIED, 0, freeAvailable());
            break;
        case MSG_STATUS:
            LCD_ShowAdmin(arg);
            break;
        case MSG_SAVED:
            LCD_ShowMessage(T_SAVED, User_Name(arg));
            Log_Write(EV_ADDED, arg, freeAvailable());
            break;
        case MSG_DELETED:
            User_SetInside(arg, 0);
            LCD_ShowMessage(T_DELETED, User_Name(arg));
            Log_Write(EV_DELETED, arg, freeAvailable());
            break;
        case MSG_ERROR:
            LCD_ShowError(arg);
            break;
        case MSG_HELLO:
            LCD_ShowMessage(T_B1OK, T_USERS);
            Lcd_Cmd(_LCD_SECOND_ROW + 14);       /* column 15 */
            lcd_2digits(arg);
            break;
        default:
            return;                              /* unknown type: ignore */
    }
    hold_message();
}

void update_gate(unsigned char lane) {           /* every 20 ms frame */
    unsigned char car = sonar_car[lane];
    unsigned int now = Clock_Frames();
    if (gState[lane] == G_IDLE) {
        if (car) {
            gState[lane] = G_WAIT_AUTH;
            gSince[lane] = now;
            LCD_ShowScanPrompt(lane == LANE_ENTRY);
            hold_message();
        }
    } else if (gState[lane] == G_WAIT_AUTH) {
        if (!car) gState[lane] = G_IDLE;         /* drove away without scanning */
    } else {                                     /* G_OPEN */
        if (car) gLastCar[lane] = now;
        else if ((unsigned int)(now - gLastCar[lane]) >= CLOSE_AFTER) {
            if (lane == LANE_ENTRY) entry_close(); else exit_close();   /* never on a car */
            gState[lane] = G_IDLE;
        }
    }
}

void update_spots() {                            /* an entered car that parks leaves transit */
    unsigned char f = countFree();
    if (f < lastFree && carsInTransit) carsInTransit--;
    if (carsInTransit && (unsigned int)(Clock_Frames() - transitSince) >= TRANSIT_TIMEOUT)
        carsInTransit = 0;
    lastFree = f;
}

void log_viewer() {                              /* RB4: each press = an older event */
    unsigned char rec[8];
    unsigned int n = 0, idle;
    if (!log_ok)          { LCD_ShowMessage(T_LOG, T_NOLOG); hold_message(); return; }
    if (Log_Count() == 0) { LCD_ShowMessage(T_LOG, T_EMPTY); hold_message(); return; }
    while (1) {
        if (Log_Read(n, rec)) LCD_ShowLog(n, rec);
        while (BTN_LOG == 0) DF_Task();          /* wait for release */
        for (idle = 0; idle < 250; idle++) {     /* 5 s without a press: leave */
            Delay_ms(20);
            DF_Task();
            if (BTN_LOG == 0) break;
        }
        if (idle >= 250) break;
        if (++n >= Log_Count()) n = 0;
    }
    msgActive = 0;
}

/* ====================================================================================
 *  MAIN
 * ==================================================================================== */
#ifndef HOST_TEST
void main() {
    unsigned char type, arg, lastSec = 0xFF, d, h, m, s;
    unsigned int lastFrame, now;
    unsigned char sonarDiv = 0;

    ADCON1 = 0x06;                       /* PORTA / PORTE digital (LCD) */
    CMCON  = 0x07;                       /* comparators off */
    TRISB  = 0xFA;                       /* RB0, RB2 = TRIG out; RB1, RB3 ECHO, RB4 button in */
    TRISC  = 0xF9;                       /* RC1, RC2 = servo out; the rest set by I2C/UART */
    PORTC.F1 = 0; PORTC.F2 = 0;

    clk_h = CLOCK_START_H; clk_m = CLOCK_START_M; clk_s = 0;
    clk_day = 0; clk_sub = 0; clk_frames = 0;

    Spots_Init();
    Sonar_Init();
    LCD_Init_Display();
    LCD_ShowMessage(T_SMART, T_START);

    DF_Init(DF_VOLUME);                  /* UART1 9600: DFPlayer TX + link RX */
    Log_Init();

    /* servos: both arms closed, Timer1 1:1, first interrupt after ~100 us */
    entryPulse = CLOSED_US * 5;
    exitPulse  = CLOSED_US * 5;
    stage = 4;
    T1CON = 0x00;
    F_TMR1IF = 0;
    F_TMR1IE = 1;
    TMR1H = 0xFE; TMR1L = 0x0C;
    T1CON = 0x01;

    /* link: UART RX interrupt */
    lnkHead = 0; lnkTail = 0; lnkState = 0;
    F_RCIE = 1;
    F_PEIE = 1;
    F_GIE = 1;                           /* servos + clock + link running */

    Sonar_Calibrate();                   /* lanes must be EMPTY at power-up */
    Log_Write(EV_BOOT, 0, countFree());

    gState[0] = G_IDLE; gState[1] = G_IDLE;
    lastFree = countFree();
    msgActive = 0;
    uidCount = 0;
    LCD_ShowNormalStatus(freeAvailable());
    lastFrame = Clock_Frames();

    while (1) {
        DF_Task();
        while (Link_Poll(&type, &arg)) {
            if (type == MSG_AUTH) on_auth(arg); else on_link(type, arg);
        }

        now = Clock_Frames();
        if (now == lastFrame) continue;          /* the rest runs once per 20 ms */
        lastFrame = now;

        Spots_Update();
        if (++sonarDiv >= 3) { sonarDiv = 0; Sonar_Update(); }   /* 60 ms, alternating */
        update_spots();
        update_gate(LANE_ENTRY);
        update_gate(LANE_EXIT);

        if (BTN_LOG == 0) log_viewer();

        if (msgActive && (int)(Clock_Frames() - msgUntil) >= 0) { msgActive = 0; lastSec = 0xFF; }
        if (!msgActive) {                        /* idle screen, once per second */
            Clock_Get(&d, &h, &m, &s);
            if (s != lastSec) {
                lastSec = s;
                LCD_ShowNormalStatus(freeAvailable());
            }
        }
    }
}
#endif
