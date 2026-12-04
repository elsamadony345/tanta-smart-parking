/* Host test for board2_mikroC.c: mikroC library + registers mocked, logic exercised. */
#include <stdio.h>
#include <string.h>
#define HOST_TEST
/* registers */
unsigned char PORTB, PORTC, PORTD, TRISB, TRISC, TRISD, TMR0, TMR1H, TMR1L, T1CON, TXREG, RCREG,
              OPTION_REG, ADCON1, CMCON;
/* bits */
unsigned char b_gie, b_peie, b_t0if, b_tmr1if, b_tmr1ie, b_txif = 1, b_rcif, b_rcie, b_oerr, b_cren;
unsigned char pin_entry, pin_exit, trig_e, echo_e, trig_x, echo_x, btn_log = 1;
#define SERVO_ENTRY_PIN pin_entry
#define SERVO_EXIT_PIN  pin_exit
#define TRIG_ENTRY trig_e
#define ECHO_ENTRY echo_e
#define TRIG_EXIT  trig_x
#define ECHO_EXIT  echo_x
#define BTN_LOG    btn_log
#define F_GIE b_gie
#define F_PEIE b_peie
#define F_T0IF b_t0if
#define F_TMR1IF b_tmr1if
#define F_TMR1IE b_tmr1ie
#define F_TXIF b_txif
#define F_RCIF b_rcif
#define F_RCIE b_rcie
#define F_OERR b_oerr
#define F_CREN b_cren
/* mikroC library mocks */
#define _LCD_FIRST_ROW 0x80
#define _LCD_SECOND_ROW 0xC0
#define _LCD_CLEAR 1
#define _LCD_CURSOR_OFF 12
static char scr[2][41]; static int cr, cc;
void Lcd_Cmd(unsigned char c) { if (c >= 0x80) { cr = (c & 0x40) ? 1 : 0; cc = c & 0x3F; } }
void Lcd_Chr_Cp(char c) { if (cc < 40) scr[cr][cc++] = c; }
void Lcd_Init(void) { memset(scr, ' ', sizeof scr); scr[0][40] = scr[1][40] = 0; }
void Delay_ms(int x) { (void)x; }
void Delay_us(int x) { (void)x; }
void UART1_Init(long b) { (void)b; }
unsigned char i2c_present = 0;
unsigned char I2C1_Start(void) { return 0; }
unsigned char I2C1_Wr(unsigned char d) { (void)d; return i2c_present ? 0 : 1; }
void I2C1_Stop(void) {}
void I2C1_Repeated_Start(void) {}
void I2C1_Init(long c) { (void)c; }
unsigned char I2C1_Rd(unsigned char a) { (void)a; return 0; }
#include "board2_mikroC.c"

static int checks, fails;
#define CHECK(c, m) do { checks++; if (!(c)) { fails++; printf("FAIL: %s\n", m); } } while (0)
static int row_is(int r, const char *t) { char b[17]; memcpy(b, scr[r], 16); b[16] = 0;
    char e[17]; snprintf(e, 17, "%-16s", t); return strcmp(b, e) == 0; }
static void show(void) { printf("  [%.16s]\n  [%.16s]\n", scr[0], scr[1]); }
static void tick_frames(int n) { int i, k; for (i = 0; i < n; i++) for (k = 0; k < 4; k++) { b_tmr1if = 1; interrupt(); } }
static void send(unsigned char t, unsigned char a) {
    unsigned char f[4] = { 0xAA, t, a, (unsigned char)(t ^ a ^ 0x55) }; int i;
    for (i = 0; i < 4; i++) { RCREG = f[i]; b_rcif = 1; interrupt(); b_rcif = 0; }
    { unsigned char ty, ar; while (Link_Poll(&ty, &ar)) { if (ty == MSG_AUTH) on_auth(ar); else on_link(ty, ar); } }
}

int main(void) {
    Lcd_Init(); b_tmr1ie = 1; b_rcie = 1;
    /* --- servo frame timing (ticks of 0.2 us) --- */
    { unsigned long tot = 0, he = 0, hx = 0; int k, starts = 0;
      entryPulse = OPEN_US * 5; exitPulse = CLOSED_US * 5; stage = 4;
      for (k = 0; k < 8; k++) { b_tmr1if = 1; interrupt();
          if (servoFrameStart) starts++;
          unsigned len = (0x10000u - ((TMR1H << 8) | TMR1L)) & 0xFFFF;
          if (k >= 4) { tot += len; if (pin_entry) he += len; if (pin_exit) hx += len; } }
      CHECK(starts == 2 && tot == 100000UL, "servo frame 20 ms");
      CHECK(he == OPEN_US * 5 && hx == CLOSED_US * 5, "servo pulses 2000/1443 us");
      entryPulse = exitPulse = CLOSED_US * 5; stage = 4; tot = 0; he = 0;
      for (k = 0; k < 6; k++) { b_tmr1if = 1; interrupt();
          unsigned len = (0x10000u - ((TMR1H << 8) | TMR1L)) & 0xFFFF;
          if (k >= 3) { tot += len; if (pin_entry) he += len; } }
      CHECK(tot == 100000UL && he == CLOSED_US * 5, "equal pulses still 20 ms"); }
    /* --- clock --- */
    clk_sub = 49; clk_s = 59; clk_m = 59; clk_h = 23; clk_day = 0; stage = 3;
    b_tmr1if = 1; interrupt(); b_tmr1if = 1; interrupt();    /* stage 3 -> 4 (frame start) */
    CHECK(clk_h == 0 && clk_m == 0 && clk_s == 0 && clk_day == 1, "clock rollover");
    /* --- sonar conversion: 1000 ticks (3.2 ms) = 546 mm --- */
    { unsigned t = 1000; unsigned mm = (t >> 1) + (t >> 5) + (t >> 6); CHECK(mm == 546, "sonar ticks->mm"); }
    /* --- spots --- */
    PORTD = 0xFF; Spots_Init(); CHECK(countFree() == 8, "8 free");
    PORTD = 0xFC; Spots_Update(); Spots_Update(); CHECK(countFree() == 8, "debounce holds");
    Spots_Update(); Spots_Update(); CHECK(countFree() == 6, "2 cars after 3 scans");
    PORTD = 0xFF; Spots_Init();
    /* --- start state --- */
    Log_Init(); CHECK(log_ok == 0, "no AT24C256 -> logging off");
    gState[0] = gState[1] = G_IDLE; lastFree = countFree(); msgActive = 0;
    entryPulse = exitPulse = CLOSED_US * 5; stage = 4;
    LCD_ShowNormalStatus(freeAvailable()); show();
    CHECK(row_is(0, "SMART PARKING") && scr[1][6] == '0' && scr[1][7] == '8', "idle screen FREE 08");
    /* --- auth with no car at a gate --- */
    send(MSG_AUTH, 3); show();
    CHECK(row_is(0, "User 3") && row_is(1, "Drive to a gate"), "auth without car");
    CHECK(entryPulse == CLOSED_US * 5, "no arm opened");
    /* --- car at entry, auth --- */
    sonar_car[0] = 1; update_gate(0); show();
    CHECK(gState[0] == G_WAIT_AUTH && row_is(0, "ENTRY: scan card"), "entry prompt");
    send(MSG_AUTH, 3); show();
    CHECK(entryPulse == OPEN_US * 5 && row_is(0, "WELCOME!") && row_is(1, "User 3"), "entry opens + welcome");
    CHECK(ee_mem[INSIDE_BASE + 3] == 1 && carsInTransit == 1, "user 3 inside, 1 in transit");
    CHECK(dfCount == 10 && dfQ[3] == 0x12 && dfQ[6] == 13, "voice: 0x12 track 13");
    /* car stays under the beam: no close */
    tick_frames(100); update_gate(0); CHECK(gState[0] == G_OPEN, "stays open while car there");
    sonar_car[0] = 0; update_gate(0); tick_frames(74); update_gate(0);
    CHECK(gState[0] == G_OPEN, "not closed before 1.5 s");
    tick_frames(2); update_gate(0);
    CHECK(gState[0] == G_IDLE && entryPulse == CLOSED_US * 5, "closes 1.5 s after the car left");
    /* car parks: transit cleared */
    PORTD = 0xFE; Spots_Update(); Spots_Update(); Spots_Update(); Spots_Update(); update_spots();
    CHECK(carsInTransit == 0 && freeAvailable() == 7, "parked: 7 free, transit 0");
    /* --- exit lane --- */
    dfCount = dfHead = dfTail = 0;
    sonar_car[1] = 1; update_gate(1); send(MSG_AUTH, 3); show();
    CHECK(exitPulse == OPEN_US * 5 && row_is(0, "GOODBYE!") && ee_mem[INSIDE_BASE + 3] == 0, "exit opens + goodbye");
    CHECK(dfQ[3] == 0x12 && dfQ[6] == 101, "voice goodbye 101");
    sonar_car[1] = 0; tick_frames(80); update_gate(1); CHECK(gState[1] == G_IDLE, "exit closes");
    /* --- full lot --- */
    PORTD = 0x00; Spots_Update(); Spots_Update(); Spots_Update(); Spots_Update(); update_spots();
    sonar_car[0] = 1; gState[0] = G_IDLE; update_gate(0); send(MSG_AUTH, 5); show();
    CHECK(row_is(0, "PARKING FULL!") && gState[0] == G_WAIT_AUTH && entryPulse == CLOSED_US * 5, "full: refused, arm closed");
    /* --- denied + UID --- */
    send(MSG_DENIED, 1); send('0', 0xA3); send('1', 0x1F); send('2', 0x5C); send('3', 0x9D); show();
    CHECK(row_is(0, "ACCESS DENIED") && row_is(1, "UID A3 1F 5C 9D"), "denied + UID");
    send(MSG_DENIED, 2); CHECK(row_is(1, "Unknown finger"), "denied finger");
    /* --- admin prompts, all within 16 chars --- */
    { int c; for (c = 1; c <= 18; c++) { send(MSG_STATUS, c); CHECK(scr[0][16] == ' ' && scr[1][16] == ' ', "admin text <= 16"); } }
    send(MSG_STATUS, ST_AGAIN); show(); CHECK(row_is(1, "Same finger agn"), "again text");
    send(MSG_SAVED, 7); CHECK(row_is(0, "USER SAVED") && row_is(1, "User 7"), "saved");
    send(MSG_HELLO, 5); show(); CHECK(row_is(1, "Users stored: 05"), "hello");
    send(MSG_ERROR, 2); CHECK(row_is(1, "Card reader"), "error rc522");
    /* --- bad checksum is ignored, resync works --- */
    { unsigned char f[] = { 0xAA, 'A', 3, 0x00, 0xAA, 'S', 6, (unsigned char)('S' ^ 6 ^ 0x55) }; int i; unsigned char ty, ar, got = 0;
      for (i = 0; i < 8; i++) { RCREG = f[i]; b_rcif = 1; interrupt(); }
      while (Link_Poll(&ty, &ar)) got = ty;
      CHECK(got == 'S', "bad frame dropped, next one parsed"); }
    /* --- guests: generic voice, name "Guest n" --- */
    PORTD = 0xFF; Spots_Update(); Spots_Update(); Spots_Update(); Spots_Update(); update_spots(); carsInTransit = 0;
    gState[0] = G_IDLE; sonar_car[0] = 1; update_gate(0); dfCount = dfHead = dfTail = 0;
    send(MSG_AUTH, GUEST_ID_BASE + 2); show();
    CHECK(row_is(1, "Guest 3") && dfQ[3] == 0x12 && dfQ[6] == 1, "guest 3: name + generic welcome");
    send(MSG_STATUS, ST_ENROL_ANY); show(); CHECK(row_is(0, "ADD USER/GUEST") && row_is(1, "Card or finger"), "enrol any");
    send(MSG_STATUS, ST_GUESTS_FULL); CHECK(row_is(1, "Guests full (4)"), "guests full");
    send(MSG_SAVED, 12); CHECK(row_is(1, "Guest 4"), "saved guest 4");
    /* --- log viewer screen --- */
    { unsigned char rec[8] = { 3, 14, 32, 7, 'I', 3, 5, 0x5A }; LCD_ShowLog(11, rec); show();
      CHECK(row_is(0, "#12 IN  User 3") && row_is(1, "d3 14:32:07 F5"), "log screen"); }
    printf("%d/%d board-2 mikroC logic checks passed\n", checks - fails, checks);
    return fails != 0;
}
