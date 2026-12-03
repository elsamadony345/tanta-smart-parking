/* user_records.h - user list in the internal EEPROM (Role 8, Smart Parking, Board 1)
 * Ported from mikroC to XC8 + EasyPIC-XC8. Function names kept; changes after the review:
 *  - PIC1 only stores what it needs to RECOGNISE someone: card UID + finger ID.
 *    Names, inside/outside and free spots moved to PIC2 (decisions A and C).
 *  - LCD messages became link messages (Board 1 has no LCD; PIC2 shows them).
 *  - User_Delete also removes the finger from the R307, and checks the ID range.
 *  - AddUser_Mode refuses a finger that already belongs to another user, and a card that
 *    is already stored gets a NEW finger (that is how hard-coded users get their finger).
 *  - User_SeedDefaults() copies the hard-coded cards (users_seed.h) into the EEPROM.
 *
 * Rule: user ID n always uses fingerprint slot n in the R307 (1..MAX_USERS).
 *
 * EEPROM map (internal, 256 bytes)
 *   0 .. MAX_USERS*6-1   records, 6 bytes each: flag | uid[4] | finger id
 *   other addresses      free                                                       */
#ifndef USER_RECORDS_H
#define USER_RECORDS_H

#define MAX_USERS     20      /* IDs 1..20 (R307 slots 1..20, EEPROM 0..119) */
#define REC_SIZE      6
#define FLAG_USED     0xA5
#define FLAG_EMPTY    0xFF
#define OFF_FLAG      0
#define OFF_CARD      1
#define OFF_FINGER    5

static unsigned char RecAddr(unsigned char idx) {
    return (unsigned char)(idx * REC_SIZE);
}

static unsigned char Rec_IsUsed(unsigned char idx) {
    return EEPROM_Read((unsigned char)(RecAddr(idx) + OFF_FLAG)) == FLAG_USED;
}

static unsigned char User_FindByCard(unsigned char *uid) {
    unsigned char i, j, match;
    for (i = 0; i < MAX_USERS; i++) {
        if (!Rec_IsUsed(i)) continue;
        match = 1;
        for (j = 0; j < 4u; j++) {
            if (EEPROM_Read((unsigned char)(RecAddr(i) + OFF_CARD + j)) != uid[j]) { match = 0; break; }
        }
        if (match) return (unsigned char)(i + 1u);
    }
    return 0;
}

static unsigned char User_FindByFinger(unsigned char fid) {
    unsigned char i;
    for (i = 0; i < MAX_USERS; i++) {
        if (Rec_IsUsed(i) && EEPROM_Read((unsigned char)(RecAddr(i) + OFF_FINGER)) == fid)
            return (unsigned char)(i + 1u);
    }
    return 0;
}

static unsigned char User_Count(void) {
    unsigned char i, n = 0;
    for (i = 0; i < MAX_USERS; i++) if (Rec_IsUsed(i)) n++;
    return n;
}

static unsigned char User_NextFree(void) {
    unsigned char i;
    for (i = 0; i < MAX_USERS; i++) if (!Rec_IsUsed(i)) return (unsigned char)(i + 1u);
    return 0;
}

/* Stores a new user; returns the new ID, or 0 when the list is full. No duplicate check. */
static unsigned char User_Add(unsigned char *uid, unsigned char fid) {
    unsigned char id, j, a;
    id = User_NextFree();
    if (id == 0u) return 0;
    a = RecAddr((unsigned char)(id - 1u));
    for (j = 0; j < 4u; j++) EEPROM_Write((unsigned char)(a + OFF_CARD + j), uid[j]);
    EEPROM_Write((unsigned char)(a + OFF_FINGER), fid);
    EEPROM_Write((unsigned char)(a + OFF_FLAG), FLAG_USED);   /* flag last: power-cut safe */
    return id;
}

static void User_Delete(unsigned char userId) {
    unsigned char fid;
    if (userId == 0u || userId > MAX_USERS) return;            /* review fix: range check */
    fid = EEPROM_Read((unsigned char)(RecAddr((unsigned char)(userId - 1u)) + OFF_FINGER));
    EEPROM_Write((unsigned char)(RecAddr((unsigned char)(userId - 1u)) + OFF_FLAG), FLAG_EMPTY);
    if (fid < FP_LIB_SIZE) (void)fp_delete(fid);               /* review fix: finger too */
}

static void User_ClearAll(void) {
    unsigned char i;
    for (i = 0; i < MAX_USERS; i++)
        EEPROM_Write((unsigned char)(RecAddr(i) + OFF_FLAG), FLAG_EMPTY);
    (void)fp_delete_all();
}

/* Copies the hard-coded cards of users_seed.h into the EEPROM (skips cards already there).
 * Their fingers are added later with ENROL + the same card (re-enrol path). */
static void User_SeedDefaults(void) {
    unsigned char i, j, uid[4], blank;
    for (i = 0; i < USER_SEED_COUNT; i++) {
        blank = 1;
        for (j = 0; j < 4u; j++) { uid[j] = USER_SEEDS[i][j]; if (uid[j]) blank = 0; }
        if (blank || User_FindByCard(uid)) continue;
        if (User_NextFree() == 0u) return;
        (void)User_Add(uid, User_NextFree());                   /* finger slot = its own ID */
    }
}

/* ======= glue to the other roles ======= */

/* Role 2: 1 + uid[0..3] when a NEW card is read, else 0 (returns quickly). */
/* Same name as before; a macro so it costs no stack level (8-level PIC16 stack). */
#define RFID_ReadCard(uid)  RFID_GetCard(uid)

#define ENROL_OK      1
#define ENROL_FAILED  0
#define ENROL_USED    2   /* this finger already belongs to another user */

/* Role 3: enrol a finger into R307 slot `slot`, with prompts on Board 2's LCD. */
static unsigned char FP_Enroll(unsigned char slot) {
    unsigned int found;
    Link_Status(ST_PLACE_FINGER);
    if (fp_capture(1) != FP_OK) return ENROL_FAILED;
    if (fp_search_lib(1, &found) == FP_OK && found != slot) {   /* review fix: no duplicates */
        (void)fp_wait_remove();
        return ENROL_USED;
    }
    Link_Status(ST_REMOVE_FINGER);
    if (fp_wait_remove() != FP_OK) return ENROL_FAILED;
    Link_Status(ST_AGAIN);
    if (fp_capture(2) != FP_OK) return ENROL_FAILED;
    if (fp_save(slot) != FP_OK) return ENROL_FAILED;
    (void)fp_wait_remove();
    return ENROL_OK;
}

/* Waits up to ~10 s for a card. 1 = got one. */
static unsigned char wait_card(unsigned char *uid) {
    unsigned int t;
    for (t = 0; t < 600u; t++) {            /* ~600 x (10 ms + read time) */
        if (RFID_ReadCard(uid)) return 1;
        Delay_ms(10);
    }
    return 0;
}

/* ===================== ADD-USER MODE ===================== */
/* Returns the user ID that was added (or got a new finger), 0 on failure. */
static unsigned char AddUser_Mode(void) {
    unsigned char uid[4];
    unsigned char slot, existing, r;

    Link_Status(ST_ENROL_SCAN);
    if (!wait_card(uid)) { Link_Status(ST_TIMEOUT); return 0; }

    existing = User_FindByCard(uid);
    if (existing) {
        slot = existing;                    /* known (e.g. hard-coded) card: new finger */
        Link_Status(ST_REENROL);
        Delay_ms(1000);
    } else {
        slot = User_NextFree();
        if (slot == 0u) { Link_Status(ST_LIST_FULL); return 0; }
    }

    r = FP_Enroll(slot);
    if (r == ENROL_USED)  { Link_Status(ST_FINGER_USED); return 0; }
    if (r != ENROL_OK)    { Link_Status(ST_FAILED); return 0; }

    if (!existing && User_Add(uid, slot) != slot) { Link_Status(ST_FAILED); return 0; }
    Link_Send(MSG_SAVED, slot);
    return slot;
}

/* ===================== DELETE-USER MODE ===================== */
static void DeleteUser_Mode(void) {
    unsigned char uid[4];
    unsigned char id;

    Link_Status(ST_DELETE_SCAN);
    if (!wait_card(uid)) { Link_Status(ST_TIMEOUT); return; }
    id = User_FindByCard(uid);
    if (id) {
        User_Delete(id);
        Link_Send(MSG_DELETED, id);
    } else {
        Link_Status(ST_UNKNOWN_CARD);
    }
}

#endif
