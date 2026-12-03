/* link_rx.h - Board 2 side of the link from Board 1 (hardware UART RX on RC7, 9600).
 * Bytes are caught in the ISR (Link_RxIsr) so none are lost while the main loop is busy
 * with the LCD or the EEPROM; Link_Poll() parses complete 4-byte messages.             */
#ifndef LINK_RX_H
#define LINK_RX_H

#include "../common/link_protocol.h"

#define LINK_QSIZE 16                       /* power of 2 */

static volatile unsigned char lnkQ[LINK_QSIZE];
static volatile unsigned char lnkHead, lnkTail;
static unsigned char lnkState, lnkType, lnkArg;

/* ISR body: use when RCIF is set. A macro so the interrupt uses no extra stack level. */
static unsigned char lnkByte, lnkNext;                /* ISR only */
#define Link_RxIsr() do {                                                            \
    if (RCSTAbits.OERR) { RCSTAbits.CREN = 0; RCSTAbits.CREN = 1; }  /* overrun */   \
    lnkByte = RCREG;                                                                 \
    lnkNext = (unsigned char)((lnkHead + 1u) & (LINK_QSIZE - 1u));                   \
    if (lnkNext != lnkTail) { lnkQ[lnkHead] = lnkByte; lnkHead = lnkNext; }  /* drop if full */ \
} while (0)

/* Call after UART1 is running (DF_Init). Enables the RX interrupt. */
static void Link_Init(void) {
    lnkHead = lnkTail = 0;
    lnkState = 0;
    PIE1bits.RCIE = 1;
    EP_INTCON.F6 = 1;                       /* PEIE */
}

/* Returns 1 and fills *type / *arg when a complete, valid message has arrived. */
static unsigned char Link_Poll(unsigned char *type, unsigned char *arg) {
    unsigned char b;
    while (lnkTail != lnkHead) {
        b = lnkQ[lnkTail];
        lnkTail = (unsigned char)((lnkTail + 1u) & (LINK_QSIZE - 1u));
        switch (lnkState) {
            case 0: if (b == LINK_START) lnkState = 1; break;
            case 1: lnkType = b; lnkState = 2; break;
            case 2: lnkArg = b;  lnkState = 3; break;
            default:
                lnkState = (b == LINK_START) ? 1u : 0u;  /* bad check: maybe a new start */
                if (b == LINK_CHECK(lnkType, lnkArg)) {
                    lnkState = 0;
                    *type = lnkType; *arg = lnkArg;
                    return 1;
                }
        }
    }
    return 0;
}

#endif
