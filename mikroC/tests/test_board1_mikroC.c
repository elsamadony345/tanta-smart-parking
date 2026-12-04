/* Host test for board1_mikroC.c: fake R307 / RC522 / link / EEPROM, logic exercised. */
#include <stdio.h>
#include <string.h>
#define HOST_TEST
unsigned char led_g, led_r, led_a, btn_e = 1, btn_d = 1, PORTB;
#define LED_GREEN led_g
#define LED_RED led_r
#define LED_ADMIN led_a
#define BTN_ENROL btn_e
#define BTN_DELETE btn_d
void Delay_ms(int x) { (void)x; }
unsigned char Button(unsigned char *p, int pin, int t, int s) { (void)p; (void)pin; (void)t; (void)s; return 0; }
unsigned char ee[256];
unsigned char ee_read(unsigned char a) { return ee[a]; }
void ee_write(unsigned char a, unsigned char v) { ee[a] = v; }
unsigned char sent[200][2]; int nsent;
void Link_Send(unsigned char t, unsigned char a) { sent[nsent][0] = t; sent[nsent][1] = a; nsent++; }
/* fake drivers */
#define FP_OK_ 0
int fake_card_at = -1, fake_finger_at = -1, loopn, fake_match = -1, saved = -1, deleted = -1, cleared;
unsigned char fake_uid[4];
unsigned char RFID_GetCard(unsigned char *uid) {
    if (fake_card_at >= 0 && loopn >= fake_card_at) { memcpy(uid, fake_uid, 4); fake_card_at = -1; return 1; } return 0; }
unsigned char fp_gen_img(void) { loopn++; if (fake_finger_at >= 0 && loopn >= fake_finger_at) { fake_finger_at = -1; return 0x00; } return 0x02; }
unsigned char fp_img2tz(unsigned char b) { (void)b; return 0; }
unsigned char fp_search_lib(unsigned char b, unsigned int *id) { (void)b; if (fake_match < 0) return 0x09; *id = fake_match; return 0; }
unsigned char fp_wait_remove(void) { return 0; }
unsigned char fp_capture(unsigned char b) { (void)b; return 0; }
unsigned char fp_save(unsigned int id) { saved = id; return 0; }
unsigned char fp_delete(unsigned int id) { deleted = id; return 0; }
unsigned char fp_delete_all(void) { cleared = 1; return 0; }
unsigned char fp_identify(unsigned int *id) { return fp_search_lib(1, id); }
#include "board1_mikroC.c"
int checks, fails;
#define CHECK(c, m) do { checks++; if (!(c)) { fails++; printf("FAIL: %s\n", m); } } while (0)
int last(unsigned char t, unsigned char a) { return nsent && sent[nsent-1][0] == t && sent[nsent-1][1] == a; }
int main(void) {
    unsigned char a[4] = {1,2,3,4}, b[4] = {9,8,7,6}, c[4] = {5,5,5,5}, d[4] = {7,7,7,7}, e[4] = {8,8,8,8}, u[4] = {0xA3,0x1F,0x5C,0x9D};
    memset(ee, 0xFF, sizeof ee); rfid_ok = 1; fp_ok = 1;
    CHECK(User_Count() == 0, "blank = nobody");
    memcpy(fake_uid, a, 4); fake_card_at = 3; loopn = 0;
    CHECK(AddUser_Mode() == 9 && last(MSG_SAVED, 9), "card -> guest ID 9, SAVED sent");
    CHECK(sent[0][0] == MSG_STATUS && sent[0][1] == ST_ENROL_ANY, "prompt 'card or finger' first");
    memcpy(fake_uid, a, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 0 && last(MSG_STATUS, ST_CARD_KNOWN), "known card");
    memcpy(fake_uid, b, 4); fake_card_at = 0; AddUser_Mode();
    memcpy(fake_uid, c, 4); fake_card_at = 0; AddUser_Mode();
    memcpy(fake_uid, d, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 12, "guest 4 = ID 12");
    memcpy(fake_uid, e, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 0 && last(MSG_STATUS, ST_GUESTS_FULL), "guests full");
    fake_finger_at = 2; fake_match = -1; loopn = 0;
    CHECK(AddUser_Mode() == 1 && saved == 1 && last(MSG_SAVED, 1), "finger -> user 1");
    fake_finger_at = 1; fake_match = 1; saved = -1;
    CHECK(AddUser_Mode() == 0 && saved == -1 && last(MSG_STATUS, ST_FINGER_USED), "same finger refused");
    { int i; for (i = 2; i <= 8; i++) { fake_finger_at = 1; fake_match = -1; AddUser_Mode(); } }
    CHECK(User_Count() == 12, "8 users + 4 guests");
    fake_finger_at = 1; fake_match = -1; CHECK(AddUser_Mode() == 0 && last(MSG_STATUS, ST_LIST_FULL), "users full");
    loopn = 0; CHECK(AddUser_Mode() == 0 && last(MSG_STATUS, ST_TIMEOUT), "timeout");
    /* normal mode */
    nsent = 0; handle_card(a); CHECK(last(MSG_AUTH, 9), "guest card -> AUTH 9");
    nsent = 0; handle_card(u);
    CHECK(nsent == 5 && sent[0][0] == MSG_DENIED && sent[0][1] == DENY_CARD && sent[4][0] == '3' && sent[4][1] == 0x9D, "unknown card -> DENIED + 4 UID bytes");
    fake_match = 5; nsent = 0; handle_finger(); CHECK(last(MSG_AUTH, 5), "finger 5 -> AUTH 5");
    fake_match = 20; nsent = 0; handle_finger(); CHECK(last(MSG_DENIED, DENY_FINGER), "R307 match not in list -> denied");
    fake_match = -1; nsent = 0; handle_finger(); CHECK(last(MSG_DENIED, DENY_FINGER), "no match -> denied");
    /* delete */
    memcpy(fake_uid, b, 4); fake_card_at = 0; DeleteUser_Mode();
    CHECK(last(MSG_DELETED, 10) && Guest_FindByCard(b) == 0, "delete guest by card");
    memcpy(fake_uid, u, 4); fake_card_at = 0; DeleteUser_Mode(); CHECK(last(MSG_STATUS, ST_UNKNOWN_CARD), "delete unknown card");
    fake_finger_at = 1; fake_match = 4; deleted = -1; DeleteUser_Mode();
    CHECK(last(MSG_DELETED, 4) && deleted == 4 && !Finger_IsUsed(4), "delete user 4 by finger");
    fake_finger_at = 1; fake_match = -1; DeleteUser_Mode(); CHECK(last(MSG_STATUS, ST_UNKNOWN_FINGER), "delete unknown finger");
    fake_finger_at = 1; fake_match = -1; CHECK(AddUser_Mode() == 4, "freed user slot 4 reused");
    User_ClearAll(); CHECK(User_Count() == 0 && cleared, "clear all");
    printf("%d/%d board-1 mikroC logic checks passed\n", checks - fails, checks);
    return fails != 0;
}
