/* link_tx.h - Board 1 side of the link to Board 2 (software UART TX on RD7).
 * Uses EasyPIC's Soft_UART (SOFT_UART_TX is defined in main.c before EasyPIC.h).    */
#ifndef LINK_TX_H
#define LINK_TX_H

#include "../common/link_protocol.h"

static void Link_Init(void) {
    Soft_UART_Init(LINK_BAUD);
}

static void Link_Send(unsigned char type, unsigned char arg) {
    Soft_UART_Write((char)LINK_START);
    Soft_UART_Write((char)type);
    Soft_UART_Write((char)arg);
    Soft_UART_Write((char)LINK_CHECK(type, arg));
}

static void Link_SendAuth(unsigned char userId)   { Link_Send(MSG_AUTH, userId); }
static void Link_SendDenied(unsigned char reason) { Link_Send(MSG_DENIED, reason); }
static void Link_Status(unsigned char code)       { Link_Send(MSG_STATUS, code); }

#endif
