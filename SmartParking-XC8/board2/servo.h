/* servo.h - two barrier servos on Timer1 (Role 6, Smart Parking, Board 2)
 * Ported from mikroC to XC8 + EasyPIC-XC8. Gate API names unchanged:
 *     entry_open();  entry_close();  exit_open();  exit_close();
 *
 * RC2 = entry servo signal, RC1 = exit servo signal (50 Hz, 20 ms frames).
 * Timer1 schedules both pulses in the background (the servo_isr() macro runs inside the
 * ISR in main.c). Every 20 ms frame also ticks the software clock (soft_clock.h).
 * Nothing else may use Timer1 or write PORTC bits 1/2.
 * Recalibrate CLOSED_US / OPEN_US on the real servos (the values come from Proteus).   */
#ifndef SERVO_H
#define SERVO_H

#define CLOSED_US 1443
#define OPEN_US   2000

#define SERVO_ENTRY_PIN  RC2_bit
#define SERVO_EXIT_PIN   RC1_bit

/* Everything is kept in Timer1 ticks (5 per us at 20 MHz, prescaler 1:1) so the ISR only
 * adds and subtracts: no hidden multiply call, and no function calls at all, because the
 * PIC16 return stack is only 8 deep and the main program needs most of it.             */
#define SERVO_TICKS(us)   ((unsigned int)(us) * 5u)          /* constants only */
#define SERVO_HALF_FRAME  SERVO_TICKS(10000)                 /* 2 x 10 ms = 20 ms frame */

static volatile unsigned int entryPulse = SERVO_TICKS(CLOSED_US);
static volatile unsigned int exitPulse  = SERVO_TICKS(CLOSED_US);
static unsigned int frameEntry;          /* ISR only */
static unsigned int frameExit;
static unsigned int servoDuration;
static unsigned char stage = 0;
static unsigned char servoFrameStart;    /* set by servo_isr(): 1 at the start of a frame */

/* ticks -> Timer1 preload (Timer1 counts up and interrupts on overflow) */
#define servo_load_timer(ticks)  do { unsigned int p_ = (unsigned int)(0u - (ticks)); \
                                      TMR1H = (unsigned char)(p_ >> 8);              \
                                      TMR1L = (unsigned char)p_; } while (0)

/* ---- Gate API (called by the main program) ---- */
static void entry_open(void)  { EP_INTCON.F7 = 0; entryPulse = SERVO_TICKS(OPEN_US);   EP_INTCON.F7 = 1; }
static void entry_close(void) { EP_INTCON.F7 = 0; entryPulse = SERVO_TICKS(CLOSED_US); EP_INTCON.F7 = 1; }
static void exit_open(void)   { EP_INTCON.F7 = 0; exitPulse  = SERVO_TICKS(OPEN_US);   EP_INTCON.F7 = 1; }
static void exit_close(void)  { EP_INTCON.F7 = 0; exitPulse  = SERVO_TICKS(CLOSED_US); EP_INTCON.F7 = 1; }

/* ISR body (a macro, so it costs no stack level). Use it when TMR1IF is set; afterwards
 * servoFrameStart is 1 if a new 20 ms frame just started.                              */
#define servo_isr() do {                                                                  \
    PIR1bits.TMR1IF = 0;                                                                  \
    servoFrameStart = 0;                                                                  \
    if (stage == 1u) {                              /* end the shorter pulse */           \
        if (frameEntry <= frameExit) SERVO_ENTRY_PIN = 0;                                 \
        if (frameExit <= frameEntry) SERVO_EXIT_PIN = 0;                                  \
        if (frameEntry == frameExit) { servoDuration = SERVO_HALF_FRAME; stage = 3; }     \
        else {                                                                            \
            servoDuration = (frameEntry > frameExit) ? (unsigned int)(frameEntry - frameExit) \
                                                     : (unsigned int)(frameExit - frameEntry); \
            stage = 2;                                                                    \
        }                                                                                 \
    } else if (stage == 2u) {                       /* end the longer pulse */            \
        if (frameEntry > frameExit) SERVO_ENTRY_PIN = 0; else SERVO_EXIT_PIN = 0;         \
        servoDuration = SERVO_HALF_FRAME;                                                 \
        stage = 3;                                                                        \
    } else if (stage == 3u) {                       /* rest of the 20 ms frame */         \
        servoDuration = (unsigned int)(SERVO_HALF_FRAME -                                 \
                        ((frameEntry > frameExit) ? frameEntry : frameExit));             \
        stage = 4;                                                                        \
    } else {                                        /* 4: start the next frame */         \
        frameEntry = entryPulse;                                                          \
        frameExit  = exitPulse;                                                           \
        SERVO_ENTRY_PIN = 1;                                                              \
        SERVO_EXIT_PIN = 1;                                                               \
        servoDuration = (frameEntry <= frameExit) ? frameEntry : frameExit;               \
        stage = 1;                                                                        \
        servoFrameStart = 1;                                                              \
    }                                                                                     \
    servo_load_timer(servoDuration);                                                      \
} while (0)

/* Starts the pulses (both gates closed). Call before enabling GIE. */
static void Servo_Init(void) {
    TRISC2_bit = 0; TRISC1_bit = 0;
    SERVO_ENTRY_PIN = 0; SERVO_EXIT_PIN = 0;
    T1CON = 0x00;                     /* Fosc/4, prescaler 1:1, stopped */
    PIR1bits.TMR1IF = 0;
    PIE1bits.TMR1IE = 1;
    EP_INTCON.F6 = 1;                 /* PEIE */
    stage = 4;                        /* first interrupt starts a frame */
    TMR1H = 0xFE; TMR1L = 0x0C;       /* first interrupt after ~100 us */
    T1CON = 0x01;                     /* Timer1 on */
}

#endif
