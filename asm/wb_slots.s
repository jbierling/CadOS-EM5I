# Icons and names for one-touch white balance 3 and 4, E-M5 (E097) firmware 2.3.
#
# Two small lookups of the screen code are replaced by jumps to this file. Each
# does what the original did, and answers a few new numbers from the tables that
# tools/wb_slots.py writes after this code. Both run after a normal start only.
#
# New picture numbers: 0x7003 0x7004 large, 0x7013 0x7014 medium,
#                      0x7023 0x7024 small, 0x7033 0x7034 large without shading,
#                      0x7043 0x7044 for the menus
# New text numbers:    0x7003 0x7004 names, 0x7013 0x7014 fine tuning titles,
#                      0x7023 0x7024 short names for the value column of a menu

        .equ    PICTURES, 0x602ba00c    # RAM: address of the picture list
        .equ    TEXTS, 0x602b9e10       # RAM: address of the text list, one per language slot
        .globl  CHANGED, TITLE_END, SETTINGS, READ_END, WRITE_END
        .globl  LANGUAGE                # 0x7EDF31B5, returns the language slot (set by the linker)

        .text
        .globl  _start, picture, text

# Replaces 0x7EDF3161. In: d0 = picture number. Out: a0 = address of its list entry.
_start:
picture:
        mov     d0,d1
        exthu   d1
        cmp     0,d1
        beq     3f
        mov     0x7003,a0
        cmp     a0,d1
        bcs     2f
        mov     0x7044,a0
        cmp     a0,d1
        bhi     2f
        mov     picture_list,a0
        mov     d1,d0
        and     7,d0
        add     -3,d0                   # 0 for slot 3, 1 for slot 4
        lsr     4,d1
        and     7,d1
        add     d1,d1
        add     d1,d0                   # two entries for each size
        asl2    d0
        add     d0,a0
        retf    [],0
2:      mov     (PICTURES),a0
        exthu   d0
        asl2    d0
        add     d0,a0
        retf    [],0
3:      mov     0,a0
        retf    [],0

# Replaces 0x7EDF319E. In: d0 = text number. Out: a0 = address of the text.
# The caller's "call" saves d2; "ret" restores it.
text:
        mov     d0,d2
        call    LANGUAGE,[],0
        extbu   d0
        asl2    d0
        mov     TEXTS,a0
        mov     (d0,a0),a0              # a0 = text list of this language
        exthu   d2
        mov     0x7003,d0
        cmp     d0,d2
        bcs     5f
        mov     0x7024,d0
        cmp     d0,d2
        bhi     5f
        mov     (0xc7*4,a0),a0          # the stock name of slot 1
        movhu   (a0),d0
        mov     text_list,a0
        cmp     0x40,d0                 # "@": a language that uses the drawn symbol
        beq     4f
        add     32,a0                   # Japanese
4:      mov     d2,d0
        and     7,d2
        add     -3,d2
        asl2    d2
        add     d2,a0
        lsr     1,d0
        and     24,d0                   # 8 for the fine tuning titles, 16 for the short names
        add     d0,a0
        mov     (a0),a0
        ret     [d2],8
5:      asl2    d2
        mov     (d2,a0),a0
        ret     [d2],8

# Fine tuning page. The firmware picks code by white balance number for three
# jobs; these do the same for slots 3 and 4. (jump tables 0x7EFF5F50, 0x7EFFD1F8,
# 0x7EFFD244; a0-a3 and d2 as the code for slots 1 and 2 finds them)
        .macro  title_code, title, amber, green
        mov     \title,d2
        mov     a2,a0
        mov     \amber,d0
        clr     d1
        call    CHANGED,[d2],20
        clr     d1
        cmp     d1,d0
        beq     1f
        mov     1,d1
1:      mov     d1,(168,a2)
        mov     a2,a0
        mov     \green,d0
        clr     d1
        call    CHANGED,[d2],20
        clr     d1
        cmp     d1,d0
        beq     2f
        mov     1,d1
2:      jmp     TITLE_END
        .endm

        .macro  read_code, amber, green
        call    SETTINGS,[],4
        mov     (a0),a2
        mov     sp,a1
        mov     (4,a2),a2
        mov     a1,d2
        add     4,d2
        mov     d2,a1
        mov     \amber,d0
        calls   (a2)
        mov     (4,sp),d0
        movbu   d0,(a3)
        call    SETTINGS,[],4
        mov     \green,d0
        jmp     READ_END
        .endm

        .macro  write_code, amber, green
        movbu   (a3),d2
        call    SETTINGS,[],4
        mov     (a0),a2
        extb    d2
        mov     (a2),a2
        mov     d2,a1
        mov     \amber,d0
        clr     d1
        calls   (a2)
        movbu   (1,a3),d2
        call    SETTINGS,[],4
        extb    d2
        mov     \green,d0
        jmp     WRITE_END
        .endm

title3: title_code 0x7013,0x144,0x148
title4: title_code 0x7014,0x145,0x149
read3:  read_code 0x144,0x148
read4:  read_code 0x145,0x149
write3: write_code 0x144,0x148
write4: write_code 0x145,0x149

# "All": the end of the code that gives every white balance the same values.
# a3 = address of amber, d3 = address of green
        .macro  put, from, number
        movbu   (\from),d2
        call    SETTINGS,[],4
        mov     (a0),a2
        extb    d2
        mov     (a2),a2
        mov     d2,a1
        mov     \number,d0
        clr     d1
        calls   (a2)
        .endm

all:    mov     0x147,d0                # the last one of the original
        clr     d1
        calls   (a2)
        put     a3,0x144
        put     a3,0x145
        mov     d3,a3
        put     a3,0x148
        put     a3,0x149
        ret     [d2,d3,a2,a3],20

        .balign 4
picture_list:                           # filled in by tools/wb_slots.py: 10 + 16 words
        .equ    text_list, picture_list + 40
