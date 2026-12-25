// Checks the 3x magnify level of an E-M5 build against the official file. There is no live picture in the emulator.
//   node bin/level097.mjs OFFICIAL.BIN BUILD.BIN      (from om-emu's emu/ folder)
process.env.OM_EMU_MODEL = 'E101';
const host = await import('../host/boot.mjs');
const { createE097 } = await import('../src/boot/e097.mjs');
const { R, PC, SP, step } = await import('../src/core/cpu.mjs');
const BASE = 0x7E421020, main = (f) => f.blocks.find((b) => b.block.flags === 0x0100).data;
const [, , official, build] = process.argv;
const stock = Buffer.from(main(host.readBin(official))), fw = host.readBin(build), made = Buffer.from(main(fw));
const e = createE097({ rom: fw.rom, blocks: fw.blocks });
const r = e.run({ maxLabMs: 1500, maxMs: 60000 }); if (r.why !== 'labtime') throw new Error('stopped: ' + r.why);
let bad = 0, good = 0;
const ok = (c, name, more = '') => { if (c) good++; else { bad++; console.log('FAIL', name, more); } };
const hex = (v) => (v >>> 0).toString(16);
const STUB = 0x60300000, DATA = 0x60301000, STACK = 0x60308000, GET = 0x7E44ED1C;
const wide = 0x7E655720 + 10, struct = 0x605B5A28;
const put = (at, n, img) => e.wr(at, img.subarray(at - BASE, at - BASE + n));
let level = 500, asked = [];
function go(until) {
  for (let n = 0; !until.has(R[PC] >>> 0); n++) {
    if (n > 20000) throw new Error('lost at ' + hex(R[PC]));
    if ((R[PC] >>> 0) === GET) {                    // answer the question about the level, then return as its `ret [d2,d3],12` does
      asked.push([R[0] & 0xffff, R[1], R[4]].join()); const sp = (R[SP] >>> 0) + 12;
      ok(e.r32(sp) >= BASE, 'the getter is entered through a call'); R[0] = level; R[1] = 0xBAD1; R[4] = 0xBAD2; R[5] = 0xBAD3; R[SP] = sp; R[PC] = e.r32(sp); continue;
    }
    step();
  }
  return R[PC] >>> 0;
}
function call(fn, set, regs = 0, size = 0) {
  const d = (fn - STUB) >>> 0; e.wr(STUB, [0xdd, d & 255, d >>> 8 & 255, d >>> 16 & 255, d >>> 24, regs, size]);
  for (let i = 0; i < 8; i++) R[i] = set[i] ?? 0; R[SP] = STACK; R[PC] = STUB; let n = 0;
  while ((R[PC] >>> 0) !== STUB + 7) { step(); if (++n > 50000) throw new Error('no return ' + hex(R[PC])); }
  ok((R[SP] >>> 0) === STACK, 'stack after ' + hex(fn)); return R[0] >>> 0;
}
const START = Array.from({ length: 8 }, (_, i) => 0x1110 + i);
function both(site, size, exits, set, free, name) { // the old levels must behave like the original
  const run = (img) => { put(site, size, img); R[PC] = site; return ((s) => { START.forEach((x, i) => { R[i] = x; }); for (const k in s) R[k] = s[k]; R[SP] = STACK - 64; R[PC] = site; const w = go(new Set(exits)); return { w, r: Array.from(R).slice(0, 8).map((x) => x >>> 0), sp: R[SP] >>> 0 }; })(set); };
  const a = run(stock), b = run(made);
  ok(a.w === b.w && a.sp === b.sp && a.r.every((x, i) => x === b.r[i] || free.includes(i)), `${name} as the original ${JSON.stringify(set)}`, `${hex(a.w)} ${hex(b.w)} ${a.r.map(hex)} / ${b.r.map(hex)}`);
  return b;
}
const fresh = (site, exits, set) => { R[PC] = site; const s = site; START.forEach((x, i) => { R[i] = x; }); for (const k in set) R[k] = set[k]; R[SP] = STACK - 64; R[PC] = s; const w = go(new Set(exits)); ok((R[SP] >>> 0) === STACK - 64, 'stack ' + hex(site)); return { w, r: Array.from(R).slice(0, 8).map((x) => x >>> 0) }; };

// ---- live view kind
const A = [0x7E760946, 0x7E76096A, 0x7E760A53];
ok(e.r8(wide) === 0, 'the 3x flag is 0 after a normal start');
for (const l of [500, 700, 1000, 1400, 100, 0]) for (const kind of [0, 1, 2, 3]) for (const was of [0, 1]) {
  level = l; e.w8(wide, was); both(0x7E760941, 5, A, { 0: kind, 3: 0, 4: DATA + 2, 7: DATA }, kind === 1 ? [1, 4, 5] : [1], 'live view kind ' + l); ok(e.r8(wide) === 0, 'flag off');
}
level = 300; asked = [];
let x = fresh(0x7E760941, A, { 0: 1, 3: 0, 4: DATA + 2, 7: DATA }); ok(x.w === A[2] && x.r[3] === 0 && x.r[7] === DATA && x.r[2] === START[2] && x.r[6] === START[6] && e.r8(wide) === 1, '3x uses the normal live view', hex(x.w));
ok(asked.join() === '38930,1,0', 'asks for the level in use', asked.join());
for (const kind of [0, 2, 3]) { e.w8(wide, 1); x = fresh(0x7E760941, A, { 0: kind, 3: 0, 4: DATA + 2, 7: DATA }); ok(x.w === A[1] && x.r[4] === DATA + 2 && e.r8(wide) === 0, '3x ends with kind ' + kind); }
// ---- enlarging
for (const [on, was] of [[0, 0], [1, 0], [0, 1]]) {
  const res = [stock, made].map((img) => { put(0x7E7BB58A, 6, img); e.w8(wide, was); e.w8(struct, on); e.w16(struct + 2, on ? 200 : 100); e.w16(struct + 4, 7); R[0] = 100; R[SP] = STACK - 64; R[PC] = 0x7E7BB58A; go(new Set([0x7E7BB590])); return [e.r8(struct), e.r16(struct + 2), e.r16(struct + 4)].join(); });
  ok(was ? res[1] === '1,300,100' : res[0] === res[1], 'enlarge ' + on + was, res.join(' / '));
}
e.w8(wide, 0);
// ---- the picture fills the screen at 3x, as it does from 5x up
const ASPECT = 0x7E7981F0, X = [0x7E7981FA, 0x7E7981FD];
for (const was of [0, 1]) for (const screen of [0, 3, 5]) both(ASPECT, 10, X, { 0: 0, 1: 5, 2: 4, 3: screen }, [], 'magnified shape'), e.w8(wide, was);
e.w8(wide, 0); for (let a = 0; a < 9; a++) for (const screen of [0, 3, 5]) both(ASPECT, 10, X, { 0: 0, 1: 1, 2: a, 3: screen }, [1], 'normal shape');
function shape(state, setting, screen, on) {    // the whole routine 0x7E79810A, then source and output size
  const show = screen === 0 ? 1 : 8, answer = (id) => id === 37969 ? show : id === 12417 ? setting + 1 : 0;   // 1 back screen, 8 viewfinder
  e.w8(wide, on); put(ASPECT, 10, made); e.w8(0x605B46BA, 0); e.w8(0x605B46B8, 0);
  const win = screen === 5 ? [720, 480] : [800, 600];
  [800, 600, 0, 0, ...win].forEach((v, i) => e.w16(0x605B47CC + 2 * i, v));
  e.w32(1616596692 + 128 * e.r16(0x605B506C) + 4, state);
  const d = (0x7E79810A - STUB) >>> 0; e.wr(STUB, [0xdd, d & 255, d >>> 8 & 255, d >>> 16 & 255, d >>> 24, 0xf0, 16]);
  R[0] = 131071; R[SP] = STACK; R[PC] = STUB;
  for (let n = 0; (R[PC] >>> 0) !== STUB + 7; n++) {
    if (n > 20000) throw new Error('lost at ' + hex(R[PC]));
    if ((R[PC] >>> 0) === GET) { const id = R[0] & 0xffff, sp = (R[SP] >>> 0) + 12; R[0] = answer(id); R[SP] = sp; R[PC] = e.r32(sp); continue; }
    if ((R[PC] >>> 0) === 0x7E7A0503) { R[0] = 0; const sp = R[SP] >>> 0; R[PC] = e.r32(sp); continue; }  // no movie
    step();
  }
  const code = R[0] >>> 0, P = DATA, Q = DATA + 0x200, S = DATA + 0x210; e.wr(P, new Uint8Array(0x300)); e.w16(P + 116, 1536); e.w16(P + 118, 691);
  e.w16(Q, 4); e.w16(Q + 2, 3);
  const run = (fn, set, size, stop) => { const k = (fn - STUB) >>> 0; e.wr(STUB, [0xdd, k & 255, k >>> 8 & 255, k >>> 16 & 255, k >>> 24, 0xf0, size]); for (const i in set) R[i] = set[i]; R[SP] = STACK; R[PC] = STUB; for (let n = 0; (R[PC] >>> 0) !== stop; n++) { if ((R[PC] >>> 0) === GET) { const sp = (R[SP] >>> 0) + 12; R[0] = answer(R[0] & 0xffff); R[SP] = sp; R[PC] = e.r32(sp); continue; } step(); if (n > 20000) throw new Error('lost'); } };
  run(0x7E7ABD16, { 0: screen, 4: S }, 16, STUB + 7);    // the camera's own answer for the shape of the screen
  run(0x7E7ABDF2, { 0: code & 255, 4: P, 5: Q }, 40, STUB + 7); run(0x7E7ABE5E, { 0: code, 1: screen, 4: P, 5: S }, 60, 0x7E7ABFAE);
  return { code, out: [e.r16(P + 116), e.r16(P + 118), e.r16(P + 158)].join(), screen: [e.r16(S), e.r16(S + 2)].join(':') };
}
const N = shape(1, 0, 5, 0), M = shape(5, 0, 5, 0), W5 = shape(1, 0, 5, 1), W3 = shape(1, 0, 3, 1);
ok(N.code === 0x400 && N.out === '1536,691,640', 'normal live view is 640 wide in the 720 x 480 area', JSON.stringify(N)); const L = shape(1, 0, 0, 0); console.log('back screen', JSON.stringify(L), 'viewfinder area', JSON.stringify(N), 'viewfinder full', JSON.stringify(W3)); ok(L.screen === '3:2' && +L.out.split(',')[2] < 640, 'normal live view has black sides on the back screen'); ok(M.code === 0x10400, 'magnified code', JSON.stringify(M));
for (let a = 0; a < 9; a++) {
  const f = shape(1, a, 5, 1), g = shape(1, a, 3, 1), h = shape(1, a, 5, 0), k = shape(1, a, 0, 1);
  ok((k.code & 255) === 1 && k.out === '1536,614,640', '3x fills the back screen, aspect ' + a, JSON.stringify(k));
  ok(f.code === 0x401 && f.out === '1536,614,720', '3x fills the 720 x 480 area, aspect ' + a, JSON.stringify(f)); ok((g.code & 255) === 0 && g.out === '1536,691,800', '3x fills 800 x 600, aspect ' + a, JSON.stringify(g));
  ok((h.code & 255) === a, 'normal live view keeps the aspect setting ' + a, JSON.stringify(h));
}
e.w8(wide, 0);

// ---- autofocus
for (const [on, l] of [[0, 500], [0, 300], [1, 500], [1, 700], [1, 1400], [2, 500]]) both(0x7E75DBB9, 5, [0x7E75DBBE, 0x7E75DBC5], { 2: on, 3: l }, [], 'autofocus');
x = fresh(0x7E75DBB9, [0x7E75DBBE, 0x7E75DBC5], { 2: 1, 3: 300 }); ok(x.w === 0x7E75DBBE && x.r[2] === 0, 'autofocus uses the whole picture at 3x');

// ---- numbers and percent

for (const n of [0, 4, 6, 255]) { both(0x7EB81C1D, 9, [0x7EB81C26], { 3: n }, [], 'level 1'); both(0x7EA93CE1, 7, [0x7EA93CE8], { 6: n }, [], 'level 2'); both(0x7EC7763B, 9, [0x7EC77644], { 2: n }, [], 'level 3'); }
ok(fresh(0x7EB81C1D, [0x7EB81C26], { 3: 5 }).r[2] === 300, 'number 5 is 3x (1)'); ok(fresh(0x7EA93CE1, [0x7EA93CE8], { 6: 5 }).r[2] === 5, 'number 5 is allowed'); ok(fresh(0x7EC7763B, [0x7EC77644], { 2: 5 }).r[0] === 300, 'number 5 is 3x (3)');
const L4 = [0x7EA926E1, 0x7EA926E5, 0x7EA926E6]; for (const v of [1400, 100, 0, 9999]) both(0x7EA926CD, 8, [...L4], { 2: v }, [], 'level 4');
x = fresh(0x7EA926CD, L4, { 2: 300 }); ok(x.w === L4[2] && x.r[0] === 5, '3x is number 5');
const L5 = [0x7EA912A3, 0x7EA91278]; for (const v of [14, 1, 0, 6]) both(0x7EA91271, 7, L5, { 0: v }, v === 14 ? [] : [2], 'level 5');
x = fresh(0x7EA91271, L5, { 0: 3 }); ok(x.w === L5[0] && x.r[2] === 300, 'frame size 3x');
const L6 = [0x7EE0895A, 0x7EE0895B]; for (const v of [1400, 100, 0]) both(0x7EE08944, 10, L6, { 0: v }, v === 1400 ? [] : [2], 'level 6');
x = fresh(0x7EE08944, L6, { 0: 300 }); ok(x.w === L6[1] && x.r[2] === 3, 'frame level 3x');
const L7 = [0x7EE095FF, 0x7EE0960E, 0x7EE095E6]; for (const v of [1400, 100, 0]) both(0x7EE095DE, 8, L7, { 1: v }, [], 'level 7');
x = fresh(0x7EE095DE, L7, { 1: 300 }); ok(x.w === L7[2] && x.r[0] === 300, 'arrow up only at 3x');
// arrows from the comparison on: [left or right arrow flags] for every level
const arrows = (img, v) => { put(0x7EE095B4, 0x7EE0960E - 0x7EE095B4, img); fresh(0x7EE095B4, [0x7EE0960E], { 1: v }); return [e.r8(0x605F5C2B), e.r8(0x605F5C2C)].join(); };
console.log('arrows, original:', [500, 700, 1000, 1400].map((v) => arrows(stock, v)).join(' | '), ' build:', [300, 500, 700, 1000, 1400].map((v) => arrows(made, v)).join(' | '));
ok([300, 500, 700, 1000, 1400].map((v) => arrows(made, v)).join('|') === [500, 700, 700, 1000, 1400].map((v) => arrows(stock, v)).join('|'), 'arrows');

// ---- the camera's own list code: next, previous, place in the list
const ask = (fn, v) => { e.w16(DATA, v); e.w16(DATA + 2, 0); const got = call(fn, { 0: 245, 4: DATA }, 0xA0, 24) & 0xffff; return got; };
const list = [300, 500, 700, 1000, 1400];
const next = list.map((v) => ask(0x7E7D2010, v)), prev = list.map((v) => ask(0x7E7D204B, v)), place = list.map((v) => call(0x7E7D216A, { 0: 245, 1: v }, 0x80, 8));
console.log('list one way', next.join(), ' other way', prev.join(), ' place', place.join());
ok(new Set([...next, ...prev]).size === 5 && place.join() === '0,1,2,3,4', 'every level can be reached in the list');
// ---- the dial table in memory
const row = (i) => [0, 1, 2, 3, 4].map((k) => e.r32(0x602B4B10 + 20 * i + 4 * k));
const rows = [0, 1, 2, 3, 4, 5].map(row); console.log('dial', rows.map((q) => q.slice(1).join('/')).join('  '));
const of = Object.fromEntries(rows.map((q) => [q[2], q]));
ok(of[5][1] === 300 && of[5][3] === 1 && of[5][4] === 5 && of[1][1] === 500 && of[1][4] === 5 && of[1][3] === 2 && of[2][4] === 1, 'dial: 3x is one step below 5x');

// ---- the magnified picture is never shrunk
for (const l of [500, 540, 700, 1000, 1400]) both(0x7E796B10, 9, [0x7E796B1F], { 0: l * 100 }, [], 'scale');
ok(fresh(0x7E796B10, [0x7E796B1F], { 0: 30000 }).r[0] === 100, 'scale at 3x while the picture still changes');
// ---- a change of level over the border between 3x and the rest asks for live view again
const OBJ = DATA + 0x100, INNER = DATA + 0x200, PANEL = DATA + 0x400;
const SETTING = 0x7E753A0C, UPDATE = 0x7EB1D728, AFTER = 0x7ECA2CFD;
for (const [site, back, set] of [[0x7EC76FCE, 0x7EC76FD7, () => { e.w32(PANEL + 404, OBJ); R[7] = PANEL; }], [0x7EB81B7F, 0x7EB81B88, () => { e.w32(PANEL + 264, OBJ); e.w32((R[SP] >>> 0) + 12, PANEL); }]])
  for (const l of [300, 500, 1400]) for (const was of [0, 1]) {
    put(site, 9, made); e.w32(OBJ + 8, INNER); e.w8(wide, was); START.forEach((v, i) => { R[i] = v; }); R[SP] = STACK - 256; set(); R[PC] = site;
    const keep = [2, 3, 6, 7].map((i) => R[i]), log = [];
    for (let n = 0; (R[PC] >>> 0) !== back; n++) {
      if (n > 500) throw new Error('lost at ' + hex(R[PC])); const pc = R[PC] >>> 0, size = { [SETTING]: 16, [UPDATE]: 236, [AFTER]: 4 }[pc];
      if (size) { log.push(pc === SETTING ? 'level ' + R[0] : pc === UPDATE ? `update ${hex(R[4])} ${R[0]}` : 'after ' + R[0]); const at = (R[SP] >>> 0) + size; R[0] = pc === SETTING ? l : 0x77; R[1] = 0xBAD; R[4] = R[5] = 0xBAD; e.w32(STACK - 0x800, 0); 
        // undo the call: registers that it saved are at the top of its frame
        const regs = pc === AFTER ? [] : pc === SETTING ? [2, 3] : [2, 3, 6, 7]; regs.forEach((r, i) => { R[r] = e.r32(at - 4 - 4 * i); }); R[SP] = at; R[PC] = e.r32(at); continue; }
      step();
    }
    const cross = (l === 300) !== (was === 1);
    ok(log.join() === ['level 245', ...(cross ? [`update ${hex(INNER)} 0`] : []), 'after 36'].join() && [2, 3, 6, 7].every((r, i) => R[r] === keep[i]) && (R[SP] >>> 0) === STACK - 256 && R[0] === 0x77, `level ${l}, 3x ${was}, from ${hex(site)}`, log.join() + ' ' + [2, 3, 6, 7].map((i) => hex(R[i])) + ' sp ' + hex(R[SP]));
  }
e.w8(wide, 0);
// ---- the menus' setting 245 and the level that live view reads are the same value
const tag = call(0x7E753B36, { 0: 245 }, 0xB0, 16) & 0xffff, index = call(0x7E753CA6, { 0: 245 }) & 0xffff;
const menu = call(SETTING, { 0: 245 }, 0xC0, 16) & 0xffff, live = call(GET, { 0: 38930, 1: 1 }, 0xC0, 12) & 0xffff;
console.log('setting 245 is', tag, index, 'value', menu, live); ok(tag === 38930 && index === 1 && menu === live, 'the same stored value');
call(0x7E753A5E, { 0: 245, 1: 300 }, 0xE0, 20); ok((call(GET, { 0: 38930, 1: 1 }, 0xC0, 12) & 0xffff) === 300 && (call(SETTING, { 0: 245 }, 0xC0, 16) & 0xffff) === 300, 'a new level is there at once');
console.log(`${good} checks passed, ${bad} failed`); process.exit(bad ? 1 : 0);
