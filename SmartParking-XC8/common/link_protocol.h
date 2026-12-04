/* link_protocol.h - Board 1 -> Board 2 link (one way), shared by both programs.
 *
 * Wire: PIC1 RD7 (software UART TX)  ->  PIC2 RC7 (hardware UART RX), common GND.
 * 9600 baud 8N1 (PIC2's UART also drives the DFPlayer at 9600, so the speed is fixed).
 *
 * Every message is 4 bytes:   0xAA | type | arg | check      check = type ^ arg ^ 0x55
 * A byte lost to noise only costs that one message; the receiver resynchronises on 0xAA.
 *
 * PIC1 only says WHO was recognised. PIC2 decides entry or exit from which lane's
 * HC-SR04 sees a car (team decision A), and keeps names, voices, inside/outside and log. */
#ifndef LINK_PROTOCOL_H
#define LINK_PROTOCOL_H

#define LINK_BAUD        9600
#define LINK_START       0xAA
#define LINK_CHECK(t, a) ((unsigned char)((t) ^ (a) ^ 0x55u))

/* ---- message types ---- */
#define MSG_AUTH         'A'   /* arg = user ID 1..MAX_USERS, card or finger recognised   */
#define MSG_DENIED       'D'   /* arg = DENY_*                                            */
#define MSG_STATUS       'S'   /* arg = ST_* : admin / enrol prompts for PIC2's LCD        */
#define MSG_SAVED        'N'   /* arg = user ID just added (or finger re-enrolled)         */
#define MSG_DELETED      'X'   /* arg = user ID just deleted                               */
#define MSG_ERROR        'E'   /* arg = ERR_*                                              */
#define MSG_HELLO        'H'   /* arg = number of stored users, sent once at start-up      */
#define MSG_UID_BASE     '0'   /* '0'..'3': byte 0..3 of an unknown card's UID (after DENY_CARD),
                                  so PIC2 can show it - copy it into board1/users_seed.h  */

/* ---- MSG_DENIED reasons ---- */
#define DENY_CARD        1     /* unknown card */
#define DENY_FINGER      2     /* unknown finger */

/* ---- MSG_STATUS codes ---- */
#define ST_ENROL_SCAN    1     /* "ADD USER  Scan card..."          */
#define ST_PLACE_FINGER  2     /* "Place finger"                    */
#define ST_REMOVE_FINGER 3     /* "Remove finger"                   */
#define ST_AGAIN         4     /* "Same finger again"               */
#define ST_FAILED        5     /* "Finger failed"                   */
#define ST_TIMEOUT       6     /* "Timeout"                         */
#define ST_LIST_FULL     7     /* "List full"                       */
#define ST_DELETE_SCAN   8     /* "DELETE USER  Scan card..."       */
#define ST_UNKNOWN_CARD  9     /* "Unknown card"                    */
#define ST_FINGER_USED   10    /* "Finger already used"             */
#define ST_CLEARING      11    /* "Clearing all users..."           */
#define ST_ALL_DELETED   12    /* "All users deleted"               */
#define ST_REENROL       13    /* (old flow, no longer sent)        */
#define ST_ENROL_ANY     14    /* "ADD USER/GUEST  Card or finger"  */
#define ST_DELETE_ANY    15    /* "DELETE  Card or finger"          */
#define ST_UNKNOWN_FINGER 16   /* "DELETE USER  Unknown finger"     */
#define ST_CARD_KNOWN    17    /* "ADD GUEST  Card already in"      */
#define ST_GUESTS_FULL   18    /* "ADD GUEST  Guests full"          */

/* ---- user IDs (same on both boards) ----
 * 1..8   fingerprint users (R307 slot = ID), names + own voice clip on Board 2
 * 9..12  guest cards (no names: Board 2 shows "Guest 1".."Guest 4", generic welcome) */
#define N_FINGER_USERS   8
#define N_GUESTS         4
#define GUEST_ID_BASE    (N_FINGER_USERS + 1)
#define MAX_ID           (N_FINGER_USERS + N_GUESTS)

/* ---- MSG_ERROR codes ---- */
#define ERR_R307         1     /* fingerprint sensor not answering  */
#define ERR_RC522        2     /* card reader not answering         */

#endif
