/* ir_spots.h - 8 parking-spot IR sensors (Role 4/IR module, Smart Parking, Board 2)
 * Ported from mikroC. countFree() kept; review fixes: PORTD is read once per scan and every
 * spot must be stable for 3 scans (60 ms) before it counts, so a flickering FC-51 near its
 * range limit can no longer make the free count jump.
 * RD0..RD7 = spots 1..8. FC-51: OUT = 0 when a car is there. If your sensors are the other
 * way round, change CAR_PRESENT to 1 - nothing else.                                   */
#ifndef IR_SPOTS_H
#define IR_SPOTS_H

#define N             8
#define CAR_PRESENT   0
#define SPOTS         PORTD
#define SPOT_STABLE   3u

static unsigned char spot_state;          /* debounced: bit i = 1 means a car in spot i+1 */
static unsigned char spot_last, spot_same;

static void Spots_Init(void) {
    TRISD = 0xFF;
    spot_last = (CAR_PRESENT == 0) ? (unsigned char)~SPOTS : SPOTS;
    spot_state = spot_last;
    spot_same = 0;
}

/* Call every 20 ms. */
static void Spots_Update(void) {
    unsigned char raw = (CAR_PRESENT == 0) ? (unsigned char)~SPOTS : SPOTS;   /* one read */
    if (raw != spot_last) { spot_last = raw; spot_same = 0; return; }
    if (spot_same < SPOT_STABLE) spot_same++;
    if (spot_same >= SPOT_STABLE) spot_state = raw;
}

static unsigned char countFree(void) {
    unsigned char i, occupied = 0;
    for (i = 0; i < N; i++) if (spot_state & (unsigned char)(1u << i)) occupied++;
    return (unsigned char)(N - occupied);
}

#endif
