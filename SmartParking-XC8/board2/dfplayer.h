/* dfplayer.h - DFPlayer Mini driver (Role 9 / audio, Smart Parking, Board 2)
 * Ported from mikroC (dfplayer.h + dfplayer.c) to XC8 + EasyPIC-XC8. Names unchanged.
 * Review fixes: DF_SIMULATION is off (real 1 s boot wait), DF_Init resets the queue,
 * DF_SetVolume exists (the README promised it), leftover sum_guard code removed.
 *
 * RC6/TX -> 1 kOhm -> DFPlayer RX, common GND, 9600 baud. RC7/RX of the same UART is the
 * link from Board 1 (link_rx.h), so the speed is shared: 9600.
 * SD card: files in the root named 0001.mp3, 0002.mp3 ... (4-digit track number first).  */
#ifndef DFPLAYER_H
#define DFPLAYER_H

/* #define DF_SIMULATION */           /* only for Proteus: shorter start-up delays */

/* Track numbers = file names on the SD card */
#define DF_TRACK_WELCOME   1          /* 0001.mp3  generic welcome (user has no own clip) */
#define DF_TRACK_DENIED    2          /* 0002.mp3  "access denied" */
#define DF_TRACK_LOT_FULL  100        /* 0100.mp3 */
#define DF_TRACK_GOODBYE   101        /* 0101.mp3 */
#define DF_TRACK_USER(id)  (10u + (id))   /* 0011.mp3 = user 1, 0012.mp3 = user 2, ... */

#define DF_QSIZE 64                   /* circular queue size (power of 2) */

static unsigned char dfQ[DF_QSIZE];
static unsigned char dfHead, dfTail, dfCount;

static void DF_Push(unsigned char b) {
    if (dfCount >= DF_QSIZE) return;
    dfQ[dfHead] = b;
    dfHead = (unsigned char)((dfHead + 1u) & (DF_QSIZE - 1u));
    dfCount++;
}

/* 10-byte frame: 7E FF 06 cmd 00 hi lo chkH chkL EF */
static void DF_Frame(unsigned char cmd, unsigned char hi, unsigned char lo) {
    unsigned int sum, chk;
    if ((unsigned char)(DF_QSIZE - dfCount) < 10u) return;      /* no room: drop the whole command */
    sum = 0xFFu + 0x06u + cmd + hi + lo;
    chk = (unsigned int)(0u - sum);
    DF_Push(0x7E); DF_Push(0xFF); DF_Push(0x06); DF_Push(cmd); DF_Push(0x00);
    DF_Push(hi); DF_Push(lo);
    DF_Push((unsigned char)(chk >> 8)); DF_Push((unsigned char)(chk & 0xFFu));
    DF_Push(0xEF);
}

/* Main loop: sends one queued byte when the UART is free. Never waits. */
static void DF_Task(void) {
    if (dfCount && PIR1bits.TXIF) {
        TXREG = dfQ[dfTail];
        dfTail = (unsigned char)((dfTail + 1u) & (DF_QSIZE - 1u));
        dfCount--;
    }
}

static void DF_Flush(void) {
    while (dfCount) DF_Task();
}

static void DF_SetVolume(unsigned char volume) {
    if (volume > 30u) volume = 30u;
    DF_Frame(0x06, 0x00, volume);
}

static void DF_PlayTrack(unsigned int track) {
    DF_Frame(0x03, (unsigned char)(track >> 8), (unsigned char)(track & 0xFFu));
}

/* Starts UART1 at 9600, waits for the module to boot, sets the volume (0..30). */
static void DF_Init(unsigned char volume) {
    dfHead = dfTail = dfCount = 0;
    UART1_Init(9600);
#ifdef DF_SIMULATION
    Delay_ms(50);
#else
    Delay_ms(1000);
#endif
    DF_SetVolume(volume);
    DF_Flush();
#ifdef DF_SIMULATION
    Delay_ms(10);
#else
    Delay_ms(100);
#endif
}

#endif
