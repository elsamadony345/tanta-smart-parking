/* =====================================================================================
 *  Smart Parking - BOARD 1 (authentication)        PIC16F877A @ 20 MHz, XC8 + EasyPIC-XC8
 *
 *  Recognises a user by RFID card OR fingerprint and sends the user ID to Board 2.
 *  Board 2 decides entry/exit (which lane's HC-SR04 sees a car), opens the gate, greets,
 *  logs. Board 1 has no LCD: its prompts are shown on Board 2's LCD over the link.
 *
 *  Modules (teammates' code, ported, names unchanged):
 *    fingerprint.h   Role 3  R307 driver         fp_init, fp_identify, fp_enroll, ...
 *    rfid.h          Role 2  RC522 driver        RFID_Init, RFID_GetCard, ...
 *    user_records.h  Role 8  user list (EEPROM)  User_FindByCard, AddUser_Mode, ...
 *    link_tx.h       link to Board 2             Link_SendAuth, Link_Status, ...
 *    users_seed.h    hard-coded team cards
 *
 *  PIN MAP - BOARD 1   (physical DIP-40 pin numbers; full table: README "Board 1 - physical pin table")
 *    RC3 SCK (18)  RC4 MISO (23)  RC5 MOSI (24)  RB0 CS (33)  RB1 RST (34) ... RC522 (3.3 V only!)
 *        MISO -> SN74LS245 A2->B2 + 2.2k pull-up -> RC4; SCK/MOSI/CS/RST via 2.2k/3.3k dividers
 *    RC6 TX (25)  RC7 RX (26) ....................... R307 (57600 baud)
 *        R307 TXD -> SN74LS245 A1->B1 + 2.2k pull-up -> RC7; RC6 -> 2.2k/3.3k divider -> R307 RXD
 *    RD7 (30) ....................................... link TX -> Board 2 RC7 (pin 26) (9600) + shared GND
 *    RB2 (35) ....................................... ENROL button  (to GND, internal pull-up)
 *    RB4 (37) ....................................... DELETE button (to GND, internal pull-up)
 *    RD0 (19) / RD1 (20) / RD2 (21) ................. LED green / red / yellow (330 R to GND)
 *    MCLR (1)  RB6 PGC (39)  RB7 PGD (40) ........... ICSP (keep RB6/RB7 free)
 *    OSC1 (13) / OSC2 (14) 20 MHz + 22 pF; VDD 11/32, VSS 12/31 (100 nF per pair); all other pins unused
 *  Users: fingerprint users = IDs 1..8 (R307 slot = ID), guest cards = IDs 9..12.
 *  Admin (one-shot, yellow LED on while it runs):
 *         ENROL  then tap a card = new guest,      or place a finger = new user
 *         DELETE then tap the card = delete guest, or place the finger = delete user
 *         hold ENROL + DELETE for 3 s = delete ALL users, guests and fingers
 * ===================================================================================== */
#define _XTAL_FREQ 20000000UL

#define SOFT_UART_TX            RD7_bit          /* link to Board 2 */
#define SOFT_UART_TX_Direction  TRISD7_bit
#define SOFT_UART_BAUD          9600UL

#define LINK_MODE               LINK_SOFT_TX
#define FP_LIB_SIZE             32u
#define RC522_CS                RB0_bit
#define RC522_CS_Direction      TRISB0_bit
#define RC522_RST               RB1_bit
#define RC522_RST_Direction     TRISB1_bit
#define RC522_SPI_CLOCK         _SPI_MASTER_OSC_DIV64  /* 312.5 kHz for first bring-up */

#define EASYPIC_CORE_ONLY
#include "EasyPIC.h"
#include "easypic/uart.h"
#include "easypic/spi.h"
#include "easypic/eeprom.h"
#include "easypic/soft_uart.h"
#include "users_seed.h"
#include "fingerprint.h"
#include "rfid.h"
#include "link_tx.h"
#include "user_records.h"

#define BTN_ENROL   RB2_bit
#define BTN_DELETE  RB4_bit
#define LED_GREEN   RD0_bit
#define LED_RED     RD1_bit
#define LED_ADMIN   RD2_bit

static void blink(unsigned char green) {         /* short feedback on Board 1 itself */
    if (green) LED_GREEN = 1; else LED_RED = 1;
    Delay_ms(300);
    LED_GREEN = 0; LED_RED = 0;
}

static void handle_card(unsigned char *uid) {
    unsigned char id = User_FindByCard(uid), i;
    if (id) {
        Link_SendAuth(id);
        blink(1);
    } else {
        Link_SendDenied(DENY_CARD);
        for (i = 0; i < 4u; i++) Link_Send((unsigned char)(MSG_UID_BASE + i), uid[i]);
        blink(0);
    }
}

static void handle_finger(void) {
    unsigned int fid;
    unsigned char r, id;
    r = fp_identify(&fid);
    if (r == FP_NO_FINGER) return;
    if (r == FP_OK) {
        id = User_FindByFinger((unsigned char)fid);
        if (id) { Link_SendAuth(id); blink(1); }
        else    { Link_SendDenied(DENY_FINGER); blink(0); }   /* in R307 but not in the list */
        (void)fp_wait_remove();                                /* report once per touch */
    } else if (r == FP_NOT_FOUND) {
        Link_SendDenied(DENY_FINGER);
        blink(0);
        (void)fp_wait_remove();
    } else if (r == FP_TIMEOUT || r == FP_BAD_REPLY) {
        fp_ok = 0;                                             /* sensor lost: retry later */
        Link_Send(MSG_ERROR, ERR_R307);
    }
}

/* Reads the buttons and returns what to do. The admin modes themselves are run from
 * main() so their deep driver calls (RC522 / R307) stay inside the 8-level PIC16 stack. */
#define ACT_NONE    0
#define ACT_ENROL   1
#define ACT_DELETE  2
#define ACT_CLEAR   3

static unsigned char handle_buttons(void) {
    unsigned int held;
    if (BTN_ENROL == 0 && BTN_DELETE == 0) {                   /* both: clear all after 3 s */
        for (held = 0; held < 300u && BTN_ENROL == 0 && BTN_DELETE == 0; held++) Delay_ms(10);
        return (held >= 300u) ? ACT_CLEAR : ACT_NONE;
    }
    if (Button(&PORTB, 2, 30, 0)) {                            /* ENROL */
        while (BTN_ENROL == 0) { if (BTN_DELETE == 0) return ACT_NONE; } /* maybe "both" */
        return ACT_ENROL;
    }
    if (Button(&PORTB, 4, 30, 0)) {                            /* DELETE */
        while (BTN_DELETE == 0) { if (BTN_ENROL == 0) return ACT_NONE; }
        return ACT_DELETE;
    }
    return ACT_NONE;
}

void main(void) {
    unsigned char uid[4], version;
    unsigned int retry = 0;

    EasyPIC_AllDigital();
    OPTION_REG_F7 = 0;                    /* PORTB weak pull-ups on (buttons to GND) */
    TRISB2_bit = 1; TRISB4_bit = 1;
    TRISD0_bit = 0; TRISD1_bit = 0; TRISD2_bit = 0;
    LED_GREEN = 0; LED_RED = 0; LED_ADMIN = 1;

    Link_Init();
    Delay_ms(1500);                       /* let Board 2 finish its start-up (DFPlayer) */

    version = RFID_Init();
    rfid_ok = (version != 0x00u && version != 0xFFu);   /* 0x91/0x92 genuine, 0x88/0xB2 clones */
    if (!rfid_ok) Link_Send(MSG_ERROR, ERR_RC522);

    fp_ok = (fp_init() == FP_OK);
    if (!fp_ok) Link_Send(MSG_ERROR, ERR_R307);

    User_SeedDefaults();
    Link_Send(MSG_HELLO, User_Count());
    LED_ADMIN = 0;

    while (1) {
        if (rfid_ok && RFID_ReadCard(uid)) handle_card(uid);
        if (fp_ok) handle_finger();
        switch (handle_buttons()) {
            case ACT_ENROL:
                LED_ADMIN = 1;
                (void)AddUser_Mode();             /* card -> guest, finger -> user */
                LED_ADMIN = 0;
                break;
            case ACT_DELETE:
                LED_ADMIN = 1;
                DeleteUser_Mode();
                LED_ADMIN = 0;
                break;
            case ACT_CLEAR:
                LED_ADMIN = 1;
                Link_Status(ST_CLEARING);
                User_ClearAll();
                Link_Status(ST_ALL_DELETED);
                while (BTN_ENROL == 0 || BTN_DELETE == 0) { }
                LED_ADMIN = 0;
                break;
            default:
                break;
        }

        if (!fp_ok && ++retry >= 500u) {  /* sensor missing: try again every ~10 s */
            retry = 0;
            fp_ok = (fp_init() == FP_OK);
        }
        Delay_ms(20);
    }
}
