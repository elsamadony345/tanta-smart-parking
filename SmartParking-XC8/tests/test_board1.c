/* Host test (gcc, no PIC needed) of Board 1 user-record logic and link framing. */
#include <stdio.h>
#define EASYPIC_EEPROM_H
static unsigned char fake_ee[256];
static unsigned char EEPROM_Read(unsigned char a) { return fake_ee[a]; }
static void EEPROM_Write(unsigned char a, unsigned char d) { fake_ee[a] = d; }
#define main board1_main
#include "main.c"
#undef main
volatile mock_PIR1bits_t PIR1bits; volatile mock_PIE1bits_t PIE1bits; volatile mock_RCSTAbits_t RCSTAbits;
static int fails, checks;
#define CHECK(c, m) do { checks++; if (!(c)) { fails++; printf("FAIL: %s\n", m); } } while (0)
int main(void) {
    unsigned char a[4] = {1,2,3,4}, b[4] = {9,8,7,6}, c[4] = {5,5,5,5};
    EP_PIR1.F4 = 1;  /* mock: UART TX always ready */
    for (int i = 0; i < 256; i++) fake_ee[i] = 0xFF;          /* blank chip */
    CHECK(User_Count() == 0 && User_NextFree() == 1, "blank EEPROM = no users");
    CHECK(User_Add(a, 1) == 1 && User_Add(b, 2) == 2, "add two users");
    CHECK(User_FindByCard(b) == 2 && User_FindByCard(c) == 0, "find by card");
    CHECK(User_FindByFinger(1) == 1 && User_FindByFinger(9) == 0, "find by finger");
    User_Delete(1);
    CHECK(User_FindByCard(a) == 0 && User_Count() == 1 && User_NextFree() == 1, "delete frees slot 1");
    User_Delete(0); User_Delete(200);
    CHECK(User_Count() == 1, "out-of-range delete ignored");
    CHECK(User_Add(c, 1) == 1 && User_FindByCard(c) == 1, "slot reused");
    for (int i = 0; i < 30; i++) { unsigned char u[4] = {0x10, (unsigned char)i, 0, 1}; User_Add(u, User_NextFree()); }
    CHECK(User_Count() == MAX_USERS && User_NextFree() == 0, "list full at MAX_USERS");
    CHECK(RecAddr(MAX_USERS - 1) + REC_SIZE <= 256, "records fit the EEPROM");
    CHECK(LINK_CHECK('A', 7) == ('A' ^ 7 ^ 0x55), "link check byte");
    printf("%d/%d board-1 logic checks passed\n", checks - fails, checks);
    return fails != 0;
}
