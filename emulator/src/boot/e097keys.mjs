// The E-M5's keys as its body presents them to UI_IN (D: the group table 0x7e8517b8). Most buttons sit on the sub-CPU,
// which reports them as a 32-bit mask, pressed = 0: sample group 4, four bytes, key ids at 0x7e851314 (bit n = entry n).
// OK (key 4) is bit 3 of the key interrupt unit (group 1, key ids at 0x7e8512b0: PLAY?, half press, 0x1506, OK); its
// handler 0x7e5ee973 reads the levels (0x7e454b10) and the changed bits (0x7e454b62), which are answered here. A press goes in at the driver's receive callback, not through the
// sub-CPU link itself, which is not modelled.
export const SUB = { K0B: 0, DOWN: 1, K87: 2, RIGHT: 8, MENU: 9, LEFT: 10, K84: 16, UP: 17, INFO: 18 };
const IDLE = 0xFFFFFFFF;
let n = 0;
// (the driver's own receive callback 0x7e5eec37, a0 = the four bytes, which it changes in place; it is
// reached by `call ...,[],4`, so through a pad in lab low RAM)
const send = (e, m) => {
  const data = 0x00011400 + 8 * (n++ & 31);
  e.wr(data, [m & 255, (m >>> 8) & 255, (m >>> 16) & 255, (m >>> 24) & 255]);
  const pad = 0x00011100, d = 0x7E5EEC37 - (pad + 3);   // add -4,sp; call 0x7e5eec37,[],4; ret [],4
  e.wr(pad, [0xF8, 0xFE, 0xFC, 0xDD, d & 255, (d >>> 8) & 255, (d >>> 16) & 255, (d >>> 24) & 255, 0x00, 0x04, 0xDF, 0x00, 0x04]);
  e.post(pad, data, 0);
};
export const UNIT = { K0C: 0, S1: 1, K1506: 2, OK: 3 };
const unit = (e, bit, down) => {
  if (!e.hooks.has(0x7E454B10)) {
    e.keyUnit = { level: e.r8(0x60501F59), changed: 0 };
    e.hook(0x7E454B10, 'S-KEYUNIT', () => e.ret(e.keyUnit.level));
    e.hook(0x7E454B62, 'S-KEYUNIT', () => { const c = e.keyUnit.changed; e.keyUnit.changed = 0; e.ret(c); });
  }
  const k = e.keyUnit; k.level = down ? k.level & ~(1 << bit) : k.level | (1 << bit); k.changed = 1 << bit;
  e.post(0x7E5EE973, 0, 0);
};
export function press(e, name) { if (name in UNIT) unit(e, UNIT[name], true); else send(e, (IDLE & ~(1 << SUB[name])) >>> 0); }
export function release(e, name) { if (name in UNIT) unit(e, UNIT[name], false); else send(e, IDLE); }
