/* Host-only mock of <xc.h> (EasyPIC mock + PIR1bits/PIE1bits/RCSTAbits/__interrupt) for syntax checks and unit tests. NOT for PIC builds. */
#ifndef MOCK_XC_H
#define MOCK_XC_H
#define _16F877A 1
#define __at(a)
extern unsigned long mock_cycles;
#define _delay(n) (mock_cycles += (unsigned long)(n))
#define __delay_us(x) _delay((unsigned long)((x)*(_XTAL_FREQ/4000000.0)))
#define __delay_ms(x) _delay((unsigned long)((x)*(_XTAL_FREQ/4000.0)))
extern volatile unsigned char PORTA;
extern volatile unsigned char PORTB;
extern volatile unsigned char PORTC;
extern volatile unsigned char PORTD;
extern volatile unsigned char PORTE;
extern volatile unsigned char TRISA;
extern volatile unsigned char TRISB;
extern volatile unsigned char TRISC;
extern volatile unsigned char TRISD;
extern volatile unsigned char TRISE;
extern volatile unsigned char TMR0;
extern volatile unsigned char INTCON;
extern volatile unsigned char PIR1;
extern volatile unsigned char PIR2;
extern volatile unsigned char TMR1L;
extern volatile unsigned char TMR1H;
extern volatile unsigned char T1CON;
extern volatile unsigned char TMR2;
extern volatile unsigned char T2CON;
extern volatile unsigned char SSPBUF;
extern volatile unsigned char SSPCON;
extern volatile unsigned char CCPR1L;
extern volatile unsigned char CCPR1H;
extern volatile unsigned char CCP1CON;
extern volatile unsigned char RCSTA;
extern volatile unsigned char TXREG;
extern volatile unsigned char RCREG;
extern volatile unsigned char CCPR2L;
extern volatile unsigned char CCPR2H;
extern volatile unsigned char CCP2CON;
extern volatile unsigned char ADRESH;
extern volatile unsigned char ADCON0;
extern volatile unsigned char OPTION_REG;
extern volatile unsigned char PIE1;
extern volatile unsigned char PIE2;
extern volatile unsigned char PCON;
extern volatile unsigned char SSPCON2;
extern volatile unsigned char PR2;
extern volatile unsigned char SSPADD;
extern volatile unsigned char SSPSTAT;
extern volatile unsigned char TXSTA;
extern volatile unsigned char SPBRG;
extern volatile unsigned char CMCON;
extern volatile unsigned char CVRCON;
extern volatile unsigned char ADRESL;
extern volatile unsigned char ADCON1;
extern volatile unsigned char EEDATA;
extern volatile unsigned char EEADR;
extern volatile unsigned char EEDATH;
extern volatile unsigned char EEADRH;
extern volatile unsigned char EECON1;
extern volatile unsigned char EECON2;
typedef union { struct { unsigned RA0:1; unsigned RA1:1; unsigned RA2:1; unsigned RA3:1; unsigned RA4:1; unsigned RA5:1; }; unsigned char v; } mock_PORTAbits_t;
extern volatile mock_PORTAbits_t PORTAbits;
typedef union { struct { unsigned TRISA0:1; unsigned TRISA1:1; unsigned TRISA2:1; unsigned TRISA3:1; unsigned TRISA4:1; unsigned TRISA5:1; }; unsigned char v; } mock_TRISAbits_t;
extern volatile mock_TRISAbits_t TRISAbits;
typedef union { struct { unsigned RB0:1; unsigned RB1:1; unsigned RB2:1; unsigned RB3:1; unsigned RB4:1; unsigned RB5:1; unsigned RB6:1; unsigned RB7:1; }; unsigned char v; } mock_PORTBbits_t;
extern volatile mock_PORTBbits_t PORTBbits;
typedef union { struct { unsigned TRISB0:1; unsigned TRISB1:1; unsigned TRISB2:1; unsigned TRISB3:1; unsigned TRISB4:1; unsigned TRISB5:1; unsigned TRISB6:1; unsigned TRISB7:1; }; unsigned char v; } mock_TRISBbits_t;
extern volatile mock_TRISBbits_t TRISBbits;
typedef union { struct { unsigned RC0:1; unsigned RC1:1; unsigned RC2:1; unsigned RC3:1; unsigned RC4:1; unsigned RC5:1; unsigned RC6:1; unsigned RC7:1; }; unsigned char v; } mock_PORTCbits_t;
extern volatile mock_PORTCbits_t PORTCbits;
typedef union { struct { unsigned TRISC0:1; unsigned TRISC1:1; unsigned TRISC2:1; unsigned TRISC3:1; unsigned TRISC4:1; unsigned TRISC5:1; unsigned TRISC6:1; unsigned TRISC7:1; }; unsigned char v; } mock_TRISCbits_t;
extern volatile mock_TRISCbits_t TRISCbits;
typedef union { struct { unsigned RD0:1; unsigned RD1:1; unsigned RD2:1; unsigned RD3:1; unsigned RD4:1; unsigned RD5:1; unsigned RD6:1; unsigned RD7:1; }; unsigned char v; } mock_PORTDbits_t;
extern volatile mock_PORTDbits_t PORTDbits;
typedef union { struct { unsigned TRISD0:1; unsigned TRISD1:1; unsigned TRISD2:1; unsigned TRISD3:1; unsigned TRISD4:1; unsigned TRISD5:1; unsigned TRISD6:1; unsigned TRISD7:1; }; unsigned char v; } mock_TRISDbits_t;
extern volatile mock_TRISDbits_t TRISDbits;
typedef union { struct { unsigned RE0:1; unsigned RE1:1; unsigned RE2:1; }; unsigned char v; } mock_PORTEbits_t;
extern volatile mock_PORTEbits_t PORTEbits;
typedef union { struct { unsigned TRISE0:1; unsigned TRISE1:1; unsigned TRISE2:1; }; unsigned char v; } mock_TRISEbits_t;
extern volatile mock_TRISEbits_t TRISEbits;

typedef struct { unsigned TMR1IF:1, TMR2IF:1, CCP1IF:1, SSPIF:1, TXIF:1, RCIF:1, ADIF:1, PSPIF:1; } mock_PIR1bits_t;
extern volatile mock_PIR1bits_t PIR1bits;
typedef struct { unsigned TMR1IE:1, TMR2IE:1, CCP1IE:1, SSPIE:1, TXIE:1, RCIE:1, ADIE:1, PSPIE:1; } mock_PIE1bits_t;
extern volatile mock_PIE1bits_t PIE1bits;
typedef struct { unsigned RX9D:1, OERR:1, FERR:1, ADDEN:1, CREN:1, SREN:1, RX9:1, SPEN:1; } mock_RCSTAbits_t;
extern volatile mock_RCSTAbits_t RCSTAbits;
#define __interrupt()
#endif