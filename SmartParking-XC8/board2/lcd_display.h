/* lcd_display.h - LCD screens (Role 5, Smart Parking, Board 2)
 * Ported from mikroC. Kept the display functions and their names:
 *   LCD_Init_Display, LCD_ShowNormalStatus, LCD_ShowParkingFull, LCD_ShowWelcome,
 *   LCD_ShowGateOpening, LCD_ShowCarExiting
 * Removed after the review: main(), Gate_Move (DC motor), the IR/motor pins, the FIFO IDs.
 * Changed: Welcome / Exiting show the user's NAME (users_table.h), the idle screen shows
 * the time. New screens for denied access, admin prompts from Board 1, errors and the log.
 * LCD pins (set in main.c): RS = RE0, EN = RE1, D4..D7 = RA0..RA3.                      */
#ifndef LCD_DISPLAY_H
#define LCD_DISPLAY_H

/* Writes `text` on a whole row, padding with spaces (no flicker, no Lcd_Cmd(clear)). */
static void lcd_line(unsigned char row, const char *text) {
    unsigned char col = 0;
    Lcd_Cmd(row == 1u ? _LCD_FIRST_ROW : _LCD_SECOND_ROW);
    while (*text && col < 16u) { Lcd_Chr_Cp(*text++); col++; }
    while (col < 16u) { Lcd_Chr_Cp(' '); col++; }
}

/* Writes text at the cursor, stopping at the end of the row. */
static void lcd_text(const char *text) {
    unsigned char n = 0;
    while (*text && n < 16u) { Lcd_Chr_Cp(*text++); n++; }
}

static void lcd_2digits(unsigned char v) {
    Lcd_Chr_Cp((char)('0' + v / 10u));
    Lcd_Chr_Cp((char)('0' + v % 10u));
}

static void lcd_hex(unsigned char v) {
    const char *h = "0123456789ABCDEF";
    Lcd_Chr_Cp(h[v >> 4]);
    Lcd_Chr_Cp(h[v & 0x0Fu]);
}

/* Both rows, padded. Written out (not via lcd_line) to save a call level: the PIC16
   return stack is only 8 deep and these screens are drawn from deep inside main(). */
static void LCD_ShowMessage(const char *line1, const char *line2) {
    unsigned char row, col;
    const char *t;
    for (row = 0; row < 2u; row++) {
        Lcd_Cmd(row == 0u ? _LCD_FIRST_ROW : _LCD_SECOND_ROW);
        t = (row == 0u) ? line1 : line2;
        for (col = 0; col < 16u; col++) Lcd_Chr_Cp(*t ? *t++ : ' ');
    }
}

static void LCD_Init_Display(void) {
    Delay_ms(300);                       /* let the LCD power up */
    Lcd_Init();
    Lcd_Cmd(_LCD_CLEAR);
    Lcd_Cmd(_LCD_CURSOR_OFF);
}

static void LCD_ShowParkingFull(void) {
    LCD_ShowMessage("PARKING FULL!", "NO FREE SPACES");
}

/* Idle screen:  SMART PARKING  /  FREE: 05  14:32 */
static void LCD_ShowNormalStatus(unsigned char freeSpots) {
    unsigned char d, h, m, s;
    if (freeSpots == 0u) { LCD_ShowParkingFull(); return; }
    if (freeSpots > 99u) freeSpots = 99u;
    Clock_Get(&d, &h, &m, &s);
    lcd_line(1, "SMART PARKING");
    lcd_line(2, "FREE: ");
    Lcd_Chr(2, 7, (char)('0' + freeSpots / 10u));
    Lcd_Chr_Cp((char)('0' + freeSpots % 10u));
    Lcd_Chr(2, 12, (char)('0' + h / 10u));
    Lcd_Chr_Cp((char)('0' + h % 10u));
    Lcd_Chr_Cp(':');
    lcd_2digits(m);
}

static void LCD_ShowWelcome(unsigned char userID) {
    LCD_ShowMessage("WELCOME!", User_Name(userID));
}

static void LCD_ShowGateOpening(void) {
    LCD_ShowMessage("GATE OPENING", "PLEASE WAIT");
}

static void LCD_ShowCarExiting(unsigned char userID) {
    LCD_ShowMessage("GOODBYE!", User_Name(userID));
}

static void LCD_ShowScanPrompt(unsigned char entry) {
    LCD_ShowMessage(entry ? "ENTRY: scan card" : "EXIT: scan card", "or fingerprint");
}

static void LCD_ShowDenied(unsigned char reason) {
    LCD_ShowMessage("ACCESS DENIED", reason == DENY_FINGER ? "Unknown finger" : "Unknown card");
}

static void LCD_ShowUid(const unsigned char *uid) {   /* for copying into users_seed.h */
    unsigned char i;
    lcd_line(2, "UID");
    Lcd_Cmd(_LCD_SECOND_ROW + 4u);
    for (i = 0; i < 4u; i++) { lcd_hex(uid[i]); Lcd_Chr_Cp(' '); }
}

/* Admin / enrol prompts sent by Board 1 (MSG_STATUS). */
static void LCD_ShowAdmin(unsigned char code) {
    switch (code) {
        case ST_ENROL_SCAN:    LCD_ShowMessage("ADD USER", "Scan card..."); break;
        case ST_PLACE_FINGER:  LCD_ShowMessage("ADD USER", "Place finger"); break;
        case ST_REMOVE_FINGER: LCD_ShowMessage("ADD USER", "Remove finger"); break;
        case ST_AGAIN:         LCD_ShowMessage("ADD USER", "Same finger agn"); break;
        case ST_FAILED:        LCD_ShowMessage("ADD USER", "Finger failed"); break;
        case ST_TIMEOUT:       LCD_ShowMessage("ADMIN", "Timeout"); break;
        case ST_LIST_FULL:     LCD_ShowMessage("ADD USER", "Users full (8)"); break;
        case ST_DELETE_SCAN:   LCD_ShowMessage("DELETE USER", "Scan card..."); break;
        case ST_UNKNOWN_CARD:  LCD_ShowMessage("DELETE USER", "Unknown card"); break;
        case ST_FINGER_USED:   LCD_ShowMessage("ADD USER", "Finger used"); break;
        case ST_CLEARING:      LCD_ShowMessage("CLEAR ALL", "Clearing..."); break;
        case ST_ALL_DELETED:   LCD_ShowMessage("CLEAR ALL", "All deleted"); break;
        case ST_REENROL:       LCD_ShowMessage("Known card", "New finger..."); break;
        case ST_ENROL_ANY:     LCD_ShowMessage("ADD USER/GUEST", "Card or finger"); break;
        case ST_DELETE_ANY:    LCD_ShowMessage("DELETE", "Card or finger"); break;
        case ST_UNKNOWN_FINGER:LCD_ShowMessage("DELETE USER", "Unknown finger"); break;
        case ST_CARD_KNOWN:    LCD_ShowMessage("ADD GUEST", "Card already in"); break;
        case ST_GUESTS_FULL:   LCD_ShowMessage("ADD GUEST", "Guests full (4)"); break;
        default:               LCD_ShowMessage("ADMIN", "?"); break;
    }
}

static void LCD_ShowError(unsigned char code) {
    LCD_ShowMessage("BOARD 1 ERROR", code == ERR_R307 ? "Fingerprint" : "Card reader");
}

/* Log viewer:  #12 IN  User 03  /  d0 14:32:07 F5 */
static void LCD_ShowLog(unsigned int n, const unsigned char *rec) {
    const char *what;
    char num[6];
    switch (rec[4]) {
        case EV_IN:      what = "IN "; break;
        case EV_OUT:     what = "OUT"; break;
        case EV_DENIED:  what = "DEN"; break;
        case EV_FULL:    what = "FUL"; break;
        case EV_ADDED:   what = "ADD"; break;
        case EV_DELETED: what = "DEL"; break;
        default:         what = "BOO"; break;
    }
    WordToStr(n + 1u, num);
    /* Lcd_Cmd + Lcd_Chr_Cp only (no Lcd_Out): keeps this inside the 8-level stack */
    lcd_line(1, "#");
    Lcd_Cmd(_LCD_FIRST_ROW + 1u);
    lcd_text(Ltrim(num));
    Lcd_Chr_Cp(' ');
    lcd_text(what);
    Lcd_Chr_Cp(' ');
    lcd_text(rec[5] ? User_Name(rec[5]) : "-");
    lcd_line(2, "d");
    Lcd_Cmd(_LCD_SECOND_ROW + 1u);
    Lcd_Chr_Cp((char)('0' + rec[0] % 10u));
    Lcd_Chr_Cp(' ');
    lcd_2digits(rec[1]); Lcd_Chr_Cp(':'); lcd_2digits(rec[2]); Lcd_Chr_Cp(':'); lcd_2digits(rec[3]);
    Lcd_Chr_Cp(' '); Lcd_Chr_Cp('F');
    Lcd_Chr_Cp((char)('0' + rec[6] % 10u));
}

#endif
