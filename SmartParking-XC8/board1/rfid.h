/* Board 1 MFRC522 on RB0 (CS), RB1 (RST) and RC3/4/5 (SPI).
 * Configure the reader before EasyPIC.h in main.c. */
#ifndef RFID_H
#define RFID_H
#include "easypic/rc522.h"

#define STATUS_OK       RC522_STATUS_OK
#define STATUS_TIMEOUT  RC522_STATUS_TIMEOUT
#define STATUS_ERROR    RC522_STATUS_ERROR
#define STATUS_LONG_UID RC522_STATUS_LONG_UID
#endif
