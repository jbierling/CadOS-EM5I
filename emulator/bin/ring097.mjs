// Checks the Panasonic aperture ring of an E-M5 build against the official file. The emulator has no lens: the
// lens tables and answers are written by hand in the format that the firmware's own reader takes apart.
//   node bin/ring097.mjs OFFICIAL.BIN BUILD.BIN ring.json      (from om-emu's emu/ folder)
process.env.OM_EMU_MODEL = 'E101';
const fs = await import('node:fs');
const host = await import('../host/boot.mjs'), { createE097 } = await import('../src/boot/e097.mjs');
const { R, PC, SP, PSW, step } = await import('../src/core/cpu.mjs');
const BASE = 0x7E421020, main = (f) => f.blocks.find((b) => b.block.flags === 0x0100).data;
const [, , official, build, json] = process.argv, S = JSON.parse(fs.readFileSync(json)).symbols;
const stock = Buffer.from(main(host.readBin(official))), fw = host.readBin(build), made = Buffer.from(main(fw));
const e = createE097({ rom: fw.rom, blocks: fw.blocks });
const r = e.run({ maxLabMs: 1500, maxMs: 60000 }); if (r.why !== 'labtime') throw new Error('stopped: ' + r.why);
let good = 0, bad = 0; const ok = (c, name, more = '') => { if (c) good++; else if (++bad < 25) console.log('FAIL', name, more); };
const hex = (v) => (v >>> 0).toString(16), T = 0x60300000, STACK = 0x60308000, MSG = 0x60301000, REQ = 0x60301100, BUF = 0x60302000, HEAP = 0x60303000;
const GET = 0x7E44ED1C, SITES = [[0x7E60D05F, 8], [0x7E602554, 6], [0x7E663742, 7], [0x7E664194, 7], [0x7E778CCA, 6], [0x7E778CEE, 6], [0x7E778D0E, 6]];
const use = (img) => { for (const [a, n] of SITES) e.wr(a, img.subarray(a - BASE, a - BASE + n)); };
const ring = () => e.r16(S.RING), setRing = (v, on = 0) => { e.w16(S.RING, v); e.w8(S.ACTIVE, on); };
ok(ring() === 0x8000 && e.r8(S.ACTIVE) === 0, 'after a normal start: no ring, not active');
let quiet = false; const intercept = {};                                                  // address -> [frame size, function]
function call(fn, set, regs, size, stop) {
  const d = (fn - T) >>> 0; e.wr(T, [0xdd, d & 255, d >>> 8 & 255, d >>> 16 & 255, d >>> 24, regs, size]);
  const keep = { 2: 0x2222, 3: 0x3333, 6: 0x6666, 7: 0x7777 };
  for (const i in keep) R[i] = keep[i]; for (const i in set) R[i] = set[i];
  const was = [2, 3, 6, 7].map((i) => R[i]); R[SP] = STACK; R[PC] = T; R[PSW] = 0;
  for (let n = 0; (R[PC] >>> 0) !== T + 7 && (R[PC] >>> 0) !== stop; n++) {
    if (n > 200000) throw new Error('lost at ' + hex(R[PC])); const x = intercept[R[PC] >>> 0];
    if (x) { const at = (R[SP] >>> 0) + x[0], g = x[1](); [...(x[2] || [])].forEach((q, i) => { R[q] = e.r32(at - 4 - 4 * i); }); R[1] = R[5] = 0xBAD; R[0] = g?.d0 ?? 0xBAD0; R[4] = g?.a0 ?? 0xBAD4; R[SP] = at; R[PC] = e.r32(at); continue; }
    try { step(); } catch (x) { if (!quiet) console.log('fault', JSON.stringify(x), 'pc', hex(R[PC]), 'in', hex(fn), JSON.stringify(set), [...R].slice(0, 9).map(hex).join()); throw new Error('fault'); }
  }
  if (!stop) ok((R[SP] >>> 0) === STACK && [2, 3, 6, 7].every((q, i) => R[q] === was[i]), 'stack and saved registers after ' + hex(fn), [2, 3, 6, 7].map((q) => hex(R[q])).join());
  return R[0] >>> 0;
}
// ---- which lens is on: present, maker word, feature word
const lensOn = (there, maker, features) => { e.w16(1615872858, there); e.w16(1615883672, maker); e.w32(0x605045E8, features); };
const PANA = [1, 2, 0x80], LENSES = { panasonicRing: PANA, panasonicNoRing: [1, 2, 0x100], olympusBit: [1, 0, 0x80], olympusOdd: [1, 2826, 0x80], none: [0, 2, 0x80] };
for (const [n, l] of Object.entries(LENSES)) {
  lensOn(...l); const p = call(0x7E600F39, { 0: 0 }, 0, 0); call(0x7E5FE8B0, { 0: 0 }, 0x80, 8); const there = R[4] !== 0;
  ok(p === (n.startsWith('pana') || n === 'none' ? 1 : 0) && there === (n !== 'none'), 'the firmware sees this lens as ' + n, p + ' ' + there);
}
// ---- 1. step numbers
const V = [-32768, -300, -1, 32767]; for (let v = 0; v < 3000; v++) V.push(v);
const near = (v, k) => { if (v < 0) return 0; let n = 0; while (v * k > 256 * n + 125) n++; return n + 1; };
for (const [fn, k] of [[0x7E778CCA, 3], [0x7E778CEE, 2], [0x7E778D0E, 1]]) {
  use(stock); const a = V.map((v) => call(fn, { 0: v & 0xffff }, 0xC0, 8) & 0xffff);
  use(made); setRing(0x500, 0); const b = V.map((v) => call(fn, { 0: v & 0xffff }, 0xC0, 8) & 0xffff);
  setRing(0x500, 1); const c = V.map((v) => call(fn, { 0: v & 0xffff }, 0xC0, 8) & 0xffff);
  ok(a.every((x, i) => x === b[i]), 'steps without the ring as the original, 1/' + k, V[a.findIndex((x, i) => x !== b[i])]);
  ok(V.every((v, i) => v === 32767 || c[i] === near(v, k)), 'nearest step with the ring, 1/' + k);
}
setRing(0x8000);
// ---- 2. requests: the whole request routine, for every kind of request
const packet = () => [...e.rd(MSG, 40)].join(); let sent;
intercept[0x7E612463] = [16, () => ({ a0: R[0] === 40 ? MSG : HEAP }), [2, 3, 6]]; intercept[0x7E61369C] = [16, () => { sent = packet(); }, [2, 6]];
intercept[0x7E60D08B] = [36, () => { sent = 'refused ' + packet(); }, [2, 3, 6, 7]];
const ask = (img, kind, mask) => { use(img); e.wr(MSG, new Uint8Array(64)); e.wr(REQ, new Uint8Array(64)); e.w32(MSG + 0x80 + 16, REQ); e.w16(REQ, kind); e.w16(REQ + 2, mask); sent = ''; call(0x7E60CD6B, { 4: MSG + 0x80 }, 0xF0, 40); return sent; };
let asks = 0;
for (const [n, l] of Object.entries(LENSES)) for (let kind = 0; kind < 100; kind++) { if (kind === 5) continue; for (const mask of [0x0200, 0x0E01, 0x0002]) {
  lensOn(...l); const a = ask(stock, kind, mask); setRing(0x333); const b = ask(made, kind, mask);
  const poll = [69, 81, 84].includes(kind), want = a.split(',').map(Number);
  if (poll && n === 'panasonicRing') { want[17] |= 1; asks++; ok(a.split(',')[14] === (kind === 84 ? '129' : '193'), 'kind ' + kind + ' is a state request'); }
  ok(b === (a.startsWith('ref') ? a : want.join()), `request ${kind} mask ${hex(mask)} ${n}`, a + ' / ' + b); ok(ring() === (poll && n !== 'panasonicRing' ? 0x8000 : 0x333), 'ring value after request ' + kind + ' ' + n, hex(ring()));
} }
for (const k of Object.keys(intercept)) delete intercept[k];
// ---- 3. answers: the firmware's own dispatcher and reader, official without the ring and build with it
const STRUCT = 0x605043BC, WORDS = 0x6050667C; let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n, bytes = (n) => Array.from({ length: n }, () => rnd(256));
const KIND = { 69: 0, 81: 2, 84: 6 };
function answer(img, kind, count, flags, data) {
  use(img); e.wr(STRUCT, new Uint8Array(560 - 12)); e.w32(STRUCT + 552, 0); e.wr(BUF, new Uint8Array(256)); e.wr(BUF, data); e.wr(MSG, new Uint8Array(64)); e.wr(REQ, new Uint8Array(64));
  e.w32(MSG, REQ + 0x40); e.w32(REQ + 0x40 + 16, REQ); e.w16(REQ, kind); e.w8(MSG + 16, count); e.w8(MSG + 17, flags); e.w16(MSG + 20, data.length); e.w32(MSG + 24, BUF); e.w16(0x60506D6C, 1);
  e.wr(1615881928, new Uint8Array(68)); call(0x7E60D08B, { 0: 0, 4: MSG }, 0xF0, 36, 0x7E60D309);
  const res = R[0] & 0xffff, s = [...e.rd(STRUCT, 556)]; s.splice(548, 4, 0, 0, 0, 0); return res + ':' + s.join() + ':' + [...e.rd(1615881928, 68)].join();   // 548: the time
}
let reads = 0;
for (const kind of [69, 81, 84]) for (const count of [0, 1, 2, 3, 8]) for (const f of [0, 2, 4, 8, 14]) for (const words of kind === 81 ? [0, 1, 3] : [0]) {
  lensOn(...PANA); e.w8(WORDS, words); e.w8(0x60506684, 0);
  const head = bytes(12), tail = [...bytes((f & 2 ? 16 : 0) + 2 * Math.max(count, 1) + (f & 8 ? 4 : 0) + (kind === 84 ? 2 : 0) + 4 * words)];
  const plain = answer(stock, kind, count, f, [...head, ...tail]), av = [0x8000, 0, 0x155, 0x500, 0xA00][rnd(5)];
  setRing(0x777); ok(answer(made, kind, count, f, [...head, ...tail]) === plain && ring() === 0x777, `plain answer ${kind} ${count} ${f}`);
  setRing(0x777); const got = answer(made, kind, count, f | 1, [...head, av & 255, av >> 8, ...tail]); reads++;
  ok(got === plain && ring() === av, `answer with the ring ${kind} ${count} ${f} ${words}`, hex(ring()) + ' ' + hex(av) + ' ' + got.slice(0, 80) + ' / ' + plain.slice(0, 80));
  setRing(0x777); ok(answer(made, kind, count, f | 1, [...head, ...tail]) === plain && ring() === 0x8000, `answer without the asked value ${kind} ${count} ${f} ${words}`, hex(ring()));
}
// ---- 4. the aperture that the exposure code gets
let mode = 0, log = [];
intercept[GET] = [12, () => { const id = R[0] & 0xffff; log.push(id); return { d0: id === 32970 ? 0x2A0 : id === 17665 ? 0 : id === 49169 ? mode : 0 }; }, [2, 3]];
for (const site of [0x7E663742, 0x7E664194]) for (const [n, l] of Object.entries(LENSES)) for (const v of [0x8000, 0, 0x155, 0x500, 0xFFFF]) for (mode = 0; mode < 200; mode++) {
  use(made); lensOn(...l); setRing(v, 1); const [, c1, c2, c3, c4] = e.rd(site, 5), fn = (site + (c1 | c2 << 8 | c3 << 16 | c4 << 24)) >>> 0;
  const got = call(fn, { 0: 32970, 1: 0, 4: 0 }, 0xC0, 12) & 0xffff, on = v < 0x8000 && (mode === 4 || mode === 6) && n === 'panasonicRing';
  ok(got === (on ? v : 0x2A0) && e.r8(S.ACTIVE) === (on ? 1 : 0), `aperture ${hex(site)} ${n} ${hex(v)} mode ${mode}`, hex(got));
}
delete intercept[GET];
// ---- 5. which exposure program is A and which is M: the firmware's own tables
const SETTING = 0x7E753A0C, tag = (n) => call(0x7E753B36, { 0: n }, 0xB0, 16) & 0xffff;
const at = []; quiet = true; for (let n = 0; n < 700; n++) { try { if (tag(n) === 49169) at.push(n); } catch { /* a setting without a tag */ } } quiet = false; console.log('settings with the program tag:', at.join());
for (const n of at) for (const v of [3, 4, 5, 6]) { call(0x7E753A5E, { 0: n, 1: v }, 0xE0, 20); const p = call(0x7E664E37, {}, 0, 4); console.log(`setting ${n} = ${v}: program ${p}`); }
setRing(0x8000);
console.log(`${asks} state requests, ${reads} answers; ${good} checks passed, ${bad} failed (emulator-only)`); process.exit(bad ? 1 : 0);
