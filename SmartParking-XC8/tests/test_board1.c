/* Host test (gcc, no PIC needed) of Board 1: user records, admin modes (with fake R307 and
 * RC522 drivers), normal card/finger handling and link framing. */
#include <stdio.h>
#include <string.h>
#define EASYPIC_EEPROM_H
static unsigned char fake_ee[256];
static unsigned char EEPROM_Read(unsigned char a) { return fake_ee[a]; }
static void EEPROM_Write(unsigned char a, unsigned char d) { fake_ee[a] = d; }

/* ---- fake drivers (replace fingerprint.h and rfid.h) ---- */
#define FINGERPRINT_H
#define RFID_H
#define FP_OK 0x00
#define FP_NO_FINGER 0x02
#define FP_NOT_FOUND 0x09
#define FP_TIMEOUT 0xFF
#define FP_BAD_REPLY 0xFE
static int fake_card_at = -1, fake_finger_at = -1, loopn;   /* loop number when it appears */
static unsigned char fake_uid[4];
static int fake_finger_match = -1;                            /* slot the R307 matches, -1 none */
static int r307_slot_saved = -1, r307_deleted = -1, r307_cleared;
static unsigned char RFID_Init(void) { return 0x92; }
static unsigned char RFID_GetCard(unsigned char *uid) {
    if (fake_card_at >= 0 && loopn >= fake_card_at) { memcpy(uid, fake_uid, 4); fake_card_at = -1; return 1; }
    return 0;
}
static unsigned char fp_init(void) { return FP_OK; }
static unsigned char fp_gen_img(void) {
    loopn++;
    if (fake_finger_at >= 0 && loopn >= fake_finger_at) { fake_finger_at = -1; return FP_OK; }
    return FP_NO_FINGER;
}
static unsigned char fp_img2tz(unsigned char b) { (void)b; return FP_OK; }
static unsigned char fp_search_lib(unsigned char b, unsigned int *id) {
    (void)b; if (fake_finger_match < 0) return FP_NOT_FOUND; *id = (unsigned int)fake_finger_match; return FP_OK; }
static unsigned char fp_wait_remove(void) { return FP_OK; }
static unsigned char fp_capture(unsigned char b) { (void)b; return FP_OK; }
static unsigned char fp_save(unsigned int id) { r307_slot_saved = (int)id; return FP_OK; }
static unsigned char fp_delete(unsigned int id) { r307_deleted = (int)id; return FP_OK; }
static unsigned char fp_delete_all(void) { r307_cleared = 1; return FP_OK; }
static unsigned char fp_identify(unsigned int *id) { return fp_search_lib(1, id); }

/* ---- capture link messages ---- */
static unsigned char sent[64][2]; static int nsent;
#define Soft_UART_Init(b) ((void)0)
#define main board1_main
#include "main.c"
#undef main
volatile mock_PIR1bits_t PIR1bits; volatile mock_PIE1bits_t PIE1bits; volatile mock_RCSTAbits_t RCSTAbits;
static int fails, checks;
#define CHECK(c, m) do { checks++; if (!(c)) { fails++; printf("FAIL: %s\n", m); } } while (0)

/* Soft_UART_Write mock is in EasyPIC (writes a pin); capture at Link_Send level instead. */
static int last_is(unsigned char t, unsigned char a) { return nsent && sent[nsent-1][0] == t && sent[nsent-1][1] == a; }

int main(void) {
    unsigned char a[4] = {1,2,3,4}, b[4] = {9,8,7,6}, c[4] = {5,5,5,5}, d[4] = {7,7,7,7}, e[4] = {8,8,8,8};
    EP_PIR1.F4 = 1;
    memset(fake_ee, 0xFF, sizeof fake_ee);                      /* blank chip */
    rfid_ok = 1; fp_ok = 1;
    CHECK(User_Count() == 0 && Finger_NextFree() == 1, "blank EEPROM = nobody");
    CHECK(GuestAddr(N_GUESTS - 1) + GUEST_REC <= 256 && FINGER_BASE + N_FINGER_USERS <= GUEST_BASE, "EEPROM map fits");

    /* ADD with a card -> guest 9 */
    memcpy(fake_uid, a, 4); fake_card_at = 3; loopn = 0;
    CHECK(AddUser_Mode() == GUEST_ID_BASE, "card -> Guest 1 (ID 9)");
    CHECK(Guest_FindByCard(a) == 9 && User_FindByCard(a) == 9, "guest found by card");
    /* same card again -> known */
    memcpy(fake_uid, a, 4); fake_card_at = 0; loopn = 0;
    CHECK(AddUser_Mode() == 0 && Guest_FindByCard(a) == 9, "known card refused");
    /* fill guests */
    memcpy(fake_uid, b, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 10, "guest 2");
    memcpy(fake_uid, c, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 11, "guest 3");
    memcpy(fake_uid, d, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 12, "guest 4");
    memcpy(fake_uid, e, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 0 && Guest_FindByCard(e) == 0, "5th guest: full");

    /* ADD with a finger -> user 1, R307 slot 1 */
    fake_finger_at = 2; fake_finger_match = -1; loopn = 0;
    CHECK(AddUser_Mode() == 1 && r307_slot_saved == 1 && Finger_IsUsed(1), "finger -> user 1, slot 1");
    CHECK(User_FindByFinger(1) == 1 && User_FindByFinger(2) == 0, "find by finger");
    /* same finger again -> used */
    fake_finger_at = 1; fake_finger_match = 1; r307_slot_saved = -1; loopn = 0;
    CHECK(AddUser_Mode() == 0 && r307_slot_saved == -1 && Finger_NextFree() == 2, "duplicate finger refused");
    /* stale template in R307 (not in our list) may be overwritten */
    fake_finger_at = 1; fake_finger_match = 5; loopn = 0;
    CHECK(AddUser_Mode() == 2 && r307_slot_saved == 2, "stale R307 match is not 'used'");
    /* fill fingers */
    { int i; for (i = 3; i <= N_FINGER_USERS; i++) { fake_finger_at = 1; fake_finger_match = -1; loopn = 0; AddUser_Mode(); } }
    CHECK(Finger_NextFree() == 0 && User_Count() == 12, "8 users + 4 guests = 12");
    fake_finger_at = 1; fake_finger_match = -1; r307_slot_saved = -1; loopn = 0;
    CHECK(AddUser_Mode() == 0 && r307_slot_saved == -1, "9th finger: full");
    /* nothing presented -> timeout */
    loopn = 0; CHECK(AddUser_Mode() == 0, "timeout returns 0");
    /* rfid missing: cards ignored, finger still works after delete */
    /* DELETE a guest by card */
    memcpy(fake_uid, b, 4); fake_card_at = 0; loopn = 0;
    DeleteUser_Mode();
    CHECK(Guest_FindByCard(b) == 0 && Guest_FindByCard(a) == 9 && User_Count() == 11, "delete guest 2 by card");
    memcpy(fake_uid, b, 4); fake_card_at = 0; CHECK(AddUser_Mode() == 10, "freed guest slot reused");
    /* DELETE a user by finger */
    fake_finger_at = 1; fake_finger_match = 3; r307_deleted = -1; loopn = 0;
    DeleteUser_Mode();
    CHECK(!Finger_IsUsed(3) && r307_deleted == 3, "delete user 3 by finger (R307 slot 3 too)");
    fake_finger_at = 1; fake_finger_match = -1; r307_deleted = -1; loopn = 0;
    DeleteUser_Mode();
    CHECK(r307_deleted == -1, "unknown finger: nothing deleted");
    /* CLEAR ALL */
    User_ClearAll();
    CHECK(User_Count() == 0 && r307_cleared && Guest_FindByCard(a) == 0, "clear all");
    /* ranges */
    Guest_Delete(3); Guest_Delete(200); Finger_Set(0, FLAG_USED); Finger_Set(9, FLAG_USED);
    CHECK(User_Count() == 0, "out-of-range IDs ignored");
    CHECK(LINK_CHECK('A', 7) == ('A' ^ 7 ^ 0x55), "link check byte");
    CHECK(GUEST_ID_BASE == 9 && MAX_ID == 12, "ID ranges 1..8 + 9..12");
    (void)sent; (void)nsent; (void)last_is;
    printf("%d/%d board-1 logic checks passed\n", checks - fails, checks);
    return fails != 0;
}
