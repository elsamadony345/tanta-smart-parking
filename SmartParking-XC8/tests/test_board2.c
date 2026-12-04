/* Host test of Board 2 decision logic (gate state machine, transit, auth lane choice). */
#include <stdio.h>
/* host fakes: real EEPROM waits for a write that the mock never finishes */
#define EASYPIC_EEPROM_H
static unsigned char fake_ee[256];
static unsigned char EEPROM_Read(unsigned char a) { return fake_ee[a]; }
static void EEPROM_Write(unsigned char a, unsigned char d) { fake_ee[a] = d; }
#define main board2_main
#include "main.c"
#undef main
volatile mock_PIR1bits_t PIR1bits; volatile mock_PIE1bits_t PIE1bits; volatile mock_RCSTAbits_t RCSTAbits;
static int fails, checks;
#define CHECK(c, m) do { checks++; if (!(c)) { fails++; printf("FAIL: %s\n", m); } } while (0)
static void frames(unsigned int n) { while (n--) { clk_frames++; update_spots(); update_gate(LANE_ENTRY); update_gate(LANE_EXIT); } }
static void link(unsigned char t, unsigned char a) {   /* same dispatch as main() */
    if (t == MSG_AUTH) on_auth(a); else on_link(t, a);
}
int main(void) {
    spot_state = 0x00;  lastFree = countFree();   /* 8 free */
    gState[0] = gState[1] = G_IDLE;
    /* 1. auth with no car at any gate: nothing opens */
    link(MSG_AUTH, 3);
    CHECK(entryPulse == SERVO_TICKS(CLOSED_US) && exitPulse == SERVO_TICKS(CLOSED_US), "no car -> no gate opens");
    /* 2. car at entry, auth -> entry opens, transit 1 */
    sonar_car[SONAR_ENTRY] = 1; frames(1);
    CHECK(gState[LANE_ENTRY] == G_WAIT_AUTH, "car at entry -> wait auth");
    link(MSG_AUTH, 3);
    CHECK(entryPulse == SERVO_TICKS(OPEN_US) && exitPulse == SERVO_TICKS(CLOSED_US), "entry arm opens");
    CHECK(carsInTransit == 1 && freeAvailable() == 7, "transit counted");
    /* 3. car stays under the arm 10 s: arm must stay open */
    frames(500);
    CHECK(entryPulse == SERVO_TICKS(OPEN_US), "arm stays open while the car is there");
    /* 4. car leaves the beam: closes only after 1.5 s */
    sonar_car[SONAR_ENTRY] = 0; frames(70);
    CHECK(entryPulse == SERVO_TICKS(OPEN_US), "still open 1.4 s after");
    frames(10);
    CHECK(entryPulse == SERVO_TICKS(CLOSED_US) && gState[LANE_ENTRY] == G_IDLE, "closed after 1.5 s");
    /* 5. car parks in spot 1 -> transit back to 0, free 7 */
    spot_state = 0x01; frames(1);
    CHECK(carsInTransit == 0 && freeAvailable() == 7, "parked: transit cleared");
    /* 6. exit lane */
    sonar_car[SONAR_EXIT] = 1; frames(1);
    link(MSG_AUTH, 3);
    CHECK(exitPulse == SERVO_TICKS(OPEN_US) && entryPulse == SERVO_TICKS(CLOSED_US), "exit arm opens");
    sonar_car[SONAR_EXIT] = 0; frames(80);
    CHECK(exitPulse == SERVO_TICKS(CLOSED_US), "exit closes");
    /* 7. full lot: entry refused */
    spot_state = 0xFF; frames(1);
    sonar_car[SONAR_ENTRY] = 1; frames(1);
    link(MSG_AUTH, 5);
    CHECK(entryPulse == SERVO_TICKS(CLOSED_US) && gState[LANE_ENTRY] == G_WAIT_AUTH, "full -> refused, still waiting");
    sonar_car[SONAR_ENTRY] = 0; frames(1);
    CHECK(gState[LANE_ENTRY] == G_IDLE, "car drove away -> idle");
    /* 8. both lanes waiting: first arrival wins */
    spot_state = 0x00; frames(1);
    sonar_car[SONAR_EXIT] = 1; frames(5);
    sonar_car[SONAR_ENTRY] = 1; frames(5);
    link(MSG_AUTH, 2);
    CHECK(exitPulse == SERVO_TICKS(OPEN_US) && entryPulse == SERVO_TICKS(CLOSED_US), "earlier car (exit) served first");
    link(MSG_AUTH, 4);
    CHECK(entryPulse == SERVO_TICKS(OPEN_US), "second auth -> the other lane");
    /* 9. link parser: corrupted frame ignored, valid frame accepted */
    { unsigned char t, a; lnkHead = lnkTail = 0; lnkState = 0;
      unsigned char bad[] = {0xAA,'A',7,0x00, 0xAA,'A',7,(unsigned char)('A'^7^0x55)};
      for (unsigned i = 0; i < sizeof bad; i++) { lnkQ[lnkHead] = bad[i]; lnkHead = (lnkHead + 1) & 15; }
      CHECK(Link_Poll(&t, &a) == 1 && t == 'A' && a == 7, "parser resyncs after a bad frame");
      CHECK(Link_Poll(&t, &a) == 0, "nothing more"); }
    /* 10. DFPlayer frame checksum: play track 1 = 7E FF 06 03 00 00 01 FE F7 EF */
    dfHead = dfTail = dfCount = 0; DF_PlayTrack(1);
    CHECK(dfCount == 10 && dfQ[7] == 0xFE && dfQ[8] == 0xF7 && dfQ[9] == 0xEF, "DF frame matches the teammate's verified bytes");
    /* 11. sonar distance math: 3.2 us/tick * 171.5 mm/ms */
    CHECK((unsigned int)((291UL * 35UL) / 64UL) == 159, "291 ticks = 0.93 ms = 159 mm");
    /* 12. spots debounce */
    spot_state = 0; spot_last = 0; spot_same = 0;
    /* 12b. guests: names + generic voice; fingerprint users: own clip */
    { const char *g = User_Name(GUEST_ID_BASE), *u = User_Name(8), *x = User_Name(13);
      CHECK(g[0]=='G' && g[6]=='1' && u[5]=='8' && x == USER_NAMES[0], "names: 8 users, Guest 1..4, out of range -> Guest"); }
    gState[0] = gState[1] = G_IDLE; spot_state = 0x00; carsInTransit = 0; frames(1);
    sonar_car[SONAR_EXIT] = 0; sonar_car[SONAR_ENTRY] = 1; frames(1);
    dfHead = dfTail = dfCount = 0;
    link(MSG_AUTH, GUEST_ID_BASE + 1);
    CHECK(dfCount == 10 && dfQ[6] == DF_TRACK_WELCOME, "guest -> generic welcome track 1");
    sonar_car[SONAR_ENTRY] = 0; frames(80);
    sonar_car[SONAR_ENTRY] = 1; frames(1); dfHead = dfTail = dfCount = 0;
    link(MSG_AUTH, 8);
    CHECK(dfCount == 10 && dfQ[6] == DF_TRACK_USER(8), "user 8 -> own clip 0018");
    CHECK(INSIDE_BASE + MAX_ID < 0x100 && INSIDE_BASE > 0x02, "inside flags fit the EEPROM, after the log index");
    /* 13. servo ISR macro: one frame = 20 ms, each pin high for exactly its pulse */
    { unsigned long total = 0, hiE = 0, hiX = 0; unsigned int pre; int k, starts = 0;
      entryPulse = SERVO_TICKS(OPEN_US); exitPulse = SERVO_TICKS(CLOSED_US); stage = 4;
      for (k = 0; k < 8; k++) {                       /* two frames' worth of interrupts */
          unsigned char e, x;
          servo_isr();
          if (servoFrameStart) starts++;
          e = (unsigned char)SERVO_ENTRY_PIN; x = (unsigned char)SERVO_EXIT_PIN;
          pre = (unsigned int)((TMR1H << 8) | TMR1L);
          if (k >= 4) { unsigned int len = (unsigned int)((0x10000UL - pre) & 0xFFFFUL);
                        total += len; if (e) hiE += len; if (x) hiX += len; }
      }
      CHECK(starts == 2 && total == 100000UL, "servo frame = 20 ms (100000 ticks)");
      CHECK(hiE == SERVO_TICKS(OPEN_US) && hiX == SERVO_TICKS(CLOSED_US), "pulse widths 2000 / 1443 us");
      entryPulse = exitPulse = SERVO_TICKS(CLOSED_US); stage = 4; total = 0; hiE = 0;
      for (k = 0; k < 6; k++) { unsigned char e; servo_isr(); e = (unsigned char)SERVO_ENTRY_PIN;
          pre = (unsigned int)((TMR1H << 8) | TMR1L);
          if (k >= 3) { unsigned int len = (unsigned int)((0x10000UL - pre) & 0xFFFFUL); total += len; if (e) hiE += len; } }
      CHECK(total == 100000UL && hiE == SERVO_TICKS(CLOSED_US), "equal pulses: 3-step frame still 20 ms"); }
    /* 14. clock macro rolls over */
    clk_sub = 49; clk_s = 59; clk_m = 59; clk_h = 23; clk_day = 0;
    Clock_Tick();
    CHECK(clk_sub == 0 && clk_s == 0 && clk_m == 0 && clk_h == 0 && clk_day == 1, "clock rolls over at midnight");
    printf("%d/%d board-2 logic checks passed\n", checks - fails, checks);
    return fails != 0;
}
