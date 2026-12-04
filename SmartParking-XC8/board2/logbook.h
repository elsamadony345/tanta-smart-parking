/* logbook.h - entry/exit log in an AT24C256 (32 KB I2C EEPROM) (new, Board 2)
 * RC3 = SCL, RC4 = SDA, 4.7 kOhm pull-ups to 5 V, A0..A2 to GND (address 0x50).
 * 8-byte records -> 4096 events, then the oldest are overwritten.
 *   record: day | hour | min | sec | event | user | free spots | 0x5A (valid marker)
 * The next-write index lives in PIC2's internal EEPROM (0x00 lo, 0x01 hi, 0x02 wrapped).
 * If the chip is missing, Log_Write simply does nothing (the system keeps working).    */
#ifndef LOGBOOK_H
#define LOGBOOK_H
#include "easypic/at24c.h"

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

static void Log_Init(void) {
    AT24C_Init();
    log_next = EEPROM_Read(0x00) | ((unsigned int)EEPROM_Read(0x01) << 8);
    log_wrapped = (EEPROM_Read(0x02) == 1u);
    if (log_next >= LOG_MAX) { log_next = 0; log_wrapped = 0; }   /* blank PIC EEPROM */
    log_ok = AT24C_Ready();
}

static unsigned char Log_Present(void) { return log_ok; }

static unsigned int Log_Count(void) { return log_wrapped ? LOG_MAX : log_next; }

static void Log_Write(unsigned char event, unsigned char userId, unsigned char freeSpots) {
    unsigned char rec[LOG_REC_SIZE];
    unsigned int addr;
    if (!log_ok) return;
    Clock_Get(&rec[0], &rec[1], &rec[2], &rec[3]);
    rec[4] = event; rec[5] = userId; rec[6] = freeSpots; rec[7] = LOG_MARK;
    addr = log_next * LOG_REC_SIZE;         /* 8-byte aligned: never crosses a 64-byte page */
    if (!AT24C_Write(addr, rec, LOG_REC_SIZE)) { log_ok = 0; return; }
    if (++log_next >= LOG_MAX) { log_next = 0; log_wrapped = 1; EEPROM_Write(0x02, 1); }
    EEPROM_Write(0x00, (unsigned char)(log_next & 0xFFu));
    EEPROM_Write(0x01, (unsigned char)(log_next >> 8));
}

/* Reads the n-th newest record (0 = newest) into rec[8]. Returns 1 if it is valid. */
static unsigned char Log_Read(unsigned int n, unsigned char *rec) {
    unsigned int idx, addr;
    if (!log_ok || n >= Log_Count()) return 0;
    idx = (log_next + LOG_MAX - 1u - n) % LOG_MAX;
    addr = idx * LOG_REC_SIZE;
    return AT24C_Read(addr, rec, LOG_REC_SIZE) && rec[7] == LOG_MARK;
}

#endif
