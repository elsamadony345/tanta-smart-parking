/* logbook.h - entry/exit log in an AT24C256 (32 KB I2C EEPROM) (new, Board 2)
 * RC3 = SCL, RC4 = SDA, 4.7 kOhm pull-ups to 5 V, A0..A2 to GND (address 0x50).
 * 8-byte records -> 4096 events, then the oldest are overwritten.
 *   record: day | hour | min | sec | event | user | free spots | 0x5A (valid marker)
 * The next-write index lives in PIC2's internal EEPROM (0x00 lo, 0x01 hi, 0x02 wrapped).
 * If the chip is missing, Log_Write simply does nothing (the system keeps working).    */
#ifndef LOGBOOK_H
#define LOGBOOK_H

#define LOG_I2C_W     0xA0
#define LOG_I2C_R     0xA1
#define LOG_REC_SIZE  8u
#define LOG_MAX       4096u
#define LOG_MARK      0x5A

#define EV_IN        'I'    /* entered          */
#define EV_OUT       'O'    /* left             */
#define EV_DENIED    'D'    /* unknown card/finger */
#define EV_FULL      'F'    /* refused: full    */
#define EV_ADDED     'A'    /* admin: user added  */
#define EV_DELETED   'X'    /* admin: user deleted */
#define EV_BOOT      'B'    /* power-up         */

static unsigned int  log_next;      /* next record to write */
static unsigned char log_wrapped, log_ok;

/* Waits for the chip to finish its internal write (ACK polling, max ~10 ms). */
static unsigned char log_ready(void) {
    unsigned char i, ack;
    for (i = 0; i < 20u; i++) {
        (void)I2C1_Start();
        ack = I2C1_Wr(LOG_I2C_W);
        if (ack == 0u) return 1;            /* ACK: ready, bus left started */
        I2C1_Stop();
        Delay_us(500);
    }
    return 0;
}

static void Log_Init(void) {
    I2C1_Init(100000);
    log_next = EEPROM_Read(0x00) | ((unsigned int)EEPROM_Read(0x01) << 8);
    log_wrapped = (EEPROM_Read(0x02) == 1u);
    if (log_next >= LOG_MAX) { log_next = 0; log_wrapped = 0; }   /* blank PIC EEPROM */
    log_ok = log_ready();
    I2C1_Stop();
}

static unsigned char Log_Present(void) { return log_ok; }

static unsigned int Log_Count(void) { return log_wrapped ? LOG_MAX : log_next; }

static void Log_Write(unsigned char event, unsigned char userId, unsigned char freeSpots) {
    unsigned char rec[LOG_REC_SIZE], i;
    unsigned int addr;
    if (!log_ok) return;
    Clock_Get(&rec[0], &rec[1], &rec[2], &rec[3]);
    rec[4] = event; rec[5] = userId; rec[6] = freeSpots; rec[7] = LOG_MARK;
    addr = log_next * LOG_REC_SIZE;         /* 8-byte aligned: never crosses a 64-byte page */
    if (!log_ready()) { I2C1_Stop(); log_ok = 0; return; }
    (void)I2C1_Wr((unsigned char)(addr >> 8));
    (void)I2C1_Wr((unsigned char)(addr & 0xFFu));
    for (i = 0; i < LOG_REC_SIZE; i++) (void)I2C1_Wr(rec[i]);
    I2C1_Stop();                            /* the chip now writes for ~5 ms */
    if (++log_next >= LOG_MAX) { log_next = 0; log_wrapped = 1; EEPROM_Write(0x02, 1); }
    EEPROM_Write(0x00, (unsigned char)(log_next & 0xFFu));
    EEPROM_Write(0x01, (unsigned char)(log_next >> 8));
}

/* Reads the n-th newest record (0 = newest) into rec[8]. Returns 1 if it is valid. */
static unsigned char Log_Read(unsigned int n, unsigned char *rec) {
    unsigned int idx, addr;
    unsigned char i;
    if (!log_ok || n >= Log_Count()) return 0;
    idx = (log_next + LOG_MAX - 1u - n) % LOG_MAX;
    addr = idx * LOG_REC_SIZE;
    if (!log_ready()) { I2C1_Stop(); return 0; }
    (void)I2C1_Wr((unsigned char)(addr >> 8));
    (void)I2C1_Wr((unsigned char)(addr & 0xFFu));
    I2C1_Repeated_Start();
    (void)I2C1_Wr(LOG_I2C_R);
    for (i = 0; i < LOG_REC_SIZE; i++)
        rec[i] = I2C1_Rd(i < LOG_REC_SIZE - 1u ? 1u : 0u);
    I2C1_Stop();
    return rec[7] == LOG_MARK;
}

#endif
