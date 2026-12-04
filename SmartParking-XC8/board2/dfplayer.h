/* Team track assignments in /MP3 on the DFPlayer SD card. */
#ifndef DFPLAYER_H
#define DFPLAYER_H
#include "easypic/dfplayer.h"

/* Team callers using the old name share the numbered MP3 folder layout. */
#undef DF_PlayTrack
#define DF_PlayTrack(track) DF_PlayMp3Folder(track)

#define DF_TRACK_WELCOME   1          /* 0001.mp3  generic welcome (user has no own clip) */
#define DF_TRACK_DENIED    2          /* 0002.mp3  "access denied" */
#define DF_TRACK_LOT_FULL  100        /* 0100.mp3 */
#define DF_TRACK_GOODBYE   101        /* 0101.mp3 */
#define DF_TRACK_USER(id)  (10u + (id))   /* 0011.mp3 = user 1, 0012.mp3 = user 2, ... */

#endif
