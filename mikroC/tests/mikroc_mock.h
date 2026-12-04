/* minimal mikroC PRO for PIC look-alike: SFRs with .F0..F7 bits, library prototypes */
typedef struct { unsigned char F0:1, F1:1, F2:1, F3:1, F4:1, F5:1, F6:1, F7:1; } bits8;
extern bits8 PORTB, PORTC, PIR1, PIE1, RCSTA, EECON1, INTCON, TRISB_b, PORTD_b, TRISD_b, OPTION_REG_b;
extern unsigned char RCREG, TXREG, EEADR, EEDATA, EECON2, ADCON1, CMCON, TMR0, TMR1H, TMR1L, T1CON,
                     TRISB_w, TRISC, TRISD_w, PORTD_w, OPTION_REG_w;
void Delay_ms(unsigned int); void Delay_us(unsigned int);
void UART1_Init(long); void UART1_Write(unsigned char);
void Soft_UART_Init(void *, unsigned char, unsigned char, long, unsigned char); void Soft_UART_Write(unsigned char);
void SPI1_Init_Advanced(unsigned char, unsigned char, unsigned char, unsigned char); void SPI1_Write(unsigned char);
unsigned char SPI1_Read(unsigned char);
unsigned char Button(void *, unsigned char, unsigned char, unsigned char);
void I2C1_Init(long); unsigned char I2C1_Start(void); unsigned char I2C1_Wr(unsigned char); unsigned char I2C1_Rd(unsigned char);
void I2C1_Stop(void); void I2C1_Repeated_Start(void);
void Lcd_Init(void); void Lcd_Cmd(unsigned char); void Lcd_Chr_Cp(char);
enum { _SPI_MASTER_OSC_DIV64 = 2, _SPI_DATA_SAMPLE_MIDDLE = 0, _SPI_CLK_IDLE_LOW = 0, _SPI_HIGH_2_LOW = 1,
       _LCD_FIRST_ROW = 0x80, _LCD_SECOND_ROW = 0xC0, _LCD_CLEAR = 1, _LCD_CURSOR_OFF = 12 };
