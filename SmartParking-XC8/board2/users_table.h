/* users_table.h - names and inside/outside state (Board 2; decision C)
 * Board 1 only sends the user ID. Put the names in the SAME ORDER as board1/users_seed.h
 * (or in the order users are added with ENROL): line n = user ID n. Max 10 characters.
 * Voice clips: user n plays track 10 + n (0011.mp3 = user 1 ... 0018.mp3 = user 8);
 * guests play the generic welcome 0001.mp3.
 *
 * Inside/outside is kept in PIC2's internal EEPROM (survives a power cut):
 *   EEPROM 0x00..0x02  log index (logbook.h)
 *   EEPROM 0x11..0x1C  inside flag of IDs 1..12 (address 0x10 + ID; 1 = inside)                       */
#ifndef USERS_TABLE_H
#define USERS_TABLE_H

#define MAX_USERS    MAX_ID         /* IDs 1..12 (link_protocol.h) */
#define INSIDE_BASE  0x10

/* Line n = user ID n. IDs 1..8 = fingerprint users: put their NAMES here, in the order
 * they will be enrolled (first finger enrolled = ID 1). Max 10 characters.
 * IDs 9..12 = guest cards: no names. */
static const char USER_NAMES[MAX_USERS + 1][11] = {
    "Guest",                                              /* 0: unused */
    "User 1", "User 2", "User 3", "User 4",               /* 1..4 fingerprint users */
    "User 5", "User 6", "User 7", "User 8",               /* 5..8 */
    "Guest 1", "Guest 2", "Guest 3", "Guest 4",           /* 9..12 guest cards */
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
