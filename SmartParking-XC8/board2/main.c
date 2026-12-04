/* =====================================================================================
 *  Smart Parking - BOARD 2 (gates, spots, display, voice, log)
 *  PIC16F877A @ 20 MHz, XC8 + EasyPIC-XC8
 *
 *  Board 1 says WHO was recognised (user ID over the link). Board 2 decides entry or exit
 *  from which lane's HC-SR04 sees a car (team decision A), checks free spots, opens the
 *  arm, greets by name and voice, and logs the event with the time.
 *
 *  Modules (teammates' code ported, names unchanged; new ones marked *):
 *    ir_spots.h     IR module   Spots_Update, countFree
 *    servo.h        Role 6      entry_open/close, exit_open/close (Timer1 ISR)
 *    lcd_display.h  Role 5      LCD_Init_Display, LCD_ShowNormalStatus, LCD_ShowWelcome ...
 *    dfplayer.h     Role 9      DF_Init, DF_PlayMp3Folder, DF_Task
 *    ultrasonic.h*  HC-SR04     Sonar_Update, carAtEntry, carAtExit (Timer0)
 *    soft_clock.h*  clock       Clock_Get (ticks with the servo frames)
 *    logbook.h*     AT24C256    Log_Write, Log_Read
 *    link_rx.h*     link        Link_Poll (UART RX interrupt)
 *    users_table.h* names       User_Name, User_IsInside, User_SetInside
 *
 *  PIN MAP - BOARD 2
 *    RD0..RD7 ........ spot IR sensors 1..8 (FC-51, LOW = car)
 *    RC2 / RC1 ....... entry / exit servo signal
 *    RC6 TX .......... DFPlayer RX (through 1 kOhm)       } same UART, 9600 baud
 *    RC7 RX .......... link from Board 1 (PIC1 RD7)       }
 *    RC3 SCL, RC4 SDA  AT24C256 (4.7 kOhm pull-ups, A0..A2 = GND)
 *    RE0 RS, RE1 EN, RA0..RA3 D4..D7 ... LCD 16x2 (R/W to GND, contrast pot on V0)
 *    RB0 TRIG / RB1 ECHO ... HC-SR04 entry     RB2 TRIG / RB3 ECHO ... HC-SR04 exit
 *    RB4 ............. LOG button (to GND): show the log, each press = older event
 *    RB6 RB7 MCLR .... ICSP (keep free)
 *  Free: RB5, RC0, RC5, RE2, RA5
 * ===================================================================================== */
#define _XTAL_FREQ 20000000UL

#define LCD_RS RE0_bit
#define LCD_EN RE1_bit
#define LCD_D4 RA0_bit
#define LCD_D5 RA1_bit
#define LCD_D6 RA2_bit
#define LCD_D7 RA3_bit
#define LCD_RS_Direction TRISE0_bit
#define LCD_EN_Direction TRISE1_bit
#define LCD_D4_Direction TRISA0_bit
#define LCD_D5_Direction TRISA1_bit
#define LCD_D6_Direction TRISA2_bit
#define LCD_D7_Direction TRISA3_bit

#define LINK_MODE               LINK_UART_RX    /* RC7, shared with DFPlayer TX on RC6 */
#define AT24C_KBIT              256
#define AT24C_ADDRESS           0x50u

#define SERVO_COUNT             2
#define SERVO_ALIGNED                           /* both gates pulse at the frame start */
#define SERVO_PIN1              RC2_bit
#define SERVO_PIN1_Direction    TRISC2_bit
#define SERVO_PIN2              RC1_bit
#define SERVO_PIN2_Direction    TRISC1_bit

#define SONAR_COUNT             2
#define SONAR_TRIG1             RB0_bit
#define SONAR_TRIG1_Direction   TRISB0_bit
#define SONAR_ECHO1             RB1_bit
#define SONAR_ECHO1_Direction   TRISB1_bit
#define SONAR_TRIG2             RB2_bit
#define SONAR_TRIG2_Direction   TRISB2_bit
#define SONAR_ECHO2             RB3_bit
#define SONAR_ECHO2_Direction   TRISB3_bit
#define SONAR_MARGIN_MM         15u
#define SONAR_ECHO_TIMEOUT_US   6500UL          /* eight Timer0 wraps at 20 MHz */
#define SONAR_TRUNCATE_MM                       /* original floor(ticks * 35 / 64) */

#define EASYPIC_CORE_ONLY
#include "EasyPIC.h"
#include "easypic/conversions.h"
#include "easypic/lcd.h"
#include "easypic/uart.h"
#include "easypic/i2c.h"
#include "easypic/eeprom.h"
#include "soft_clock.h"
#include "servo.h"
#include "ir_spots.h"
#include "ultrasonic.h"
#include "dfplayer.h"
#include "link_rx.h"
#include "users_table.h"
#include "logbook.h"
#include "lcd_display.h"

#define BTN_LOG          RB4_bit
#define DF_VOLUME        20

#define HOLD_MSG         FRAMES(3000)   /* message screens stay 3 s */
#define CLOSE_AFTER      FRAMES(1500)   /* arm closes 1.5 s after the beam sees no car */
#define TRANSIT_TIMEOUT  FRAMES(60000)  /* an entered car must park within 60 s */

/* ---------- gate state machine (one per lane) ---------- */
#define G_IDLE       0   /* no car under the beam, arm closed */
#define G_WAIT_AUTH  1   /* car under the beam, waiting for card / finger */
#define G_OPEN       2   /* arm open, waiting for the car to pass */

#define LANE_ENTRY 0
#define LANE_EXIT  1

static unsigned char gState[2];
static unsigned int  gSince[2];         /* frame when the state started */
static unsigned int  gLastCar[2];       /* last frame the beam saw the car (G_OPEN) */

static unsigned char carsInTransit;     /* authorised entries that have not parked yet */
static unsigned int  transitSince;
static unsigned char lastFree;
static unsigned int  msgUntil;          /* show a message until this frame */
static unsigned char msgActive;
static unsigned char uidBuf[4], uidCount;

static unsigned int now(void) { return Clock_Frames(); }

static unsigned char carAt(unsigned char lane) {
    return lane == LANE_ENTRY ? carAtEntry() : carAtExit();
}

static unsigned char freeAvailable(void) {
    unsigned char f = countFree();
    return f > carsInTransit ? (unsigned char)(f - carsInTransit) : 0u;
}

static void hold_message(void) {        /* call after drawing a message screen */
    msgActive = 1;
    msgUntil = now() + HOLD_MSG;
}

static void arm(unsigned char lane, unsigned char open) {
    if (lane == LANE_ENTRY) { if (open) entry_open(); else entry_close(); }
    else                    { if (open) exit_open();  else exit_close(); }
}

/* ---------- a user was recognised by Board 1 ---------- */
static void on_auth(unsigned char id) {
    unsigned char lane;

    /* decision A: the lane with a car waiting decides; both waiting -> first arrival */
    if (gState[LANE_ENTRY] == G_WAIT_AUTH && gState[LANE_EXIT] == G_WAIT_AUTH)
        lane = ((unsigned int)(now() - gSince[LANE_ENTRY]) >= (unsigned int)(now() - gSince[LANE_EXIT]))
               ? LANE_ENTRY : LANE_EXIT;
    else if (gState[LANE_ENTRY] == G_WAIT_AUTH) lane = LANE_ENTRY;
    else if (gState[LANE_EXIT]  == G_WAIT_AUTH) lane = LANE_EXIT;
    else {
        LCD_ShowMessage(User_Name(id), "Drive to a gate");
        hold_message();
        return;
    }

    if (lane == LANE_ENTRY) {
        if (freeAvailable() == 0u) {
            LCD_ShowParkingFull();
            DF_PlayMp3Folder(DF_TRACK_LOT_FULL);
            Log_Write(EV_FULL, id, 0);
            hold_message();
            return;                                     /* stays waiting until it leaves */
        }
        entry_open();
        LCD_ShowWelcome(id);
        DF_PlayMp3Folder(id >= GUEST_ID_BASE ? DF_TRACK_WELCOME : DF_TRACK_USER(id));   /* guests: generic */
        User_SetInside(id, 1);
        carsInTransit++;
        transitSince = now();
        Log_Write(EV_IN, id, freeAvailable());
    } else {
        exit_open();
        LCD_ShowCarExiting(id);
        DF_PlayMp3Folder(DF_TRACK_GOODBYE);
        User_SetInside(id, 0);
        Log_Write(EV_OUT, id, freeAvailable());
    }
    gState[lane] = G_OPEN;
    gSince[lane] = gLastCar[lane] = now();
    hold_message();
}

/* ---------- messages from Board 1 ---------- */
static void on_link(unsigned char type, unsigned char arg) {
    if (type >= MSG_UID_BASE && type < MSG_UID_BASE + 4u) {   /* UID of an unknown card */
        uidBuf[type - MSG_UID_BASE] = arg;
        if (++uidCount == 4u) { LCD_ShowUid(uidBuf); hold_message(); }
        return;
    }
    switch (type) {
        /* MSG_AUTH is handled in main() (on_auth called directly, one stack level less) */
        case MSG_DENIED:
            uidCount = 0;
            LCD_ShowDenied(arg);
            DF_PlayMp3Folder(DF_TRACK_DENIED);
            Log_Write(EV_DENIED, 0, freeAvailable());
            hold_message();
            break;
        case MSG_STATUS:
            LCD_ShowAdmin(arg);
            hold_message();
            break;
        case MSG_SAVED:
            LCD_ShowMessage("USER SAVED", User_Name(arg));
            Log_Write(EV_ADDED, arg, freeAvailable());
            hold_message();
            break;
        case MSG_DELETED:
            User_SetInside(arg, 0);
            LCD_ShowMessage("USER DELETED", User_Name(arg));
            Log_Write(EV_DELETED, arg, freeAvailable());
            hold_message();
            break;
        case MSG_ERROR:
            LCD_ShowError(arg);
            hold_message();
            break;
        case MSG_HELLO:
            LCD_ShowMessage("BOARD 1 READY", "Users stored:");
            Lcd_Cmd(_LCD_SECOND_ROW + 14u);
            lcd_2digits(arg);
            hold_message();
            break;
        default:
            break;
    }
}

/* ---------- gates: called every frame ---------- */
static void update_gate(unsigned char lane) {
    unsigned char car = carAt(lane);
    switch (gState[lane]) {
        case G_IDLE:
            if (car) {
                gState[lane] = G_WAIT_AUTH;
                gSince[lane] = now();
                LCD_ShowScanPrompt(lane == LANE_ENTRY);
                hold_message();
            }
            break;
        case G_WAIT_AUTH:
            if (!car) gState[lane] = G_IDLE;           /* drove away without scanning */
            break;
        default:                                        /* G_OPEN */
            if (car) gLastCar[lane] = now();
            else if ((unsigned int)(now() - gLastCar[lane]) >= CLOSE_AFTER) {
                arm(lane, 0);                           /* never closes while a car is there */
                gState[lane] = G_IDLE;
            }
            break;
    }
}

/* ---------- spots: an entered car that parks leaves "transit" ---------- */
static void update_spots(void) {
    unsigned char f = countFree();
    if (f < lastFree && carsInTransit) carsInTransit--;
    if (carsInTransit && (unsigned int)(now() - transitSince) >= TRANSIT_TIMEOUT) carsInTransit = 0;
    lastFree = f;
}

/* ---------- log viewer on RB4 ---------- */
static void log_viewer(void) {
    unsigned char rec[8];
    unsigned int n = 0, idle;
    if (!Log_Present()) { LCD_ShowMessage("LOG", "No AT24C256"); hold_message(); return; }
    if (Log_Count() == 0u) { LCD_ShowMessage("LOG", "Empty"); hold_message(); return; }
    while (1) {
        if (Log_Read(n, rec)) LCD_ShowLog(n, rec);
        while (BTN_LOG == 0) DF_Task();                /* wait for release */
        for (idle = 0; idle < 250u; idle++) {           /* 5 s without a press: leave */
            Delay_ms(20);
            DF_Task();
            if (BTN_LOG == 0) break;
        }
        if (idle >= 250u) break;
        if (++n >= Log_Count()) n = 0;                  /* wrap to the newest */
    }
    msgActive = 0;
}

/* ---------- interrupts: servo frames (Timer1) + link bytes (UART RX) ---------- */
void __interrupt() isr(void) {
    if (EP_PIR1.F0 && EP_PIE1.F0) {
        servo_isr();                                     /* macros: no stack used */
        if (servoFrameStart) Clock_Tick();
    }
    Link_RxIsr();                         /* checks the UART interrupt flag and enable */
}

void main(void) {
    unsigned char type, arg, lastSec = 0xFF, d, h, m, s;
    unsigned int lastFrame;
    unsigned char sonarDiv = 0;

    EasyPIC_AllDigital();                 /* PORTA / PORTE digital (LCD) */
    OPTION_REG_F7 = 0;                    /* PORTB weak pull-up for the LOG button */
    TRISB4_bit = 1;
    Clock_Init();
    Spots_Init();
    Sonar_Init();
    LCD_Init_Display();
    LCD_ShowMessage("SMART PARKING", "Starting...");

    DF_Init(DF_VOLUME);                   /* UART1 9600: DFPlayer TX + link RX */
    Log_Init();
    Servo_Init();                         /* both arms closed */
    Link_Init();
    EP_INTCON.F7 = 1;                     /* GIE: servos + clock + link running */

    Sonar_Calibrate();                    /* lanes must be EMPTY at power-up */
    Log_Write(EV_BOOT, 0, countFree());

    gState[0] = gState[1] = G_IDLE;
    lastFree = countFree();
    msgActive = 0;
    LCD_ShowNormalStatus(freeAvailable());
    lastFrame = now();

    while (1) {
        DF_Task();                                       /* never blocks */
        while (Link_Poll(&type, &arg)) {                 /* kept flat: 8-level stack */
            if (type == MSG_AUTH) on_auth(arg); else on_link(type, arg);
        }

        if (now() == lastFrame) continue;                /* the rest runs once per 20 ms */
        lastFrame = now();

        Spots_Update();
        if (++sonarDiv >= 3u) { sonarDiv = 0; Sonar_Update(); }   /* 60 ms, alternating */
        update_spots();
        update_gate(LANE_ENTRY);
        update_gate(LANE_EXIT);

        if (BTN_LOG == 0) log_viewer();

        if (msgActive && (int)(now() - msgUntil) >= 0) { msgActive = 0; lastSec = 0xFF; }
        if (!msgActive) {                                /* idle screen, once per second */
            Clock_Get(&d, &h, &m, &s);
            if (s != lastSec) {
                lastSec = s;
                LCD_ShowNormalStatus(freeAvailable());
            }
        }
    }
}
