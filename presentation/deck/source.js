// Excerpts from SmartParking-XC8. Line numbers are one-based.
window.ParkingSource = {
  "idle": {
    "file": "board2/main.c",
    "line": 91,
    "symbol": "freeAvailable",
    "code": "unsigned char f = countFree();\nreturn f > carsInTransit ? (unsigned char)(f - carsInTransit) : 0u;"
  },
  "arrive": {
    "file": "board2/main.c",
    "line": 200,
    "symbol": "update_gate",
    "code": "gState[lane] = G_WAIT_AUTH;\ngSince[lane] = now();\nLCD_ShowScanPrompt(lane == LANE_ENTRY);\nhold_message();"
  },
  "auth": {
    "file": "board1/main.c",
    "line": 55,
    "symbol": "handle_card",
    "code": "unsigned char id = User_FindByCard(uid), i;\nif (id) {\n    Link_SendAuth(id);\n    blink(1);"
  },
  "link": {
    "file": "board1/link_tx.h",
    "line": 13,
    "symbol": "Link_Send",
    "code": "Soft_UART_Write((char)LINK_START);\nSoft_UART_Write((char)type);\nSoft_UART_Write((char)arg);\nSoft_UART_Write((char)LINK_CHECK(type, arg));"
  },
  "welcome": {
    "file": "board2/main.c",
    "line": 129,
    "symbol": "on_auth",
    "code": "entry_open();\nLCD_ShowWelcome(id);\nDF_PlayTrack(DF_TRACK_USER(id));\nUser_SetInside(id, 1);\ncarsInTransit++;"
  },
  "pass": {
    "file": "board2/main.c",
    "line": 210,
    "symbol": "update_gate",
    "code": "if (car) gLastCar[lane] = now();\nelse if ((unsigned int)(now() - gLastCar[lane]) >= CLOSE_AFTER) {\n    arm(lane, 0);                           /* never closes while a car is there */\n    gState[lane] = G_IDLE;\n}"
  },
  "park": {
    "file": "board2/main.c",
    "line": 221,
    "symbol": "update_spots",
    "code": "unsigned char f = countFree();\nif (f < lastFree && carsInTransit) carsInTransit--;"
  },
  "exitScan": {
    "file": "board2/lcd_display.h",
    "line": 89,
    "symbol": "LCD_ShowScanPrompt",
    "code": "LCD_ShowMessage(entry ? \"ENTRY: scan card\" : \"EXIT: scan card\", \"or fingerprint\");"
  },
  "goodbye": {
    "file": "board2/main.c",
    "line": 137,
    "symbol": "on_auth",
    "code": "exit_open();\nLCD_ShowCarExiting(id);\nDF_PlayTrack(DF_TRACK_GOODBYE);\nUser_SetInside(id, 0);\nLog_Write(EV_OUT, id, freeAvailable());"
  },
  "denied": {
    "file": "board2/main.c",
    "line": 159,
    "symbol": "on_link",
    "code": "LCD_ShowDenied(arg);\nDF_PlayTrack(DF_TRACK_DENIED);\nLog_Write(EV_DENIED, 0, freeAvailable());\nhold_message();"
  },
  "full": {
    "file": "board2/main.c",
    "line": 122,
    "symbol": "on_auth",
    "code": "if (freeAvailable() == 0u) {\n    LCD_ShowParkingFull();\n    DF_PlayTrack(DF_TRACK_LOT_FULL);\n    Log_Write(EV_FULL, id, 0);\n    hold_message();\n    return;                                     /* stays waiting until it leaves */\n}"
  },
  "rc522": {
    "file": "board1/rfid.h",
    "line": 55,
    "symbol": "RC522_Read",
    "code": "SPI1_Write((unsigned char)(((addr << 1) & 0x7Eu) | 0x80u));   /* bit7 = 1: read */\nval = SPI1_Read(0);"
  },
  "r307": {
    "file": "board1/fingerprint.h",
    "line": 188,
    "symbol": "fp_identify",
    "code": "    r = fp_gen_img();\n    if (r != FP_OK) return r;                       /* usually FP_NO_FINGER: return fast */\n    r = fp_img2tz(1);\n    if (r != FP_OK) return r;\n    return fp_search_lib(1, id);\n}"
  },
  "lcd": {
    "file": "board2/lcd_display.h",
    "line": 42,
    "symbol": "LCD_ShowMessage",
    "code": "for (row = 0; row < 2u; row++) {\n    Lcd_Cmd(row == 0u ? _LCD_FIRST_ROW : _LCD_SECOND_ROW);\n    t = (row == 0u) ? line1 : line2;\n    for (col = 0; col < 16u; col++) Lcd_Chr_Cp(*t ? *t++ : ' ');"
  },
  "audio": {
    "file": "board2/dfplayer.h",
    "line": 64,
    "symbol": "DF_PlayTrack",
    "code": "DF_Frame(0x03, (unsigned char)(track >> 8), (unsigned char)(track & 0xFFu));"
  },
  "eeprom": {
    "file": "board2/logbook.h",
    "line": 57,
    "symbol": "Log_Write",
    "code": "Clock_Get(&rec[0], &rec[1], &rec[2], &rec[3]);\nrec[4] = event; rec[5] = userId; rec[6] = freeSpots; rec[7] = LOG_MARK;\naddr = log_next * LOG_REC_SIZE;         /* 8-byte aligned: never crosses a 64-byte page */\nif (!log_ready()) { I2C1_Stop(); log_ok = 0; return; }"
  },
  "sonar": {
    "file": "board2/ultrasonic.h",
    "line": 84,
    "symbol": "Sonar_Update",
    "code": "unsigned char near = (d != SONAR_NONE && d + SONAR_MARGIN_MM < sonar_floor[s]);\nsonar_next ^= 1u;\nif (near == sonar_car[s]) { sonar_cnt[s] = 0; return; }\nif (++sonar_cnt[s] >= (near ? SONAR_ON_COUNT : SONAR_OFF_COUNT)) {"
  },
  "slots": {
    "file": "board2/ir_spots.h",
    "line": 27,
    "symbol": "Spots_Update",
    "code": "unsigned char raw = (CAR_PRESENT == 0) ? (unsigned char)~SPOTS : SPOTS;   /* one read */\nif (raw != spot_last) { spot_last = raw; spot_same = 0; return; }\nif (spot_same < SPOT_STABLE) spot_same++;\nif (spot_same >= SPOT_STABLE) spot_state = raw;"
  },
  "servos": {
    "file": "board2/servo.h",
    "line": 39,
    "symbol": "entry_open",
    "code": "static void entry_open(void)  { EP_INTCON.F7 = 0; entryPulse = SERVO_TICKS(OPEN_US);   EP_INTCON.F7 = 1; }"
  },
  "shifter": {
    "file": "board1/fingerprint.h",
    "line": 175,
    "symbol": "fp_init",
    "code": "UART1_Init(57600);\nDelay_ms(500);                                  /* the R307 needs time after power-up */"
  },
  "regulator": {
    "file": "board1/rfid.h",
    "line": 163,
    "symbol": "RFID_Init",
    "code": "SPI1_Init_Advanced(_SPI_MASTER_OSC_DIV16, _SPI_DATA_SAMPLE_MIDDLE,\n                   _SPI_CLK_IDLE_LOW, _SPI_ACTIVE_2_IDLE);"
  },
  "controls": {
    "file": "board1/main.c",
    "line": 49,
    "symbol": "blink",
    "code": "if (green) LED_GREEN = 1; else LED_RED = 1;\nDelay_ms(300);\nLED_GREEN = 0; LED_RED = 0;"
  },
  "power": {
    "file": "board2/servo.h",
    "line": 80,
    "symbol": "Servo_Init",
    "code": "TRISC2_bit = 0; TRISC1_bit = 0;\nSERVO_ENTRY_PIN = 0; SERVO_EXIT_PIN = 0;\nT1CON = 0x00;                     /* Fosc/4, prescaler 1:1, stopped */"
  },
  "pic1": {
    "file": "board1/main.c",
    "line": 114,
    "symbol": "main",
    "code": "EasyPIC_AllDigital();\nOPTION_REG_F7 = 0;                    /* PORTB weak pull-ups on (buttons to GND) */\nTRISB2_bit = 1; TRISB4_bit = 1;\nTRISD0_bit = 0; TRISD1_bit = 0; TRISD2_bit = 0;"
  },
  "pic2": {
    "file": "board2/main.c",
    "line": 261,
    "symbol": "main",
    "code": "EasyPIC_AllDigital();                 /* PORTA / PORTE digital (LCD) */\nTRISB4_bit = 1;\nClock_Init();\nSpots_Init();\nSonar_Init();                         /* also turns PORTB pull-ups on (RB4 button) */"
  }
};
