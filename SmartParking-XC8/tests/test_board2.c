/* Host test of Board 2 decision logic (gate state machine, transit, auth lane choice). */
#include <stdio.h>
#define __interrupt()
static unsigned int echo_mm[2] = {1000, 1000};
#define EP_SONAR_MEASURE(channel) echo_mm[channel]
/* host fakes: real EEPROM waits for a write that the mock never finishes */
#define EASYPIC_EEPROM_H
static unsigned char fake_ee[256];
static unsigned char EEPROM_Read(unsigned char a) { return fake_ee[a]; }
static void EEPROM_Write(unsigned char a, unsigned char d) { fake_ee[a] = d; }
#define main board2_main
#include "main.c"
#undef main
static int fails, checks;
#define CHECK(c, m) do { checks++; if (!(c)) { fails++; printf("FAIL: %s\n", m); } } while (0)
static void frames(unsigned int n) { while (n--) { clk_frames++; update_spots(); update_gate(LANE_ENTRY); update_gate(LANE_EXIT); } }
static void link(unsigned char t, unsigned char a) {   /* same dispatch as main() */
    if (t == MSG_AUTH) on_auth(a); else on_link(t, a);
}
/* Feed enough alternating readings for both lanes to debounce. */
static void set_car(unsigned char lane, unsigned char present) {
    echo_mm[lane] = present ? 950 : 1000;
    for (unsigned i = 0; i < 6; ++i) Sonar_Update();
}

static int mp3_frame(unsigned char track) {
    unsigned char frame[] = {0x7e, 0xff, 0x06, 0x12, 0, 0, track, 0, 0, 0xef};
    unsigned int checksum = 0u - (0xffu + 6u + 0x12u + track);
    frame[7] = (unsigned char)(checksum >> 8);
    frame[8] = (unsigned char)checksum;
    if (ep_df_state.count != sizeof frame) return 0;
    for (unsigned i = 0; i < sizeof frame; ++i) {
        DF_Task();
        if (EP_TXREG.value != frame[i]) return 0;
    }
    return 1;
}

int main(void) {
    EP_PIR1.F4 = 1;                       /* TX register ready */
    Sonar_Init();
    Servo_Init();
    spot_state = 0x00;  lastFree = countFree();   /* 8 free */
    gState[0] = gState[1] = G_IDLE;
    /* 1. auth with no car at any gate: nothing opens */
    link(MSG_AUTH, 3);
    CHECK(ep_servo_state.pulse[0] == (5u * CLOSED_US) && ep_servo_state.pulse[1] == (5u * CLOSED_US), "no car -> no gate opens");
    /* 2. car at entry, auth -> entry opens, transit 1 */
    set_car(SONAR_ENTRY, 1); frames(1);
    CHECK(gState[LANE_ENTRY] == G_WAIT_AUTH, "car at entry -> wait auth");
    link(MSG_AUTH, 3);
    CHECK(ep_servo_state.pulse[0] == (5u * OPEN_US) && ep_servo_state.pulse[1] == (5u * CLOSED_US), "entry arm opens");
    CHECK(carsInTransit == 1 && freeAvailable() == 7, "transit counted");
    /* 3. car stays under the arm 10 s: arm must stay open */
    frames(500);
    CHECK(ep_servo_state.pulse[0] == (5u * OPEN_US), "arm stays open while the car is there");
    /* 4. car leaves the beam: closes only after 1.5 s */
    set_car(SONAR_ENTRY, 0); frames(70);
    CHECK(ep_servo_state.pulse[0] == (5u * OPEN_US), "still open 1.4 s after");
    frames(10);
    CHECK(ep_servo_state.pulse[0] == (5u * CLOSED_US) && gState[LANE_ENTRY] == G_IDLE, "closed after 1.5 s");
    /* 5. car parks in spot 1 -> transit back to 0, free 7 */
    spot_state = 0x01; frames(1);
    CHECK(carsInTransit == 0 && freeAvailable() == 7, "parked: transit cleared");
    /* 6. exit lane */
    set_car(SONAR_EXIT, 1); frames(1);
    link(MSG_AUTH, 3);
    CHECK(ep_servo_state.pulse[1] == (5u * OPEN_US) && ep_servo_state.pulse[0] == (5u * CLOSED_US), "exit arm opens");
    set_car(SONAR_EXIT, 0); frames(80);
    CHECK(ep_servo_state.pulse[1] == (5u * CLOSED_US), "exit closes");
    /* 7. full lot: entry refused */
    spot_state = 0xFF; frames(1);
    set_car(SONAR_ENTRY, 1); frames(1);
    link(MSG_AUTH, 5);
    CHECK(ep_servo_state.pulse[0] == (5u * CLOSED_US) && gState[LANE_ENTRY] == G_WAIT_AUTH, "full -> refused, still waiting");
    set_car(SONAR_ENTRY, 0); frames(1);
    CHECK(gState[LANE_ENTRY] == G_IDLE, "car drove away -> idle");
    /* 8. both lanes waiting: first arrival wins */
    spot_state = 0x00; frames(1);
    set_car(SONAR_EXIT, 1); frames(5);
    set_car(SONAR_ENTRY, 1); frames(5);
    link(MSG_AUTH, 2);
    CHECK(ep_servo_state.pulse[1] == (5u * OPEN_US) && ep_servo_state.pulse[0] == (5u * CLOSED_US), "earlier car (exit) served first");
    link(MSG_AUTH, 4);
    CHECK(ep_servo_state.pulse[0] == (5u * OPEN_US), "second auth -> the other lane");
    /* 9. link parser: corrupted frame ignored, valid frame accepted */
    { unsigned char t, a;
      unsigned char bad[] = {0xAA,'A',7,0x00, 0xAA,'A',7,(unsigned char)('A'^7^0x55)};
      Link_Init();
      EP_PIR1.F5 = 1;
      for (unsigned i = 0; i < sizeof bad; i++) {
          EP_RCREG.value = bad[i]; Link_RxIsr();
      }
      EP_PIR1.F5 = 0;
      CHECK(Link_Poll(&t, &a) == 1 && t == 'A' && a == 7, "parser resyncs after a bad frame");
      CHECK(Link_Poll(&t, &a) == 0, "nothing more"); }
    /* 10. Named track 1: 7E FF 06 12 00 00 01 FE E8 EF */
    DF_Flush(); DF_PlayTrack(1);
    CHECK(mp3_frame(1), "MP3-folder command, parameter and checksum");
    /* 11. Original floor conversion and echo timeout at 20 MHz. */
    CHECK(((291UL * EP_SONAR_MM_Q8 + EP_SONAR_ROUND) >> 8) == 159 && EP_SONAR_ECHO_WRAPS == 8,
          "291 ticks = 159 mm, timeout at 8 wraps");
    /* 12. spots debounce */
    spot_state = 0; spot_last = 0; spot_same = 0;
    /* 12b. guests: names + generic voice; fingerprint users: own clip */
    { const char *g = User_Name(GUEST_ID_BASE), *u = User_Name(8), *x = User_Name(13);
      CHECK(g[0]=='G' && g[6]=='1' && u[5]=='8' && x == USER_NAMES[0], "names: 8 users, Guest 1..4, out of range -> Guest"); }
    gState[0] = gState[1] = G_IDLE; spot_state = 0x00; carsInTransit = 0; frames(1);
    set_car(SONAR_EXIT, 0); set_car(SONAR_ENTRY, 1); frames(1);
    DF_Flush();
    link(MSG_AUTH, GUEST_ID_BASE + 1);
    CHECK(mp3_frame(DF_TRACK_WELCOME), "guest -> generic welcome track 1");
    set_car(SONAR_ENTRY, 0); frames(80);
    set_car(SONAR_ENTRY, 1); frames(1); DF_Flush();
    link(MSG_AUTH, 8);
    CHECK(mp3_frame(DF_TRACK_USER(8)), "user 8 -> own clip 0018");
    CHECK(INSIDE_BASE + MAX_ID < 0x100 && INSIDE_BASE > 0x02, "inside flags fit the EEPROM, after the log index");
    /* 13. servo ISR macro: one frame = 20 ms, each pin high for exactly its pulse */
    { unsigned long total = 0, hiE = 0, hiX = 0; unsigned int pre; int k, starts = 0;
      Servo_Init(); entry_open(); exit_close();
      for (k = 0; k < 8; k++) {                       /* two frames' worth of interrupts */
          unsigned char e, x;
          EP_PIR1.F0 = 1; servo_isr();
          if (servoFrameStart && SERVO_PIN1 && SERVO_PIN2) starts++;
          e = (unsigned char)SERVO_PIN1; x = (unsigned char)SERVO_PIN2;
          pre = (unsigned int)((EP_TMR1H.value << 8) | EP_TMR1L.value);
          if (k >= 4) { unsigned int len = (unsigned int)((0x10000UL - pre) & 0xFFFFUL);
                        total += len; if (e) hiE += len; if (x) hiX += len; }
      }
      CHECK(starts == 2 && total == 100000UL, "servo frame = 20 ms (100000 ticks)");
      CHECK(hiE == (5u * OPEN_US) && hiX == (5u * CLOSED_US), "pulse widths 2000 / 1443 us");
      Servo_Init(); entry_close(); exit_close(); total = 0; hiE = 0;
      for (k = 0; k < 6; k++) { unsigned char e; EP_PIR1.F0 = 1; servo_isr(); e = (unsigned char)SERVO_PIN1;
          pre = (unsigned int)((EP_TMR1H.value << 8) | EP_TMR1L.value);
          if (k >= 3) { unsigned int len = (unsigned int)((0x10000UL - pre) & 0xFFFFUL); total += len; if (e) hiE += len; } }
      CHECK(total == 100000UL && hiE == (5u * CLOSED_US), "equal pulses: 3-step frame still 20 ms"); }
    /* 14. clock macro rolls over */
    clk_sub = 49; clk_s = 59; clk_m = 59; clk_h = 23; clk_day = 0;
    Clock_Tick();
    CHECK(clk_sub == 0 && clk_s == 0 && clk_m == 0 && clk_h == 0 && clk_day == 1, "clock rolls over at midnight");
    printf("%d/%d board-2 logic checks passed\n", checks - fails, checks);
    return fails != 0;
}
