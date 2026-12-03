/* ultrasonic.h - HC-SR04 car detection at both gates (new, Board 2)
 * The sensors sit in the gate beams and look DOWN at the lane. At start-up each sensor
 * measures the empty floor; afterwards "car present" = echo at least SONAR_MARGIN_MM
 * shorter than the floor (a 1:64 car is ~30 mm tall).
 *
 * Pins: entry TRIG RB0, ECHO RB1   exit TRIG RB2, ECHO RB3 (RB3 is normal I/O: LVP off)
 * Timer0 (prescaler 1:16, 3.2 us per tick) times the echo; Timer1 belongs to the servos.
 * Call Sonar_Update() every 60 ms: it measures ONE sensor, alternating, so the two
 * sensors never hear each other's echoes.                                              */
#ifndef ULTRASONIC_H
#define ULTRASONIC_H

#define SONAR_ENTRY       0
#define SONAR_EXIT        1
#define SONAR_NONE        0xFFFFu    /* no echo / out of range */
#define SONAR_MARGIN_MM   15u
#define SONAR_ON_COUNT    2u         /* readings in a row to say "car" */
#define SONAR_OFF_COUNT   3u         /* readings in a row to say "no car" */

#define TRIG_ENTRY  RB0_bit
#define ECHO_ENTRY  RB1_bit
#define TRIG_EXIT   RB2_bit
#define ECHO_EXIT   RB3_bit

static unsigned int  sonar_floor[2];
static unsigned char sonar_car[2], sonar_cnt[2], sonar_next;

static unsigned char sonar_echo(unsigned char s) {
    return s == SONAR_ENTRY ? (unsigned char)ECHO_ENTRY : (unsigned char)ECHO_EXIT;
}

/* One measurement in millimetres (SONAR_NONE if nothing within ~1 m). Blocks <= 10 ms. */
static unsigned int Sonar_ReadMM(unsigned char s) {
    unsigned char ovf = 0, tm;
    unsigned int ticks;

    if (s == SONAR_ENTRY) { TRIG_ENTRY = 1; Delay_us(10); TRIG_ENTRY = 0; }
    else                  { TRIG_EXIT  = 1; Delay_us(10); TRIG_EXIT  = 0; }

    TMR0 = 0; EP_INTCON.F2 = 0;                  /* T0IF */
    while (!sonar_echo(s)) {                     /* echo starts ~0.5 ms after the trigger */
        if (EP_INTCON.F2) { EP_INTCON.F2 = 0; if (++ovf >= 5u) return SONAR_NONE; }
    }
    TMR0 = 0; EP_INTCON.F2 = 0; ovf = 0;
    while (sonar_echo(s)) {                      /* echo length = distance x 2 / 343 m/s */
        if (EP_INTCON.F2) { EP_INTCON.F2 = 0; if (++ovf >= 8u) return SONAR_NONE; }
    }
    tm = TMR0;
    if (EP_INTCON.F2 && tm < 128u) ovf++;        /* overflow that happened at the very end */
    ticks = (unsigned int)ovf * 256u + tm;
    return (unsigned int)(((unsigned long)ticks * 35UL) / 64UL);   /* 3.2 us x 0.1715 mm/us */
}

static void Sonar_Init(void) {
    TRISB0_bit = 0; TRISB2_bit = 0;              /* TRIG out */
    TRISB1_bit = 1; TRISB3_bit = 1;              /* ECHO in */
    TRIG_ENTRY = 0; TRIG_EXIT = 0;
    OPTION_REG = 0x03;                           /* RBPU=0 (pull-ups on for RB4), Timer0
                                                    internal clock, prescaler 1:16 */
    sonar_car[0] = sonar_car[1] = 0;
    sonar_cnt[0] = sonar_cnt[1] = 0;
    sonar_next = 0;
}

/* Measures the empty lanes (call at start-up with no cars under the beams). */
static void Sonar_Calibrate(void) {
    unsigned char s, i;
    unsigned int d, best;
    for (s = 0; s < 2u; s++) {
        best = 0;
        for (i = 0; i < 5u; i++) {
            d = Sonar_ReadMM(s);
            if (d != SONAR_NONE && d > best) best = d;
            Delay_ms(60);
        }
        sonar_floor[s] = best ? best : 1000u;    /* no floor echo: anything closer = car */
    }
}

/* Measures one sensor (alternating) and updates its debounced "car present" state. */
static void Sonar_Update(void) {
    unsigned char s = sonar_next;
    unsigned int d = Sonar_ReadMM(s);
    unsigned char near = (d != SONAR_NONE && d + SONAR_MARGIN_MM < sonar_floor[s]);
    sonar_next ^= 1u;
    if (near == sonar_car[s]) { sonar_cnt[s] = 0; return; }
    if (++sonar_cnt[s] >= (near ? SONAR_ON_COUNT : SONAR_OFF_COUNT)) {
        sonar_car[s] = near;
        sonar_cnt[s] = 0;
    }
}

static unsigned char carAtEntry(void) { return sonar_car[SONAR_ENTRY]; }
static unsigned char carAtExit(void)  { return sonar_car[SONAR_EXIT]; }

#endif
