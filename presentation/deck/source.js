// XC8 excerpts use the linked revision. Local mikroC excerpts use the current board firmware. Line numbers are one-based.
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
    "line": 71,
    "symbol": "handle_finger",
    "code": "r = fp_identify(&fid);\nif (r == FP_NO_FINGER) return;\nif (r == FP_OK) {\n    id = User_FindByFinger((unsigned char)fid);\n    if (id) { Link_SendAuth(id); blink(1); }\n    else    { Link_SendDenied(DENY_FINGER); blink(0); }   /* in R307 but not in the list */"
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
    "code": "entry_open();\nLCD_ShowWelcome(id);\nDF_PlayTrack(id >= GUEST_ID_BASE ? DF_TRACK_WELCOME : DF_TRACK_USER(id));   /* guests: generic */\nUser_SetInside(id, 1);\ncarsInTransit++;"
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
    "line": 166,
    "symbol": "RFID_Init",
    "code": "SPI1_Init_Advanced(_SPI_MASTER_OSC_DIV64, _SPI_DATA_SAMPLE_MIDDLE,\n                   _SPI_CLK_IDLE_LOW, _SPI_ACTIVE_2_IDLE);"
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
    "file": "mikroC/board2_mikroC.c",
    "line": 497,
    "local": "../mikroC/board2_mikroC.c",
    "symbol": "DF_PlayTrack",
    "code": "void DF_PlayTrack(unsigned int track) {          /* plays /MP3/nnnn.mp3 (by number) */\n    DF_Frame(0x12, track >> 8, track);\n}"
  },
  "eeprom": {
    "file": "mikroC/board2_mikroC.c",
    "line": 599,
    "local": "../mikroC/board2_mikroC.c",
    "symbol": "Log_Read",
    "code": "    idx = (log_next + LOG_MAX - 1 - n) & (LOG_MAX - 1);\n    addr = idx << 3;\n    if (!log_ready(LOG_DEV(addr))) { I2C1_Stop(); return 0; }\n    I2C1_Wr(addr);\n    I2C1_Repeated_Start();\n    I2C1_Wr(LOG_DEV(addr) | 1);"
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
    "line": 171,
    "symbol": "RFID_Init",
    "code": "return RC522_Read(VersionReg);"
  },
  "controls": {
    "file": "board2/lcd_display.h",
    "line": 119,
    "symbol": "LCD_ShowAdmin",
    "code": "case ST_ENROL_ANY:     LCD_ShowMessage(\"ADD USER/GUEST\", \"Card or finger\"); break;\ncase ST_DELETE_ANY:    LCD_ShowMessage(\"DELETE\", \"Card or finger\"); break;\ncase ST_UNKNOWN_FINGER:LCD_ShowMessage(\"DELETE USER\", \"Unknown finger\"); break;\ncase ST_CARD_KNOWN:    LCD_ShowMessage(\"ADD GUEST\", \"Card already in\"); break;\ncase ST_GUESTS_FULL:   LCD_ShowMessage(\"ADD GUEST\", \"Guests full (4)\"); break;"
  },
  "power": {
    "file": "board2/servo.h",
    "line": 80,
    "symbol": "Servo_Init",
    "code": "TRISC2_bit = 0; TRISC1_bit = 0;\nSERVO_ENTRY_PIN = 0; SERVO_EXIT_PIN = 0;\nT1CON = 0x00;                     /* Fosc/4, prescaler 1:1, stopped */"
  },
  "pic1": {
    "file": "board1/main.c",
    "line": 116,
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
