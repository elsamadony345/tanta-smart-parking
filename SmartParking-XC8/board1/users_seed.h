/* users_seed.h - optional hard-coded GUEST cards.
 *
 * You don't need this table: press ENROL and tap a card to add a guest.
 * Use it only if some guest cards must survive "clear all" / a fresh chip:
 *   1. Tap the card while it is NOT registered: Board 2 shows "ACCESS DENIED" and its
 *      UID as 4 hex bytes (e.g. UID A3 1F 5C 9D).
 *   2. Write them below and rebuild. At start-up they are stored in free guest slots.
 * Line order = guest order (first free slot = Guest 1 = ID 9). {0,0,0,0} lines are skipped.
 * Fingerprint users can't be hard-coded: a finger must be scanned (ENROL + finger).  */
#ifndef USERS_SEED_H
#define USERS_SEED_H

static const unsigned char GUEST_SEEDS[][4] = {
    {0x00, 0x00, 0x00, 0x00},   /* Guest 1, e.g. {0xA3, 0x1F, 0x5C, 0x9D} */
    {0x00, 0x00, 0x00, 0x00},   /* Guest 2 */
    {0x00, 0x00, 0x00, 0x00},   /* Guest 3 */
    {0x00, 0x00, 0x00, 0x00},   /* Guest 4 */
};
#define GUEST_SEED_COUNT (sizeof(GUEST_SEEDS) / sizeof(GUEST_SEEDS[0]))

#endif
