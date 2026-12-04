/* user_records.h - who may enter (Role 8, Smart Parking, Board 1)
 *
 * Two kinds of users (decision 4 Dec 2026):
 *   fingerprint users  IDs 1..8   (N_FINGER_USERS) - the R307 stores the finger in slot = ID;
 *                                 PIC1 keeps one "used" flag per ID. Names live on Board 2.
 *   guest cards        IDs 9..12  (N_GUESTS)       - PIC1 stores the card UID. No names:
 *                                 Board 2 shows "Guest 1".."Guest 4".
 * A user has EITHER a finger OR a card, never both.
 *
 * Admin (one-shot, yellow LED on while it runs):
 *   ENROL  -> tap a card   = new guest      |  or place a finger = new fingerprint user
 *   DELETE -> tap the card = delete guest   |  or place the finger = delete that user
 *   ENROL + DELETE held 3 s = delete everyone (all flags, all guest cards, all R307 fingers)
 *
 * EEPROM map (internal, 256 bytes)
 *   0x00..0x07  finger user 1..8: FLAG_USED or FLAG_EMPTY
 *   0x10..0x23  guest 1..4: 5 bytes each = flag | uid[4]
 *   other       free                                                                  */
#ifndef USER_RECORDS_H
#define USER_RECORDS_H

#define FLAG_USED      0xA5
#define FLAG_EMPTY     0xFF
#define FINGER_BASE    0x00
#define GUEST_BASE     0x10
#define GUEST_REC      5
#define ADMIN_WAIT     100      /* admin modes wait ~10-15 s for a card or finger */

static unsigned char rfid_ok, fp_ok;    /* set in main(): which readers answered */

/* ---------------- fingerprint users (IDs 1..8) ---------------- */
static unsigned char Finger_IsUsed(unsigned int id) {
    if (id < 1u || id > N_FINGER_USERS) return 0;
    return EEPROM_Read((unsigned char)(FINGER_BASE + id - 1u)) == FLAG_USED;
}

static unsigned char Finger_NextFree(void) {
    unsigned char id;
    for (id = 1; id <= N_FINGER_USERS; id++) if (!Finger_IsUsed(id)) return id;
    return 0;
}

static void Finger_Set(unsigned char id, unsigned char flag) {
    if (id >= 1u && id <= N_FINGER_USERS) EEPROM_Write((unsigned char)(FINGER_BASE + id - 1u), flag);
}

/* ---------------- guest cards (IDs 9..12) ---------------- */
static unsigned char GuestAddr(unsigned char g) {          /* g = 0..N_GUESTS-1 */
    return (unsigned char)(GUEST_BASE + g * GUEST_REC);
}

static unsigned char Guest_FindByCard(unsigned char *uid) {   /* -> ID 9..12 or 0 */
    unsigned char g, j, a, match;
    for (g = 0; g < N_GUESTS; g++) {
        a = GuestAddr(g);
        if (EEPROM_Read(a) != FLAG_USED) continue;
        match = 1;
        for (j = 0; j < 4u; j++) if (EEPROM_Read((unsigned char)(a + 1u + j)) != uid[j]) { match = 0; break; }
        if (match) return (unsigned char)(GUEST_ID_BASE + g);
    }
    return 0;
}

static unsigned char Guest_Add(unsigned char *uid) {          /* -> new ID, 0 = full */
    unsigned char g, j, a;
    for (g = 0; g < N_GUESTS; g++) {
        a = GuestAddr(g);
        if (EEPROM_Read(a) == FLAG_USED) continue;
        for (j = 0; j < 4u; j++) EEPROM_Write((unsigned char)(a + 1u + j), uid[j]);
        EEPROM_Write(a, FLAG_USED);                            /* flag last: power-cut safe */
        return (unsigned char)(GUEST_ID_BASE + g);
    }
    return 0;
}

static void Guest_Delete(unsigned char id) {
    if (id < GUEST_ID_BASE || id > MAX_ID) return;
    EEPROM_Write(GuestAddr((unsigned char)(id - GUEST_ID_BASE)), FLAG_EMPTY);
}

/* ---------------- names kept from the team's code ---------------- */
#define User_FindByCard(uid)   Guest_FindByCard(uid)
#define User_FindByFinger(fid) (Finger_IsUsed(fid) ? (unsigned char)(fid) : 0u)

static unsigned char User_Count(void) {
    unsigned char i, n = 0;
    for (i = 1; i <= N_FINGER_USERS; i++) if (Finger_IsUsed(i)) n++;
    for (i = 0; i < N_GUESTS; i++) if (EEPROM_Read(GuestAddr(i)) == FLAG_USED) n++;
    return n;
}

static void User_ClearAll(void) {
    unsigned char i;
    for (i = 1; i <= N_FINGER_USERS; i++) Finger_Set(i, FLAG_EMPTY);
    for (i = 0; i < N_GUESTS; i++) EEPROM_Write(GuestAddr(i), FLAG_EMPTY);
    if (fp_ok) (void)fp_delete_all();
}

/* Copies the hard-coded guest cards (users_seed.h) into free guest slots at start-up. */
static void User_SeedDefaults(void) {
    unsigned char i, j, uid[4], blank;
    for (i = 0; i < GUEST_SEED_COUNT; i++) {
        blank = 1;
        for (j = 0; j < 4u; j++) { uid[j] = GUEST_SEEDS[i][j]; if (uid[j]) blank = 0; }
        if (blank || Guest_FindByCard(uid)) continue;
        if (Guest_Add(uid) == 0u) return;
    }
}

/* Same name as before; a macro so it costs no stack level (8-level PIC16 stack). */
#define RFID_ReadCard(uid)  RFID_GetCard(uid)

#define ENROL_OK      1
#define ENROL_FAILED  0
#define ENROL_USED    2   /* this finger already belongs to another user */

/* Enrols the finger that is on the sensor NOW (GenImg already OK) into R307 slot `slot`.
 * Prompts go to Board 2's LCD. */
static unsigned char FP_Enroll(unsigned char slot) {
    unsigned int found;
    if (fp_img2tz(1) != FP_OK) { (void)fp_wait_remove(); return ENROL_FAILED; }
    if (fp_search_lib(1, &found) == FP_OK && found != slot && Finger_IsUsed(found)) {
        (void)fp_wait_remove();                                 /* no duplicate fingers */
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

/* ===================== ADD (one-shot): a card -> guest, a finger -> user ===================== */
/* Returns the ID that was added, 0 if nothing was added. */
static unsigned char AddUser_Mode(void) {
    unsigned char uid[4], id, t, r;

    Link_Status(ST_ENROL_ANY);
    for (t = 0; t < ADMIN_WAIT; t++) {
        if (rfid_ok && RFID_ReadCard(uid)) {                    /* ---- a card: guest */
            if (Guest_FindByCard(uid)) { Link_Status(ST_CARD_KNOWN); return 0; }
            id = Guest_Add(uid);
            if (id == 0u) { Link_Status(ST_GUESTS_FULL); return 0; }
            Link_Send(MSG_SAVED, id);
            return id;
        }
        if (fp_ok) {
            r = fp_gen_img();
            if (r == FP_OK) {                                   /* ---- a finger: user */
                id = Finger_NextFree();
                if (id == 0u) { Link_Status(ST_LIST_FULL); (void)fp_wait_remove(); return 0; }
                r = FP_Enroll(id);
                if (r == ENROL_USED) { Link_Status(ST_FINGER_USED); return 0; }
                if (r != ENROL_OK)   { Link_Status(ST_FAILED); return 0; }
                Finger_Set(id, FLAG_USED);
                Link_Send(MSG_SAVED, id);
                return id;
            }
        }
        Delay_ms(100);
    }
    Link_Status(ST_TIMEOUT);
    return 0;
}

/* ===================== DELETE (one-shot): tap the card or place the finger ===================== */
static void DeleteUser_Mode(void) {
    unsigned char uid[4], id, t, r;
    unsigned int found;

    Link_Status(ST_DELETE_ANY);
    for (t = 0; t < ADMIN_WAIT; t++) {
        if (rfid_ok && RFID_ReadCard(uid)) {
            id = Guest_FindByCard(uid);
            if (id) { Guest_Delete(id); Link_Send(MSG_DELETED, id); }
            else    Link_Status(ST_UNKNOWN_CARD);
            return;
        }
        if (fp_ok && fp_gen_img() == FP_OK) {
            r = fp_img2tz(1);
            if (r == FP_OK) r = fp_search_lib(1, &found);
            if (r == FP_OK && Finger_IsUsed(found)) {
                (void)fp_delete(found);
                Finger_Set((unsigned char)found, FLAG_EMPTY);
                Link_Send(MSG_DELETED, (unsigned char)found);
            } else {
                Link_Status(ST_UNKNOWN_FINGER);
            }
            (void)fp_wait_remove();
            return;
        }
        Delay_ms(100);
    }
    Link_Status(ST_TIMEOUT);
}

#endif
