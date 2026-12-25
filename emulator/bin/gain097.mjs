// Runs the white balance gain routine of two E-M5 files for every Kelvin value and compares them.
//   node bin/gain097.mjs OFFICIAL.BIN BUILD.BIN      (from om-emu's emu/ folder)
import { fork } from 'node:child_process';
const FN = 0x7E657781, STUB = 0x60300000, TABLE = 0x60301000, OUT = 0x60302000;
const anchors = [2800, 3300, 3600, 3900, 4000, 4300, 4500, 4800, 5300, 6000, 6600, 7500];
const cal = (red, blue) => anchors.map((k) => [red(1e6 / k), blue(1e6 / k)].map((v) => Math.max(0, Math.min(65535, Math.round(v)))));
const line = (a, b) => (m) => 256 * (a + b * m);
// The first is close to published E-M5 values (red 1.31 at 3000 K, 2.10 at 5300 K); the rest are stress cases
// ('weak red' and 'empty' give zero red at 2000 K in the original too).
const TABLES = {
  'like an E-M5': cal(line(3.13, -0.00545), line(-0.05, 0.0099)),
  'weak red': cal(line(2.5, -0.0055), line(0.5, 0.0099)), 'strong red': cal(line(3.4, -0.0030), line(0, 0.007)),
  'fine units': cal((m) => 16 * line(3.13, -0.00545)(m), (m) => 16 * line(-0.05, 0.0099)(m)),
  flat: cal(() => 256, () => 256), empty: cal(() => 0, () => 0), reversed: cal(line(0.2, 0.004), line(3, -0.004)),
};
if (process.argv[2] === 'one') {
  process.env.OM_EMU_MODEL = 'E101';
  const host = await import('../host/boot.mjs'), { createE097 } = await import('../src/boot/e097.mjs');
  const { R, PC, SP, step } = await import('../src/core/cpu.mjs');
  const fw = host.readBin(process.argv[3]), e = createE097({ rom: fw.rom, blocks: fw.blocks });
  e.wr(FN, fw.rom.subarray(FN - 0x7E421020, FN - 0x7E421020 + 316));
  const d = (FN - STUB) >>> 0; e.wr(STUB, [0xdd, d & 255, d >>> 8 & 255, d >>> 16 & 255, d >>> 24, 0xf0, 16]);
  const out = {};
  for (const [name, t] of Object.entries(TABLES)) {
    e.wr(TABLE, new Uint8Array(256)); t.forEach(([r, b], i) => { e.w16(TABLE + 8 * i, r); e.w16(TABLE + 8 * i + 2, b); });
    out[name] = [];
    for (let k = 1000; k <= 14000; k += 1) {
      R[0] = k; R[1] = TABLE; R[4] = OUT; R[5] = OUT + 2; R[2] = 0x1111; R[3] = 0x2222; R[6] = 0x3333; R[7] = 0x4444; R[SP] = 0x60310000; R[PC] = STUB;
      let n = 0; while ((R[PC] >>> 0) !== STUB + 7) { step(); if (++n > 400) throw new Error(`no return at ${k} K, pc ${(R[PC] >>> 0).toString(16)}`); }
      if (R[2] !== 0x1111 || R[3] !== 0x2222 || R[6] !== 0x3333 || R[7] !== 0x4444 || (R[SP] >>> 0) !== 0x60310000 || (R[4] >>> 0) !== OUT || (R[5] >>> 0) !== OUT + 2) throw new Error(`registers not restored at ${k} K`);
      out[name].push([e.r16(OUT), e.r16(OUT + 2)]);
    }
  }
  process.send(out, () => process.exit(0));
} else {
  const get = (f) => new Promise((ok, no) => { const c = fork(process.argv[1], ['one', f]); c.on('message', ok); c.on('exit', (x) => x && no(new Error('run failed'))); });
  const [a, b] = await Promise.all([get(process.argv[2]), get(process.argv[3])]);
  let bad = 0;     // red may be zero only where the original's is already zero at 2000 K
  for (const name of Object.keys(TABLES)) {
    const A = a[name], B = b[name], at = (t, k) => t[k - 1000];
    let diff = 0, blue = 0, zero = 0, rise = 0, first = null;
    for (let k = 1000; k <= 14000; k++) {
      if (k >= 2000 && String(at(A, k)) !== String(at(B, k))) diff++;
      if (at(A, k)[1] !== at(B, k)[1]) blue++;
      if (at(A, k)[0] === 0) first = k;
      if (at(B, k)[0] === 0) zero++;
      if (k < 2000 && at(B, k)[0] > at(B, k + 1)[0] && name !== 'reversed') rise++;
    }
    const fail = diff || blue || rise || (zero && at(A, 2000)[0] !== 0); if (fail) bad++;
    console.log(`${fail ? 'FAIL' : 'ok  '} ${name}: 2000 K and up differ ${diff}, blue differs ${blue}, red zero: original up to ${first ?? '-'} K, build ${zero} values`);
    console.log('     red ' + [1000, 1200, 1400, 1600, 1800, 1999, 2000, 2800].map((k) => `${k}K ${at(A, k)[0]}>${at(B, k)[0]}`).join('  ') + '  blue ' + at(B, 1000)[1]);
  }
  process.exit(bad ? 1 : 0);
}
