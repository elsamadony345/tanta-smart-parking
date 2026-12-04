/* EasyPIC alternates the two HC-SR04s. Each lane is calibrated empty at boot. */
#ifndef ULTRASONIC_H
#define ULTRASONIC_H
#include "easypic/hcsr04.h"

#define SONAR_ENTRY 0
#define SONAR_EXIT  1
#define carAtEntry() Sonar_Present(SONAR_ENTRY)
#define carAtExit()  Sonar_Present(SONAR_EXIT)
#endif
