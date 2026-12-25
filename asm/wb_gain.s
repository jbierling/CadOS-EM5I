# White balance gain for a Kelvin value, E-M5 (E097) firmware 2.3.
#
# Replaces the original routine at 0x7E657781 in its own 316 bytes, so nothing
# moves and no other code changes. From 2000 K up it gives the original result
# for every value. Below 2000 K the original straight line takes the red gain
# to zero (near 1600 K on published E-M5 values), and a later routine divides
# by that gain. Here red follows a curve that starts at the 2000 K value with
# the same slope and never reaches zero. Blue keeps the original straight line.
#
# In:  d0 = Kelvin, d1 = this camera's calibration table (pairs red, blue),
#      a0 = where red goes, a1 = where blue goes (16 bit each)
# The caller's "call" saves d2, d3, a2, a3 (16 bytes); "ret" restores them.

        .text
        .globl  wb_gain
        .byte   0                       # the routine starts at an odd address; dropped after linking
wb_gain:
        add     -4,sp
        mov     d0,(0,sp)
        mov     d1,a2
        mov     1000000,d2
        ext     d2
        div     d0,d2                   # d2 = 1000000 / Kelvin
        mov     segments,a3
1:      movhu   (a3),d3                 # lowest Kelvin of this segment
        cmp     d3,d0
        bge     2f
        add     8,a3
        bra     1b
2:      movhu   (2,a3),d3
        sub     d3,d2                   # d2 = distance from the segment's anchor
        movbu   (6,a3),d3               # d3 = length of the segment
        movbu   (4,a3),d0
        movbu   (5,a3),d1
        mov     a2,a3
        add     d0,a3                   # a3 = cooler (higher Kelvin) pair
        add     d1,a2                   # a2 = warmer (lower Kelvin) pair

        movhu   (a2),d0                 # red
        movhu   (a3),d1
        sub     d1,d0
        mul     d2,d0
        ext     d0
        div     d3,d0
        movhu   (a2),d1
        add     d1,d0
        cmp     0,d0
        bge     3f
        clr     d0
3:      movhu   d0,(a0)

        movhu   (2,a2),d0               # blue
        movhu   (2,a3),d1
        sub     d1,d0
        mul     d2,d0
        ext     d0
        div     d3,d0
        movhu   (2,a2),d1
        add     d1,d0
        cmp     0,d0
        bge     4f
        clr     d0
4:      movhu   d0,(a1)

        mov     (0,sp),d0
        cmp     2000,d0
        bge     9f

# Below 2000 K: red = r * c / (c + step * x)
#   r = red at 2000 K, step = red change over the 54-wide warmest segment,
#   c = 54 * r, x = distance below 2000 K in the same units (0 to 500)
        movhu   (a3),d3
        movhu   (a2),d0
        sub     d0,d3                   # d3 = step
        ble     9f                      # no fall towards red: keep the line
        mov     -143,d0                 # 2000 K lies 143 past the 357 anchor
        mul     d3,d0
        ext     d0
        mov     54,d1
        div     d1,d0
        movhu   (a2),d1
        add     d1,d0                   # d0 = r
        ble     9f                      # already zero at 2000 K: as original
        add     -143,d2                 # d2 = x
        mul     d3,d2                   # d2 = step * x
        mov     54,d1
        mul     d0,d1                   # d1 = c
        add     d1,d2                   # d2 = c + step * x
        mul     d1,d0                   # mdr:d0 = r * c
        div     d2,d0
        cmp     0,d0
        bne     5f
        mov     1,d0
5:      movhu   d0,(a0)
9:      add     4,sp
        ret     [d2,d3,a2,a3],16

# lowest Kelvin, anchor (1000000 / K), cooler pair, warmer pair, length, unused
        .balign 2
segments:
        .macro  seg k,m,hi,lo,n
        .short  \k, \m
        .byte   \hi, \lo, \n, 0
        .endm
        seg     6000, 166, 88, 72, 33
        seg     5300, 188, 72, 64, 22
        seg     4800, 208, 64, 56, 20
        seg     4300, 232, 56, 40, 24
        seg     3900, 256, 40, 24, 24
        seg     3600, 277, 24, 16, 21
        seg     3300, 303, 16, 8, 26
        seg     0, 357, 8, 0, 54
