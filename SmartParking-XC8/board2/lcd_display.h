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

static void LCD_ShowMessage(const char *line1, const char *line2) {
    lcd_line(1, line1);
    lcd_line(2, line2);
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
    Lcd_Cmd(_LCD_SECOND_ROW + 6u);
    lcd_2digits(freeSpots);
    Lcd_Cmd(_LCD_SECOND_ROW + 11u);
    lcd_2digits(h);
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
    static const struct { const char *title, *prompt; } messages[] = {
        [ST_ENROL_SCAN] = { "ADD USER", "Scan card..." },
        [ST_PLACE_FINGER] = { "ADD USER", "Place finger" },
        [ST_REMOVE_FINGER] = { "ADD USER", "Remove finger" },
        [ST_AGAIN] = { "ADD USER", "Same finger agn" },
        [ST_FAILED] = { "ADD USER", "Finger failed" },
        [ST_TIMEOUT] = { "ADMIN", "Timeout" },
        [ST_LIST_FULL] = { "ADD USER", "Users full (8)" },
        [ST_DELETE_SCAN] = { "DELETE USER", "Scan card..." },
        [ST_UNKNOWN_CARD] = { "DELETE USER", "Unknown card" },
        [ST_FINGER_USED] = { "ADD USER", "Finger used" },
        [ST_CLEARING] = { "CLEAR ALL", "Clearing..." },
        [ST_ALL_DELETED] = { "CLEAR ALL", "All deleted" },
        [ST_REENROL] = { "Known card", "New finger..." },
        [ST_ENROL_ANY] = { "ADD USER/GUEST", "Card or finger" },
        [ST_DELETE_ANY] = { "DELETE", "Card or finger" },
        [ST_UNKNOWN_FINGER] = { "DELETE USER", "Unknown finger" },
        [ST_CARD_KNOWN] = { "ADD GUEST", "Card already in" },
        [ST_GUESTS_FULL] = { "ADD GUEST", "Guests full (4)" },
        [0] = { "ADMIN", "?" },
    };
    if (code >= sizeof(messages) / sizeof(messages[0])) code = 0;
    LCD_ShowMessage(messages[code].title, messages[code].prompt);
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
