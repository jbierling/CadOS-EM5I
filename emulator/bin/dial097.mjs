// Starts the firmware, then turns the Kelvin setting through its whole list with the firmware's own next / previous
// routines (setting 162), the way the dial does.
//   node bin/dial097.mjs FILE.BIN      (from om-emu's emu/ folder)
process.env.OM_EMU_MODEL = 'E101';
const host = await import('../host/boot.mjs'), { createE097 } = await import('../src/boot/e097.mjs');
const { R, PC, SP, PSW, step } = await import('../src/core/cpu.mjs');
const fw = host.readBin(process.argv[2]), e = createE097({ rom: fw.rom, blocks: fw.blocks });
e.run({ maxLabMs: 300, maxMs: 40000 });
const STUB = 0x60001000, VALUE = 0x60001100, STACK = 0x60003F00, keep = [...R];
const call = (fn, k) => {
  const d = (fn - STUB) >>> 0; e.wr(STUB, [0xdd, d & 255, d >>> 8 & 255, d >>> 16 & 255, d >>> 24, 0x80 | 0x20, 24]);
  e.w16(VALUE, k); R[0] = 162; R[1] = 0; R[4] = VALUE; R[SP] = STACK; R[PC] = STUB; R[PSW] = 0;   // interrupts off
  e.w8(STACK + 4, 0);                                                                            // do not wrap round
  let n = 0; while ((R[PC] >>> 0) !== STUB + 7) { step(); if (++n > 20000) throw new Error('no return, pc ' + (R[PC] >>> 0).toString(16)); }
  return R[0] & 0xffff;
};
const saved = e.rd(0x60001000, 0x3000).slice();
const walk = (fn, from) => { const out = [from]; for (let i = 0; i < 100; i++) { const v = call(fn, out.at(-1)); if (v === out.at(-1) || out.includes(v)) { out.push('stops at ' + v); break; } out.push(v); } return out; };
for (const [name, fn] of [['routine 0x7E7D2010', 0x7E7D2010], ['routine 0x7E7D204B', 0x7E7D204B]]) for (const from of [5400]) console.log(name, walk(fn, from).join(' '));
for (const k of [1000, 1100, 2000, 2050]) console.log(`from ${k}: ${call(0x7E7D2010, k)} and ${call(0x7E7D204B, k)}`);
e.wr(0x60001000, saved); R.set(keep);
