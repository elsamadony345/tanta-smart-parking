/* soft_clock.h - software clock for the log (new, Board 2)
 * Ticks from the servo's 20 ms frames (Timer1), so it costs no extra timer.
 * Starts at the time the program was COMPILED (__TIME__), day 0. Accuracy = the crystal
 * (about 1 s per day). Read it with Clock_Get(); frames since start with Clock_Frames().  */
#ifndef SOFT_CLOCK_H
#define SOFT_CLOCK_H

static volatile unsigned int  clk_frames;        /* 20 ms frames since start-up (wraps) */
static volatile unsigned char clk_sub, clk_s, clk_m, clk_h, clk_day;

static void Clock_Init(void) {
    const char *t = __TIME__;                    /* "hh:mm:ss" */
    clk_h = (unsigned char)((t[0] - '0') * 10 + (t[1] - '0'));
    clk_m = (unsigned char)((t[3] - '0') * 10 + (t[4] - '0'));
    clk_s = (unsigned char)((t[6] - '0') * 10 + (t[7] - '0'));
    clk_day = 0; clk_sub = 0; clk_frames = 0;
}

/* ISR only: one call per 20 ms frame. */
/* ISR body, once per 20 ms frame. A macro so the interrupt uses no extra stack level. */
#define Clock_Tick() do {                                                     \
    clk_frames++;                                                             \
    if (++clk_sub >= 50u) {                                                   \
        clk_sub = 0;                                                          \
        if (++clk_s >= 60u) {                                                 \
            clk_s = 0;                                                        \
            if (++clk_m >= 60u) {                                             \
                clk_m = 0;                                                    \
                if (++clk_h >= 24u) { clk_h = 0; clk_day++; }                 \
            }                                                                 \
        }                                                                     \
    }                                                                         \
} while (0)

static unsigned int Clock_Frames(void) {         /* atomic read for the main loop */
    unsigned int f;
    EP_INTCON.F7 = 0; f = clk_frames; EP_INTCON.F7 = 1;
    return f;
}

static void Clock_Get(unsigned char *day, unsigned char *h, unsigned char *m, unsigned char *s) {
    EP_INTCON.F7 = 0;
    *day = clk_day; *h = clk_h; *m = clk_m; *s = clk_s;
    EP_INTCON.F7 = 1;
}

#define FRAMES(ms) ((unsigned int)((ms) / 20u))  /* milliseconds -> 20 ms frames */

#endif
