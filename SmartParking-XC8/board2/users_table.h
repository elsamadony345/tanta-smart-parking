/* users_table.h - names and inside/outside state (Board 2; decision C)
 * Board 1 only sends the user ID. Put the names in the SAME ORDER as board1/users_seed.h
 * (or in the order users are added with ENROL): line n = user ID n. Max 10 characters.
 * Voice clips: user n plays track 10 + n (0011.mp3 = user 1, ...).
 *
 * Inside/outside is kept in PIC2's internal EEPROM (survives a power cut):
 *   EEPROM 0x00..0x02  log index (logbook.h)
 *   EEPROM 0x10..0x24  inside flag of users 1..20 (1 = inside)                       */
#ifndef USERS_TABLE_H
#define USERS_TABLE_H

#define MAX_USERS    20
#define INSIDE_BASE  0x10

static const char USER_NAMES[MAX_USERS + 1][11] = {
    "Guest",          /* 0: unused */
    "User 01", "User 02", "User 03", "User 04", "User 05",
    "User 06", "User 07", "User 08", "User 09", "User 10",
    "User 11", "User 12", "User 13", "User 14", "User 15",
    "User 16", "User 17", "User 18", "User 19", "User 20",
};

static const char *User_Name(unsigned char userId) {
    return (userId >= 1u && userId <= MAX_USERS) ? USER_NAMES[userId] : USER_NAMES[0];
}

static unsigned char User_IsInside(unsigned char userId) {
    if (userId == 0u || userId > MAX_USERS) return 0;
    return EEPROM_Read((unsigned char)(INSIDE_BASE + userId)) == 1u;
}

static void User_SetInside(unsigned char userId, unsigned char inside) {
    if (userId == 0u || userId > MAX_USERS) return;
    if (EEPROM_Read((unsigned char)(INSIDE_BASE + userId)) != inside)    /* save writes */
        EEPROM_Write((unsigned char)(INSIDE_BASE + userId), inside);
}

#endif
