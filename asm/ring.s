# Panasonic aperture ring for the Olympus E-M5 (E097, firmware 2.3).
#
# The idea, the request bit and the place of the ring's value in the lens data come from
# Caduceus-EM10II's feature_panapring (Apache 2.0, see NOTICE). Every address here was
# found again on the E-M5.
#
# The camera asks the lens for its state all the time. Bit 0 of the request adds two bytes
# to the answer: the ring's aperture value (256 = 1 EV), or 0x8000 when the ring is at A.
# The E-M5 never asks for them. This code asks, reads them, and uses them in A and M.
#
# All of it replaces the help text of the "lens" debug command (0x7E603D18, 393 bytes),
# which only that debug command calls. It is loaded together with the lens code.
#
# A symbol s_XXXXXXXX is the stock address XXXXXXXX (asm/build_ring.sh defines them).

.equ UNCACHED, 0x40000000
.equ NO_RING, 0x8000
.equ LENS_FEATURES, 0x605045e8  # first byte, bit 7: the lens has an aperture ring
.equ LENS_WORDS, 0x6050667c     # u8: number of extra words in one kind of answer
.equ MODE_A, 4                  # exposure program, as 0x7E664E37 gives it (custom modes too)
.equ MODE_M, 6

.section .text,"ax"             # 0x7E603D18
    ret [],4                    # the debug command's help: nothing

    .org 8, 0xcb                # 0x7E603D20: a cache line of its own
RING:   .hword NO_RING          # last value of the ring
ACTIVE: .byte 0                 # 1 = the ring sets the aperture now
    .org 40, 0

has_ring:                       # call has_ring,[],4: d0 = 1 for a Panasonic lens with a ring
    clr d0
    call s_7e5fe8b0,[d2],8      # is a lens there?
    cmp 0,a0
    beq 1f
    movbu (LENS_FEATURES),d0
    btst 0x80,d0
    beq 1f
    clr d0
    call s_7e600f39,[],0        # 1 = Panasonic
    ret [],4
1:  clr d0
    ret [],4

T_ASK:                          # a request to the lens is ready; (12,sp) = its kind, (8,sp) = its flags
    mov (12,sp),a0
    movhu (a0),d0
    cmp 69,d0                   # the three kinds that ask for the lens state
    beq 1f
    cmp 81,d0
    beq 1f
    cmp 84,d0
    bne 3f
1:  call has_ring,[],4
    cmp 0,d0
    beq 2f
    mov (8,sp),a0
    movbu (a0),d0
    or 1,d0
    movbu d0,(a0)
    bra 3f
2:  mov NO_RING,d0
    movhu d0,(RING + UNCACHED)
3:  mov 8192,d0
    call s_7e612463,[d2,d3,a2],16
    jmp s_7e60d067

T_ANSWER:                       # lens data: a2 = after the first 12 bytes, d3 = flags of the request
    extbu d3
    btst 1,d3
    beq 9f
    movbu (21,sp),d1            # how long the answer must be with the ring's value in it
    cmp 0,d1
    bne 1f
    inc d1
1:  add d1,d1
    add 14,d1
    btst 2,d3
    beq 2f
    add 16,d1
2:  btst 8,d3
    beq 3f
    add 4,d1
3:  mov (16,sp),d0
    and 6,d0
    cmp 6,d0
    bne 4f
    add 2,d1
4:  cmp 2,d0
    bne 5f
    movbu (LENS_WORDS),d0
    asl2 d0
    add d0,d1
5:  mov (44,sp),a0              # the message, in the caller's frame
    movhu (20,a0),d0            # length that came in
    cmp d1,d0
    bcs 6f
    mov a2,a0
    call s_7e5e9825,[],0        # 16-bit value
    add 2,a2
    bra 7f
6:  mov NO_RING,d0              # too short: the lens left the value out
7:  movhu d0,(RING + UNCACHED)
9:  mov d3,(12,sp)
    btst 2,d3
    jmp s_7e60255a

T_APERTURE:                     # in place of the property getter, for the set aperture value
    call s_7e44ed1c,[d2,d3],12
    mov d0,d2
    clr d3
    movhu (RING + UNCACHED),d0
    exth d0
    cmp 0,d0
    blt 2f                      # at A, or no ring
    call s_7e664e37,[],4
    cmp MODE_A,d0
    beq 1f
    cmp MODE_M,d0
    bne 2f
1:  call has_ring,[],4
    cmp 0,d0
    beq 2f
    movhu (RING + UNCACHED),d0
    exth d0
    cmp 0,d0
    blt 2f
    mov d0,d2
    mov 1,d3
2:  movbu d3,(ACTIVE + UNCACHED)
    mov d2,d0
    ret [d2,d3],12

# Aperture value to the number of a 1/3, 1/2 or 1 EV step, for the F-number shown and saved.
# The camera goes up one step only from 250/256 of the way; the ring's values need the
# nearest step (125/256). Same results as the original while no ring sets the aperture.
T_THIRD:
    mov 3,d1
    bra 1f
T_HALF:
    mov 2,d1
    bra 1f
T_FULL:
    mov 1,d1
1:  exth d0
    cmp 0,d0
    blt 3f
    mul d1,d0
    mov 256+255-250,d3
    movbu (ACTIVE + UNCACHED),d2
    cmp 1,d2
    bne 2f
    mov 256+255-125,d3
2:  add d3,d0
    lsr 8,d0
    ret [d2,d3],8               # not retf: mul changes mdr
3:  clr d0
    ret [d2,d3],8
END:
