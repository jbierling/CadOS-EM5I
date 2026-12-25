# Focus peaking for the Olympus E-M5 (E097, firmware 2.3).
#
# The idea and the colour loop come from EPM2Mod's peaking for the E-PM2 (MIT,
# see NOTICE). Every address here was found again on the E-M5.
#
# Two parts:
#   .early  replaces a debug-shell command that nothing on the camera calls.
#           It is loaded together with the live view code that jumps to it.
#   .late   is loaded later, on a normal start only. The early part may enter it
#           only after a flag was set, and only late code sets those flags.
#
# A symbol s_XXXXXXXX is the stock address XXXXXXXX (asm/build_peaking.sh defines them).

.equ UNCACHED, 0x40000000
.equ HMODE, 0x60523538          # u16: work memory mode, 1 = art filters
.equ HPOOL, 0x6052353a          # u16: mode that the current pools were made for
.equ HFLAG, 0x6052353c          # u16: bit 1 = a change of mode is waiting
.equ PMODE, 0x605b4c10          # u8: picture mode of the live view job
.equ EXPG,  0xa0784318          # u8: art code of the live view job
.equ LINEJOB, 0x605b4e08        # pointer to the copy of the line job

.equ TAG_MAGNIFY, 20401         # setting 425, MF Assist in the original
.equ TAG_PEAKING, 40721         # setting 359: 1 = On
.equ TAG_COLOR, 38945           # setting 246: 0 White, 1 Black, 2 Red, 3 Yellow
.equ TAG_INTENSITY, 25217       # setting 564: 0 Normal, 1 High, 2 Low
.equ TAG_DIM, 38097             # setting 176: 1 = On

.equ PROC_LIVEVIEW, 3           # usProc of a live view art packet (set at 0x7e79cc94); photos have 1
.equ MODE_KEYLINE, 119
.equ ART_KEYLINE, 163
.equ HOLD_FRAMES, 150           # how long the lines stay after the ring stops

# Tables that tools/build_peaking.py writes
.equ TEXTS, 0x7ed6e000          # pointers, two languages
.equ TEXT_FIRST, 1800
.equ TEXT_COUNT, 9
.equ LISTS, 0x7ed6e080          # pointers to the list descriptors of panels 81 to 84
.equ TEXT_TABLES, 0x602b9e10    # stock string lists by slot
.equ MF_ASSIST, 172

.macro IF_ON reg, target        # go to target when the lines are on
    movbu (L + UNCACHED),\reg
    cmp 1,\reg
    beq \target
.endm

# ---------------------------------------------------------------- early part
.section .stub,"ax"             # the start of the debug command: do nothing
    clr d0
    retf [],0

.section .early,"ax"            # starts at a multiple of 32
L:      .byte 0                 # 1 = this frame shows lines, 2 = waiting for memory
LJOB:   .byte 0                 # L of the art job that was sent last
ZOOMED: .byte 0                 # 1 = MF Assist magnifies
FORCED: .byte 0                 # 1 = peaking switched the work memory mode
TIMER:  .hword 0                # frames left without magnification
GAIN1:  .hword 256              # picture
GAIN2:  .hword 512              # line image, or
WIDE:   .byte 0                 # 1 = the 3x level is showing
        .byte 0
COLOR:  .long 0                 # colour to paint, 0 = use GAIN2
MASK:   .long 0
    .balign 32,0

T_LATCH:                        # mov_image_process, every live view frame
    add -488,sp
    movbu (ZOOMED + UNCACHED),d0
    movhu (TIMER + UNCACHED),d1
    or d1,d0
    movbu (FORCED + UNCACHED),d1
    or d1,d0
    beq 1f
    call latch,[d2,d3,a2,a3],32
1:  movbu d0,(L + UNCACHED)
    clr d0
    jmp s_7e795dc0

T_REC:                          # movie recording: original picture
    add -484,sp
    clr d0
    movbu d0,(L + UNCACHED)
    jmp s_7e79639f

T_RECSTART:
    movm [a2,a3],(sp)
    add -8,sp
    mov a0,(4,sp)
    clr d0
    movbu d0,(L + UNCACHED)
    jmp s_7e794846

T_RESTART:
    movm [a2],(sp)
    add -4,sp
    clr d0
    movbu d0,(L + UNCACHED)
    jmp s_7e7950fa

T_MEMSTART:                     # live view starts
    clr d0
    movbu d0,(L + UNCACHED)
    bra T_MEMKEEP
T_MEM:                          # work memory mode for a live view job
    IF_ON d0,2f
T_MEMKEEP:                      # never change the mode under a buffer that is in use
    movhu (HMODE),d0
    cmp 1,d0
    bne 1f
    movhu (HPOOL),d0
    cmp 1,d0
    bne 1f
    mov 4,d0
    call s_7e656e67,[d2,d3],12
    cmp 0,d0
    bne 2f
1:  jmp s_7e7e0435
2:  ret [d2,d3,a2,a3],32

T_MODE:                         # picture mode and art code of the live view job
    IF_ON d0,1f
    bra 3f
1:  cmp 0,a2
    beq 2f
    mov MODE_KEYLINE,d0
    movbu d0,(a2)
2:  mov ART_KEYLINE,d2
3:  mov d2,d0
    extbu d0
    ret [d2,d3,a2,a3],20

T_EXPOSE:
    IF_ON d1,1f
    cmp 100,d0
    bcc 1f
    mov 38017,d0
    jmp s_7e7959c0
1:  jmp s_7e7959d2

T_FILTER:                       # filter type 1, no art effects
    mov d2,a0
    IF_ON d1,1f
    movbu d0,(1,a0)
    mov 25089,d0
    jmp s_7e79d78c
1:  movbu d1,(1,a0)
    jmp s_7e79d7eb

T_JOB:                          # plain picture under the lines
    IF_ON d0,1f
    bra 2f
1:  mov 3,d0
    movbu d0,(EXPG)
    mov d2,a0
    mov (a0),a0
    movbu d0,(79,a0)
    mov 2,d0
    movbu d0,(83,a0)
2:  mov (8,sp),d2
    and 32,d2
    jmp s_7e796a37

T_COPY:                         # make the line job, also when magnified
    IF_ON d0,1f
    cmp 0,d1
    beq 1f
    jmp s_7e79d772
1:  mov (LINEJOB),a1
    jmp s_7e79d724

T_SEND:                         # send the line job, also when magnified
    movbu (L + UNCACHED),d0
    movbu d0,(LJOB + UNCACHED)
    cmp 1,d0
    beq 1f
    cmp 0,d1
    beq 1f
    jmp s_7e79d1c1
1:  jmp s_7e79d120

T_LINE1:
    movbu d0,(89,a0)
    IF_ON d0,1f
    bra 2f
1:  mov ART_KEYLINE,d0
    movbu d0,(79,a0)
2:  mov (a2),a0
    jmp s_7e79d161

T_LINE2:
    mov (a2),a0
    IF_ON d0,1f
    bra 2f
1:  mov 3,d0
    movbu d0,(79,a0)
2:  clr d0
    movbu d0,(89,a0)
    jmp s_7e79d191

T_KIND:
    IF_ON d0,1f
    call s_7e7a0748,[],0
    jmp s_7e79cd25
1:  jmp s_7e79cd63

# Frame time in ms. The firmware rounds it up to 30, 50, 85, 150...: 50 is 15 pictures a
# second, 85 is 10. It adds 8 in the magnified view first, so 42 ends at 50 in both.
# Key Line itself uses 85, or 50 when bit 1 of record +96 is set (0x7E79B224).
.equ FRAME_TIME, 42

T_RATE:                         # frame time of Key Line
    mov a2,a3
    IF_ON d1,1f
    extbu d0
    cmp 100,d0
    blt 2f
    jmp s_7e793558
2:  jmp s_7e7935b0
1:  mov FRAME_TIME,a2
    jmp s_7e7935a7

T_PASS3:                        # art task: colour picture
    mov (a3),a0
    mov 2,d0
    movbu d0,(90,a0)
    mov (20,sp),a1
    movhu (a1),d0
    cmp PROC_LIVEVIEW,d0
    bne 1f
    movbu (LJOB + UNCACHED),d0
    cmp 1,d0
    bne 1f
    mov 3,d0
    movbu d0,(79,a0)
1:  jmp s_7e7fe869

T_PASS5:                        # art task: picture and line image together
    mov (12,sp),a0
    movhu (a0),d0
    cmp PROC_LIVEVIEW,d0
    bne 1f
    movbu (LJOB + UNCACHED),d0
    cmp 1,d0
    bne 1f
    jmp combine
1:  mov 65280,d0
    jmp s_7e7feb0c

# The 3x level. The sensor's magnified picture starts at 5x, so 3x is the normal live
# view, enlarged three times in the way of the digital teleconverter. Center only.
.equ LEVEL_3X, 300
.equ LEVEL, 245                 # the setting's number in the menus
.equ TAG_LEVEL, 38930           # setting 245: 500, 700, 1000 or 1400, and now 300
.equ ENLARGE, 0x605b5a28        # u8 on, +2 u16 percent, +4 u16 percent for sharpening

T_THROUGH:                      # d0 = kind of live view asked for, 1 = magnified; a3 = request, d3 = 0
    cmp 1,d0
    bne 2f
    mov TAG_LEVEL,d0
    mov 1,d1                    # the value in use, as the camera's own level code asks for it
    mov 0,a0
    call s_7e44ed1c,[d2,d3],12
    exthu d0
    cmp LEVEL_3X,d0
    bne 1f
    mov 1,d0
    movbu d0,(WIDE + UNCACHED)
    jmp s_7e760a53              # normal live view
1:  clr d0
    movbu d0,(WIDE + UNCACHED)
    jmp s_7e760946
2:  clr d1
    movbu d1,(WIDE + UNCACHED)
    jmp s_7e76096a

T_ENLARGE:                      # every live view frame: the teleconverter's values
    movhu d0,(ENLARGE + 4)
    movbu (WIDE + UNCACHED),d0
    cmp 1,d0
    bne 1f
    movbu d0,(ENLARGE)
    mov LEVEL_3X,d0
    movhu d0,(ENLARGE + 2)
    mov 100,d0
    movhu d0,(ENLARGE + 4)
1:  jmp s_7e7bb590

T_RATIO:                        # d0 = level x 100, for the sensor's magnified picture
    mov 500,d1
    ext d0
    div d1,d0
    cmp 100,d0                  # it can only be enlarged: below 100 the camera stops working
    bge 1f
    mov 100,d0
1:  jmp s_7e796b1f

T_ASPECT:                       # d1 = live view state (5 magnified), d2 = aspect setting, d3 = screen
    cmp 5,d1
    bne 1f
    mov 65536,d0                # magnified: the camera's own choice
    jmp s_7e7981fa
1:  movbu (WIDE + UNCACHED),d1
    cmp 1,d1
    bne 2f
    mov 1,d2                    # 3x fills the screen as 5x and up do (0x7E796214): 3:2 on
    extbu d3                    # the back screen (0) and in the 720 x 480 area (5) ...
    cmp 0,d3
    beq 2f
    cmp 5,d3
    beq 2f
    clr d2                      # ... and 4:3 on the others
2:  jmp s_7e7981fd

T_AFFRAME:                      # d2 = 1 magnified, d3 = level: autofocus stays on the normal picture
    extbu d2
    cmp 0,d2
    beq 1f
    exthu d3
    cmp LEVEL_3X,d3
    beq 1f
    jmp s_7e75dbc5
1:  clr d2
    jmp s_7e75dbbe
EARLY_END:

# ----------------------------------------------------------------- late part
.section .late,"ax"
setting:                        # d0 = tag; returns the value and the flags of cmp 1
    mov 0,a0
    clr d1
    call s_7e44ed1c,[d2,d3],12
    extbu d0
    cmp 1,d0
    ret [],4

latch:                          # returns the new L
    clr d2
    movbu (ZOOMED + UNCACHED),d3
    movhu (TIMER + UNCACHED),d0
    cmp 0,d0
    beq 1f
    add -1,d0
    movhu d0,(TIMER + UNCACHED)
    mov 1,d3
1:  cmp 0,d3
    beq off
    mov TAG_PEAKING,d0
    call setting,[],4
    bne off
    call s_7e7a0503,[],0        # movie
    exthu d0
    cmp 1,d0
    beq off
    call s_7e7a0748,[],0        # 1 = normal live view, 4 = magnified
    exthu d0
    cmp 1,d0
    beq 1f
    cmp 4,d0
    bne off
1:  movhu (HMODE),d0
    cmp 1,d0
    beq 3f
    movhu (HPOOL),d1            # a photo may still be using the memory
    mov 5,d0
    cmp 1,d1
    bne 2f
    mov 4,d0
2:  call s_7e656e67,[d2,d3],12
    cmp 0,d0
    bne wait
    mov 1,d0
    movbu d0,(FORCED + UNCACHED)
    call s_7e656a1c,[d2],24
3:  movhu (HFLAG),d0
    btst 2,d0
    beq ready
wait:
    mov 2,d2
    bra off
ready:
    mov 1,d2
    mov 256,d3
    mov TAG_DIM,d0
    call setting,[],4
    bne 1f
    mov 160,d3
1:  movhu d3,(GAIN1 + UNCACHED)
    mov TAG_INTENSITY,d0
    call setting,[],4
    cmp 2,d0
    bls 1f
    clr d0
1:  mov d0,d3
    add d3,d3                   # table offset
    mov MASKS,a0
    movhu (d3,a0),d0
    mov d0,d1
    asl 16,d1
    or d1,d0
    mov d0,(MASK + UNCACHED)
    mov TAG_COLOR,d0
    call setting,[],4
    clr d1                      # White
    mov WHITE,a0
    cmp 1,d0
    bne 1f
    mov BLACK,a0
1:  cmp 2,d0
    bne 1f
    mov 0x0000ff,d1             # bytes red, green, blue
1:  cmp 3,d0
    bne 1f
    mov 0x00ffff,d1
1:  movbu (WIDE + UNCACHED),d0
    cmp 1,d0
    bne 1f
    cmp 0,d1                    # at 3x white and black are painted too: only paint
    bne 2f                      # can make the lines thin
    mov BLACK,a1
    cmp a1,a0
    beq 2f
    mov 0xffffff,d1
2:  mov THIN_FROM,a1            # and a line has to be stronger
    movhu (d3,a1),d0
    asl 24,d0
    or d0,d1
    mov THIN_MASKS,a1
    movhu (d3,a1),d0
    mov d0,a1
    asl 16,d0
    add a1,d0
    mov d0,(MASK + UNCACHED)
1:  mov d1,(COLOR + UNCACHED)
    movhu (d3,a0),d0
    movhu d0,(GAIN2 + UNCACHED)
    bra done
off:
    movbu (FORCED + UNCACHED),d0
    cmp 0,d0
    beq done
    movhu (HMODE),d0
    cmp 1,d0
    bne 1f                      # somebody else has changed it already
    movhu (HPOOL),d0
    cmp 1,d0
    bne 2f
    mov 4,d0
    call s_7e656e67,[d2,d3],12
    cmp 0,d0
    bne done                    # the next frame tries again
2:  call s_7e7e0435,[d2,d3,a2,a3],32
1:  clr d0
    movbu d0,(FORCED + UNCACHED)
done:
    mov d2,d0
    ret [d2,d3,a2,a3],32

    .balign 2,0xcb
WHITE:  .hword 512,768,256      # Normal, High, Low
BLACK:  .hword 0xff00,0xfe00,0xff80
MASKS:  .hword 0xc0c0,0xe0e0,0x8080
THIN_FROM: .hword 0x80,0x40,0xc0        # weakest line at 3x, twice that of the other levels; also how
THIN_MASKS: .hword 0x8080,0xc0c0,0x8080 # sharp it must be (see sharp); and what to search with

combine:
    movhu (GAIN1 + UNCACHED),d0
    movhu d0,(32,a3)
    mov (COLOR + UNCACHED),d0
    cmp 0,d0
    beq 1f
    mov (12,sp),d1
    mov d3,a2
    mov (12,a2),a0
    mov (8,a2),a1
    call paint,[d2,d3,a2,a3],76
    cmp 0,d0
    beq 1f
    clr d0
    jmp s_7e7feb0c
1:  movhu (GAIN2 + UNCACHED),d0
    jmp s_7e7feb0c

# Paint the pixels where the line image has a line. To save time, only every second
# row is searched, in groups of 4 pixels; a hit is then looked at pixel by pixel.
# d0 = colour, a0 = line image, a1 = picture, d1 = art packet, 3 bytes a pixel.
# Returns 0 when the buffers do not have the expected shape.
.macro PIXEL at
    movbu (\at+1,a1),d0
    and d1,d0
    beq 9f
    mov d3,d0
    movbu d0,(\at,a3)
    lsr 8,d0
    movbu d0,(\at+1,a3)
    lsr 8,d0
    movbu d0,(\at+2,a3)
9:
.endm
paint:
    mov d1,a2
    mov d0,d3
    mov a0,d0
    mov a1,d1
    or d0,d1
    btst 3,d1
    bne paint_no
    btst 0x80000000,d0
    bne 1f
    add UNCACHED,a0
1:  mov a1,d1
    btst 0x80000000,d1
    bne 1f
    add UNCACHED,a1
1:  movhu (64,a2),d0
    lsr 2,d0                    # groups of 4 pixels
    beq paint_no
    mov d0,d1
    add d0,d0
    add d1,d0
    asl2 d0
    mov d0,(8,sp)               # bytes of a row that are looked at
    movhu (60,a2),d1
    mov d1,d2
    add d1,d1
    add d2,d1
    mov d1,(12,sp)              # bytes from row to row
    btst 3,d1
    bne paint_no
    cmp d0,d1
    bcs paint_no
    movhu (66,a2),d0
    lsr 1,d0
    beq paint_no
    mov d0,(16,sp)              # pairs of rows
    mov a1,d2
    mov a0,d0
    sub d0,d2                   # from the line image to the picture
    mov (MASK + UNCACHED),d0
    mov d0,(28,sp)
    mov d3,d0
    lsr 24,d0
    bne thin
1:  mov (8,sp),d0
    mov a0,a2
    add d0,a2
2:  mov (a0),d0
    mov (8,a0),d1
    or d1,d0
    mov (28,sp),d1
    and d1,d0
    bne 4f
3:  add 12,a0
    cmp a2,a0
    bne 2b
    mov (12,sp),d0
    mov (8,sp),d1
    add d0,d0
    sub d1,d0
    add d0,a0                   # skip a row
    mov (16,sp),d0
    add -1,d0
    mov d0,(16,sp)
    bne 1b
    mov 1,d0
    ret [d2,d3,a2,a3],76
4:  mov a0,a1                   # a line is near: look at each pixel of both rows
5:  mov a1,a3
    add d2,a3
    mov (28,sp),d1
    PIXEL 0
    PIXEL 3
    PIXEL 6
    PIXEL 9
    cmp a0,a1
    bne 3b
    mov (12,sp),d0
    add d0,a1
    bra 5b
paint_no:
    clr d0
    ret [d2,d3,a2,a3],76

# At 3x the lines are enlarged with the picture: thick, and many more dots to look at.
# So here only the ridge of a line is painted, where the line image is highest, and only
# every second row is looked at. An upright line is painted one dot wide on both rows, a
# level line one dot high. Reading the images is what takes time (they are not cached):
# a group of four without a line costs one read.
# A strong but blurred edge gives a strong line too, so the picture itself decides if a
# ridge is painted: `sharp`. For that the picture must stay as it is until the end, so
# the dots are first noted in the part of the line image that has been read.
# From paint: a0 = line image, d2 = distance to the picture, d3 = colour, with the
# weakest line to paint in the top byte.
.macro HIGHEST no               # a3 = pixel, d0 and d1 = the ones beside it
    cmp d0,a3
    bcs \no
    cmp d1,a3
    bls \no
    add d1,d0
    mov a3,d1
    lsr 4,d1
    add d1,d0
    sub a3,d0
    sub a3,d0
    bgt \no                     # together they are not even 1/16 lower
.endm
.macro DOT                      # a3 = where
    mov d3,d0
    movbu d0,(a3)
    lsr 8,d0
    movbu d0,(1,a3)
    lsr 8,d0
    movbu d0,(2,a3)
.endm
.macro THIN at,slot
    mov (\slot,sp),d0
    mov (20,sp),d1
    cmp d1,d0
    bcs 9f
    mov d0,a3
    mov (\slot-4,sp),d0
    mov (\slot+4,sp),d1
    HIGHEST 7f
    mov a0,a3
    add d2,a3
    add \at+1,a3
    mov 3,d0
    mov (4,sp),d1
    call sharp,[d2,d3,a2],44
    mov (\slot,sp),a3
    ble 7f                      # noise can make a level line look upright
    mov a0,d0
    add d2,d0
    add \at,d0
    and 0x7fffffff,d0           # no top bit: on both rows
    bra 8f
7:  mov a3,d0                   # beside an upright line: do not look up and down
    lsr 2,d0
    add a3,d0
    mov (\slot-4,sp),d1
    cmp d1,d0
    bcs 9f
    mov (\slot+4,sp),d1
    cmp d1,d0
    bcs 9f
    mov (4,sp),d1               # two rows
    mov \at+1,d0
    sub d1,d0
    movbu (d0,a0),d0
    add \at+1,d1
    movbu (d1,a0),d1
    HIGHEST 9f
    mov a0,a3
    add d2,a3
    add \at+1,a3
    mov (4,sp),d0
    mov 3,d1
    call sharp,[d2,d3,a2],44
    ble 9f
    mov a0,d0
    add d2,d0
    add \at,d0
8:  mov (52,sp),a3
    mov d0,(a3)
    inc4 a3
    mov a3,(52,sp)
9:
.endm

# Is the picture sharp here? It compares the steepest part of the edge with its whole
# height: a sharp edge has nearly all of it within two dots, a blurred one is spread
# out. How strong the contrast is does not matter.
# a3 = the pixel's green in the picture, d0 = distance to the next one across the edge,
# d1 = distance along it. Seven dots across: -4 -2 -1 0 1 2 4. Sharp when
#   steepest + slope along the edge / 2 > height x 6/8 (Low), 5/8 (Normal) or 4/8 (High)
# Returns with the flags of the comparison: "ble" means not sharp. Changes a1 and a3.
.macro TAKE slot
    movbu (a1),d0
    mov d0,(\slot,sp)
    RANGE
.endm
.macro RANGE                    # d1 = lowest, a2 = highest
    cmp d1,d0
    bcc 1f
    mov d0,d1
1:  cmp a2,d0
    bls 1f
    mov d0,a2
1:
.endm
.macro STEEP one,two
    mov (\one,sp),d0
    mov (\two,sp),d1
    sub d1,d0
    bge 1f
    not d0
    inc d0
1:  cmp d3,d0
    ble 1f
    mov d0,d3
1:
.endm
sharp:
    mov d0,d2
    mov d1,(8,sp)
    movbu (d1,a3),d3
    clr d0
    sub d1,d0
    movbu (d0,a3),d0
    sub d0,d3
    bge 1f
    not d3
    inc d3
1:  mov d3,(4,sp)               # slope along the edge
    mov a3,a1
    mov d2,d0
    asl2 d0
    sub d0,a1
    movbu (a1),d1
    mov d1,a2
    add d2,a1
    add d2,a1
    TAKE 12
    add d2,a1
    TAKE 16
    add d2,a1
    TAKE 20
    add d2,a1
    TAKE 24
    add d2,a1
    TAKE 28
    add d2,a1
    add d2,a1
    movbu (a1),d0
    RANGE
    sub d1,a2                   # height
    mov (4,sp),d0
    cmp a2,d0
    ble 1f
    mov 0,d0                    # it rises more along than across: not an edge this way
    cmp 0,d0
    ret [d2,d3,a2],44
1:  clr d3
    STEEP 12,20
    STEEP 16,24
    STEEP 20,28
    mov (8,sp),d0
    cmp 3,d0
    bne 1f
    mov d3,d0                   # up and down the steps are two rows, a little more than
    lsr 3,d0                    # two dots of the enlarged picture
    sub d0,d3
1:  add d3,d3
    mov (4,sp),d0
    add d0,d3
    asl2 d3
    mov (44+20,sp),d0           # weakest line 0xc0, 0x80, 0x40: 6, 5, 4
    lsr 6,d0
    add 3,d0
    mov a2,d1
    mul d1,d0
    cmp d0,d3
    ret [d2,d3,a2],44

thin:
    mov d0,(20,sp)
    mov a0,(52,sp)              # the notes
    mov a0,(56,sp)
    mov (28,sp),d0
    mov d0,(24,sp)              # what to search with; 28 to 48 hold the pixels of a group
    mov (12,sp),d0
    add d0,d0
    mov d0,(4,sp)
    asl2 d0
    add d0,a0                   # it looks eight rows up and down: leave out the first and
    mov (16,sp),d0              # the last four pairs of rows
    add -8,d0
    ble paint_no
    mov d0,(16,sp)
1:  mov (8,sp),d0
    mov a0,a2
    add d0,a2
    mov (24,sp),d1
3:  mov (4,a0),a3             # the green of the two in the middle: a line is wider than that
    mov a3,d0
    and d1,d0
    bne 5f
4:  add 12,a0
    cmp a2,a0
    bne 3b
    mov (4,sp),d0
    mov (8,sp),d1
    sub d1,d0
    add d0,a0
    mov (16,sp),d0
    add -1,d0
    mov d0,(16,sp)
    bne 1b
    mov (56,sp),a0              # paint what was noted
    mov (52,sp),a2
6:  cmp a2,a0
    beq 3f
    mov (a0),d0
    inc4 a0
    cmp 0,d0
    blt 2f
    or 0x80000000,d0
    mov d0,a3
    DOT
    mov (12,sp),d0
    add d0,a3
    bra 7f
2:  mov d0,a3
7:  DOT
    bra 6b
3:  mov 1,d0
    ret [d2,d3,a2,a3],76
5:  movbu (1,a0),d0              # the four pixels and the ones beside them
    mov d0,(32,sp)
    mov a3,d0
    mov d0,d1
    extbu d1
    mov d1,(36,sp)
    lsr 24,d0
    mov d0,(40,sp)
    movbu (10,a0),d0
    mov d0,(44,sp)
    movbu (-2,a0),d0
    mov d0,(28,sp)
    movbu (13,a0),d0
    mov d0,(48,sp)
    THIN 0,32
    THIN 3,36
    THIN 6,40
    THIN 9,44
    mov (24,sp),d1
    bra 4b

# --- focus ring
T_ZOOMON:                       # MF Assist starts to magnify
    mov 1,d0
    movbu d0,(ZOOMED + UNCACHED)
    mov a0,a2
    mov 0x7ed637c4,d0
    jmp s_7ec769fd

T_ZOOMOFF:
    clr d0
    movbu d0,(ZOOMED + UNCACHED)
    movhu d0,(TIMER + UNCACHED)
    mov a0,a2
    mov 0x7ed637a0,d0
    jmp s_7ec769ca

T_RING:                         # the ring turns: may MF Assist start?
    call s_7edca6d9,[d2,a2],24
    cmp 1,d0
    beq 9f
    mov TAG_PEAKING,d0          # no magnification: lines only
    call setting,[],4
    bne 8f
    mov 35,d0                   # the same focus modes as MF Assist
    call s_7edca71c,[d2,a2],24
    cmp 1,d0
    beq 1f
    cmp 0,d0
    bne 8f
    mov 114,d0
    call s_7edca6d9,[d2,a2],24
    cmp 1,d0
    bne 8f
1:  mov HOLD_FRAMES,d0
    movhu d0,(TIMER + UNCACHED)
8:  jmp s_7edc93c9              # d2 is 0: do not magnify
9:  jmp s_7edc93ac

# --- menu
T_OPEN:                         # panel number in a2
    cmp 80,a2
    beq 1f
    cmp 81,a2
    bcs 2f
    cmp 84,a2
    bhi 2f
    mov a2,d0
    jmp s_7eeb848f
1:  jmp s_7eeb80c2
2:  mov a2,d1
    mov 0x7efe578c,a1
    jmp s_7eeb8046

T_LIST:                         # d0 = panel number, returns the list object
    exthu d0
    cmp 81,d0
    bcs 1f
    cmp 84,d0
    bhi 1f
    mov d0,d2
    asl2 d2
    mov OBJECTS - 81*4,a2
    add d2,a2
    mov (a2),a0
    cmp 0,a0
    bne 2f
    mov s_7eeb4ebc,a0
    calls (a0)
    mov a0,(a2)
2:  ret [d2,d3,a2,a3],20
1:  mov 0,a2
    clr d2
    mov 201,a3
    jmp s_7eeb4e4f

T_DESC:                         # d0 = panel number, returns the list descriptor
    exthu d0
    cmp 81,d0
    bcs 1f
    cmp 84,d0
    bhi 1f
    asl2 d0
    mov LISTS - 81*4,a0
    mov (d0,a0),a0
    retf [d2,d3],8
1:  mov 0,a0
    clr d2
    clr d3
    jmp s_7eee4da6

T_TEXT:                         # d0 = text number, returns the string
    exthu d0
    mov d0,d2
    cmp TEXT_FIRST,d0
    bcs 1f
    cmp TEXT_FIRST + TEXT_COUNT - 1,d0
    bhi 1f
    call s_7edf31b5,[],0
    extbu d0
    asl2 d0
    mov TEXT_TABLES,a0
    mov (d0,a0),a0
    mov (MF_ASSIST*4,a0),a0     # "MF" and then a katakana A only in Japanese
    movhu (4,a0),d0
    cmp 0x30a2,d0
    beq 2f
    add -TEXT_FIRST,d2
    bra 3f
2:  add TEXT_COUNT - TEXT_FIRST,d2
3:  asl2 d2
    mov TEXTS,a0
    mov (d2,a0),a0
    ret [d2],8
T_TEXTREST:                     # other texts; the builder puts a jump here if the getter was already changed
1:  call s_7edf31b5,[],0
    jmp s_7edf31a4

    .balign 4,0
OBJECTS: .long 0,0,0,0
LATE_END:

# ---- the 3x level in the menus and on the dial: number 5 after 1 to 4 (5x, 7x, 10x, 14x)
T_LEVEL1:                       # number in d3 to percent in d2
    mov 1400,d2
    cmp 4,d3
    beq 1f
    mov LEVEL_3X,d2
    cmp 5,d3
    beq 1f
    mov 100,d2
1:  jmp s_7eb81c26

T_LEVEL2:                       # number in a2, checked, to d2
    mov a2,d2
    cmp 4,d2
    beq 1f
    cmp 5,d2
    beq 1f
    clr d2
1:  jmp s_7ea93ce8

T_LEVEL3:                       # number in d2 to percent in d0
    mov 1400,d0
    cmp 4,d2
    beq 1f
    mov LEVEL_3X,d0
    cmp 5,d2
    beq 1f
    mov 100,d0
1:  jmp s_7ec77644

T_LEVEL4:                       # percent in d2 to number in d0
    cmp 1400,d2
    bne 1f
    jmp s_7ea926e1
1:  cmp LEVEL_3X,d2
    bne 1f
    mov 5,d0
    jmp s_7ea926e6
1:  jmp s_7ea926e5

T_LEVEL5:                       # times in d0 to percent in d2
    mov 1400,d2
    cmp 14,d0
    beq 1f
    mov LEVEL_3X,d2
    cmp 3,d0
    beq 1f
    jmp s_7ea91278
1:  jmp s_7ea912a3

T_LEVEL6:                       # percent in d0 to times in d2
    mov 14,d2
    cmp 1400,d0
    beq 1f
    mov 3,d2
    cmp LEVEL_3X,d0
    beq 1f
    jmp s_7ee0895a
1:  jmp s_7ee0895b

T_LEVEL7:                       # arrows beside the level: d1 = percent
    cmp 1400,d1
    bne 1f
    jmp s_7ee095ff
1:  cmp LEVEL_3X,d1
    bne 1f
    mov LEVEL_3X,d0
    jmp s_7ee095e6              # lowest level: up only
1:  jmp s_7ee0960e

# The camera only changes the scale when the level changes, but 3x and the other levels are
# different kinds of live view. After a change over that border live view must be asked for again.
again:                          # a0 = the camera's live view object
    mov a0,a2
    mov LEVEL,d0
    call s_7e753a0c,[d2,d3],16  # the level that was just set
    exthu d0
    clr d2
    cmp LEVEL_3X,d0
    bne 1f
    mov 1,d2
1:  movbu (WIDE + UNCACHED),d0
    cmp d0,d2
    beq 2f
    mov a2,a0
    mov (8,a0),a0
    clr d0
    call s_7eb1d728,[d2,d3,a2,a3],236
2:  ret [d2,a2],12

T_CHANGED1:                     # a3 = panel; the level has just been stored
    mov (404,a3),a0
    call again,[d2,a2],12
    mov 36,d0
    call s_7eca2cfd,[],4
    jmp s_7ec76fd7

T_CHANGED2:                     # the same in the other panel, at (12,sp)
    mov (12,sp),a0
    mov (264,a0),a0
    call again,[d2,a2],12
    mov 36,d0
    call s_7eca2cfd,[],4
    jmp s_7eb81b88
