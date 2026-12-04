/* Calibrate these gate positions on the physical servos. */
#ifndef SERVO_H
#define SERVO_H
#include "easypic/servo.h"

#define CLOSED_US 1443u
#define OPEN_US   2000u

#define entry_open()  Servo_Set_us(0, OPEN_US)
#define entry_close() Servo_Set_us(0, CLOSED_US)
#define exit_open()   Servo_Set_us(1, OPEN_US)
#define exit_close()  Servo_Set_us(1, CLOSED_US)

/* A Board 2 Servo_Init starts both gates closed. Call before enabling GIE. */
static void parking_servo_init(void) {
    Servo_Init();
    entry_close();
    exit_close();
}
#undef Servo_Init
#define Servo_Init() parking_servo_init()

#define servo_isr()     SERVO_ISR()
#define servoFrameStart SERVO_FRAME_START
#endif
