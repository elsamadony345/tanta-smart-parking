/* users_seed.h - hard-coded users (decision D: "both").
 *
 * How to fill it:
 *  1. Leave this table empty, flash Board 1 + Board 2, press ENROL and tap each card:
 *     the new user is saved straight away (card + finger) - no table needed at all.
 *  OR, to make the team's cards survive "clear all":
 *  2. Tap each card once while it is NOT registered: Board 2's LCD shows
 *     "Unknown card" and its UID as 4 hex bytes (e.g. A3 1F 5C 9D). Write them below, rebuild.
 *     On start-up User_SeedDefaults() stores the cards; then press ENROL and tap the
 *     same card once to give that user a finger.
 *
 * The order sets the user ID: first line = ID 1, second = ID 2, ...
 * Match Board 2's name table (board2/users_table.h) to the same order.
 * {0,0,0,0} lines are ignored.                                                        */
#ifndef USERS_SEED_H
#define USERS_SEED_H

static const unsigned char USER_SEEDS[][4] = {
    {0x00, 0x00, 0x00, 0x00},   /* ID 1  - e.g. Mohamed: {0xA3, 0x1F, 0x5C, 0x9D} */
    {0x00, 0x00, 0x00, 0x00},   /* ID 2 */
    {0x00, 0x00, 0x00, 0x00},   /* ID 3 */
};
#define USER_SEED_COUNT (sizeof(USER_SEEDS) / sizeof(USER_SEEDS[0]))

#endif
