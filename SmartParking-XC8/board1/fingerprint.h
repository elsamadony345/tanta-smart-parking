/* fingerprint.h - R307 fingerprint sensor driver (Role 3, Smart Parking, Board 1)
 * Ported from mikroC to XC8 + EasyPIC-XC8. Function names unchanged.
 *
 * Wiring: PIC RC6/TX -> 2.2k/3.3k divider -> R307 RX (5 V -> 3.0 V); R307 TX -> SN74LS245
 * A1->B1 + 2.2k pull-up to 5 V -> PIC RC7/RX (RC7 is a Schmitt input, needs ~4 V for a '1'), 57600 baud. The hardware UART belongs to the R307 only:
 * nothing else on Board 1 may call UART1_* (the link to Board 2 is a software UART on RD7).
 *
 * Results returned by every fp_ function:                                              */
#ifndef FINGERPRINT_H
#define FINGERPRINT_H

#define FP_OK          0x00   /* done */
#define FP_NO_FINGER   0x02   /* no finger on the sensor */
#define FP_NOT_FOUND   0x09   /* finger is not stored (unknown person) */
#define FP_DIFFERENT   0x0A   /* enroll: the two touches were different fingers */
#define FP_BAD_ID      0x0B   /* ID is outside 0..FP_LIB_SIZE-1 */
#define FP_BAD_REPLY   0xFE   /* the sensor's reply was broken */
#define FP_TIMEOUT     0xFF   /* the sensor did not reply (not connected?) */
/* Any other value is an error code from the R307 manual. */

#define FP_LIB_SIZE    32     /* finger IDs used: 0..31 */

#define FP_T_BYTE   200       /* wait between bytes of one reply: 200 x 50 us = 10 ms */
#define FP_T_REPLY  20000u    /* wait for the first byte of a reply: about 1 s */
#define FP_TRIES    100       /* wait for a finger: 100 x 200 ms = about 20 s */

static unsigned char fp_cmd[8];     /* command to send: instruction code + parameters */
static unsigned char fp_reply[8];   /* data of the last reply: [0] = confirmation code */
static unsigned int  fp_score;      /* score of the last match */

/* ================= packets ================= */

/* Send one command packet:  EF 01 | FF FF FF FF | 01 | LEN | fp_cmd[0..n-1] | SUM */
static void fp_send(unsigned char n) {
    unsigned int len, sum;
    unsigned char i;
    len = (unsigned int)n + 2u;                     /* data bytes + 2 checksum bytes */
    sum = 0x01u + (len >> 8) + (len & 0xFFu);       /* checksum starts with PID + LEN */
    UART1_Write((char)0xEF);                        /* header */
    UART1_Write(0x01);
    for (i = 0; i < 4u; i++) UART1_Write((char)0xFF);   /* module address FF FF FF FF */
    UART1_Write(0x01);                              /* PID: 01 = command packet */
    UART1_Write((char)(len >> 8));
    UART1_Write((char)(len & 0xFFu));
    for (i = 0; i < n; i++) {
        UART1_Write((char)fp_cmd[i]);
        sum += fp_cmd[i];
    }
    UART1_Write((char)(sum >> 8));
    UART1_Write((char)(sum & 0xFFu));
}

/* Throw away old bytes still waiting in the UART (Data_Ready also clears an overrun). */
static void fp_flush(void) {
    while (UART1_Data_Ready()) (void)UART1_Read();
}

/* Wait for one byte, at most 'ticks' x 50 us. Returns 1 and the byte in *value, or 0. */
static unsigned char fp_read_byte(unsigned char *value, unsigned int ticks) {
    while (1) {
        /* same as UART1_Data_Ready() / UART1_Read(), written out: this is the deepest
           call in the enrol path and the PIC16 return stack is only 8 deep */
        if (RCSTAbits.OERR) { RCSTAbits.CREN = 0; RCSTAbits.CREN = 1; }
        if (PIR1bits.RCIF) {
            *value = RCREG;
            return 1;
        }
        if (ticks == 0u) return 0;
        ticks--;
        Delay_us(50);
    }
}

/* Read one reply packet:  EF 01 | FF FF FF FF | 07 | LEN | data | SUM
 * Returns the confirmation code (fp_reply[0]), or FP_TIMEOUT / FP_BAD_REPLY. */
static unsigned char fp_get_reply(unsigned int first_ticks) {
    unsigned char b, i, n;
    unsigned int len, sum, rsum;

    do {                                            /* 1) header EF 01 */
        if (!fp_read_byte(&b, first_ticks)) return FP_TIMEOUT;
    } while (b != 0xEFu);
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    if (b != 0x01u) return FP_BAD_REPLY;

    for (i = 0; i < 4u; i++)                        /* 2) address: ignored */
        if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;

    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;   /* 3) PID 07 = reply */
    if (b != 0x07u) return FP_BAD_REPLY;
    sum = b;

    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;   /* 4) length */
    len = (unsigned int)b << 8;
    sum += b;
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    len |= b;
    sum += b;
    if (len < 3u || len > 10u) return FP_BAD_REPLY;        /* fp_reply[] holds 8 bytes */

    n = (unsigned char)(len - 2u);                         /* 5) data */
    for (i = 0; i < n; i++) {
        if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
        fp_reply[i] = b;
        sum += b;
    }

    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;   /* 6) checksum */
    rsum = (unsigned int)b << 8;
    if (!fp_read_byte(&b, FP_T_BYTE)) return FP_TIMEOUT;
    rsum |= b;
    if (rsum != sum) return FP_BAD_REPLY;

    return fp_reply[0];
}

static unsigned char fp_command(unsigned char n) {
    fp_flush();
    fp_send(n);
    return fp_get_reply(FP_T_REPLY);
}

/* ================= single sensor commands ================= */

static unsigned char fp_verify_password(void) {     /* VfyPwd, default password 0 */
    fp_cmd[0] = 0x13; fp_cmd[1] = 0; fp_cmd[2] = 0; fp_cmd[3] = 0; fp_cmd[4] = 0;
    return fp_command(5);
}

static unsigned char fp_gen_img(void) {             /* GenImg: take a picture */
    fp_cmd[0] = 0x01;
    return fp_command(1);
}

static unsigned char fp_img2tz(unsigned char buffer) {   /* Img2Tz: features -> buffer 1/2 */
    fp_cmd[0] = 0x02;
    fp_cmd[1] = buffer;
    return fp_command(2);
}

static unsigned char fp_reg_model(void) {           /* RegModel: buffer 1 + 2 -> template */
    fp_cmd[0] = 0x05;
    return fp_command(1);
}

static unsigned char fp_store(unsigned char buffer, unsigned int id) {
    fp_cmd[0] = 0x06;
    fp_cmd[1] = buffer;
    fp_cmd[2] = (unsigned char)(id >> 8);
    fp_cmd[3] = (unsigned char)(id & 0xFFu);
    return fp_command(4);
}

static unsigned char fp_search_lib(unsigned char buffer, unsigned int *id) {
    unsigned char r;
    fp_cmd[0] = 0x04;
    fp_cmd[1] = buffer;
    fp_cmd[2] = 0;                                  /* start at ID 0 */
    fp_cmd[3] = 0;
    fp_cmd[4] = (unsigned char)(FP_LIB_SIZE >> 8);  /* how many IDs */
    fp_cmd[5] = (unsigned char)(FP_LIB_SIZE & 0xFF);
    r = fp_command(6);
    if (r == FP_OK) {
        *id      = ((unsigned int)fp_reply[1] << 8) | fp_reply[2];
        fp_score = ((unsigned int)fp_reply[3] << 8) | fp_reply[4];
    }
    return r;
}

/* ================= functions for the team ================= */

/* Call once at start-up. Starts UART1 and checks the sensor answers. */
static unsigned char fp_init(void) {
    unsigned char r = FP_TIMEOUT, i;
    UART1_Init(57600);
    Delay_ms(500);                                  /* the R307 needs time after power-up */
    for (i = 0; i < 3u; i++) {
        r = fp_verify_password();
        if (r == FP_OK) return FP_OK;
        Delay_ms(200);
    }
    return r;
}

/* Main loop check: FP_NO_FINGER = nothing; FP_OK = *id is whose finger; FP_NOT_FOUND. */
static unsigned char fp_identify(unsigned int *id) {
    unsigned char r;
    r = fp_gen_img();
    if (r != FP_OK) return r;                       /* usually FP_NO_FINGER: return fast */
    r = fp_img2tz(1);
    if (r != FP_OK) return r;
    return fp_search_lib(1, id);
}

static unsigned char fp_capture(unsigned char buffer) {   /* wait for a finger -> buffer */
    unsigned char r, tries;
    for (tries = 0; tries < FP_TRIES; tries++) {
        r = fp_gen_img();
        if (r == FP_OK) return fp_img2tz(buffer);
        if (r != FP_NO_FINGER) return r;
        Delay_ms(200);
    }
    return FP_NO_FINGER;
}

static unsigned char fp_wait_remove(void) {         /* wait until the finger is lifted */
    unsigned char r, tries;
    for (tries = 0; tries < FP_TRIES; tries++) {
        r = fp_gen_img();
        if (r == FP_NO_FINGER) return FP_OK;
        if (r != FP_OK) return r;
        Delay_ms(200);
    }
    return FP_TIMEOUT;
}

static unsigned char fp_save(unsigned int id) {     /* buffer 1 + 2 -> stored at id */
    unsigned char r;
    if (id >= FP_LIB_SIZE) return FP_BAD_ID;
    r = fp_reg_model();
    if (r != FP_OK) return r;
    return fp_store(1, id);
}

static unsigned char fp_enroll(unsigned int id) {   /* same finger twice, stored at id */
    unsigned char r;
    if (id >= FP_LIB_SIZE) return FP_BAD_ID;
    r = fp_capture(1);
    if (r != FP_OK) return r;
    r = fp_wait_remove();
    if (r != FP_OK) return r;
    r = fp_capture(2);
    if (r != FP_OK) return r;
    return fp_save(id);
}

static unsigned char fp_delete(unsigned int id) {   /* DeletChar: remove 1 finger */
    fp_cmd[0] = 0x0C;
    fp_cmd[1] = (unsigned char)(id >> 8);
    fp_cmd[2] = (unsigned char)(id & 0xFFu);
    fp_cmd[3] = 0;
    fp_cmd[4] = 1;
    return fp_command(5);
}

static unsigned char fp_delete_all(void) {          /* Empty: remove every finger */
    fp_cmd[0] = 0x0D;
    return fp_command(1);
}

static unsigned char fp_count(unsigned int *count) {   /* TempleteNum */
    unsigned char r;
    fp_cmd[0] = 0x1D;
    r = fp_command(1);
    if (r == FP_OK) *count = ((unsigned int)fp_reply[1] << 8) | fp_reply[2];
    return r;
}

#endif
