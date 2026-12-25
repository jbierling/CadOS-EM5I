# The camera's own line on the firmware page: "CadOS 0.1.0" in place of "Body 2.3".
# Both are called from the firmware page (segment 3), which is loaded after this code.
# Assembled bytes are in tools/cados_version.py. Only the page changes, not the version tag.

.equ BODY, 1626                 # text number of "Body" on that page

    .section .text
V_LABEL:                        # d0 = text number, a0 = label
    cmp BODY,d0
    beq 1f
    call s_7ee21c66,[d2,a2,a3],16   # stock: show text by number
    ret [],12
1:  mov V_NAME,a1
    call s_7ee2236a,[d2,d3,a2,a3],24 # stock: show this text
    ret [],12

V_VALUE:                        # d3 = line, a0 = value, a1 = its text
    cmp 0,d3
    bne 2f
    mov V_NUMBER,a1
2:  call s_7ee2236a,[d2,d3,a2,a3],24
    ret [],12
    .balign 4
V_NAME:
