// Checks the focus peaking code of an E-M5 build, piece by piece. There is no live picture in the emulator.
//   node bin/peak097.mjs OFFICIAL.BIN BUILD.BIN      (from om-emu's emu/ folder)
process.env.OM_EMU_MODEL = 'E101';
const host = await import('../host/boot.mjs');
const { createE097 } = await import('../src/boot/e097.mjs');
const { press, release } = await import('../src/boot/e097keys.mjs');
const { R, PC, SP, step } = await import('../src/core/cpu.mjs');
const { readFileSync } = await import('node:fs');
const BASE = 0x7E421020, main = (f) => f.blocks.find((b) => b.block.flags === 0x0100).data;
const [, , official, build] = process.argv;
const stock = Buffer.from(main(host.readBin(official))), fw = host.readBin(build), made = Buffer.from(main(fw));
const e = createE097({ rom: fw.rom, blocks: fw.blocks });
const run = (ms) => { const r = e.run({ maxLabMs: ms, maxMs: 60000 }); if (r.why !== 'labtime') throw new Error('stopped: ' + r.why); };
const key = (k) => { press(e, k); run(150); release(e, k); run(500); };
let bad = 0, good = 0;
const ok = (c, name, more = '') => { if (c) good++; else { bad++; console.log('FAIL', name, more); } };
const hex = (v) => (v >>> 0).toString(16);

// ---- the number of a live view packet, from the firmware's own routine (Key Line, mode 119)
// ---- the menu stores the four choices where the code reads them
run(1500);
const L = 0x7E655720, U = 0x40000000, S = { L, LJOB: L + 1, ZOOMED: L + 2, FORCED: L + 3, TIMER: L + 4, GAIN1: L + 6, GAIN2: L + 8, WIDE: L + 10, COLOR: L + 12, MASK: L + 16 };
ok(e.r32(L) === 0 && e.r16(S.TIMER) === 0, 'flags are 0 after a normal start', hex(e.r32(L)));
const STUB = 0x60300000, DATA = 0x60301000, STACK = 0x60308000;
const REG = { d0: 0, d1: 1, d2: 2, d3: 3, a0: 4, a1: 5, a2: 6, a3: 7 };
let names = REG;
function call(fn, regs, size, set = {}, limit = 20000) {       // through a `call` instruction, as the firmware does
  const d = (fn - STUB) >>> 0; e.wr(STUB, [0xdd, d & 255, d >>> 8 & 255, d >>> 16 & 255, d >>> 24, regs, size]);
  for (const k in REG) R[REG[k]] = 0x11110000 + REG[k]; for (const k in set) R[REG[k]] = set[k];
  R[SP] = STACK; R[PC] = STUB; let n = 0;
  while ((R[PC] >>> 0) !== STUB + 7) { step(); if (++n > limit) throw new Error('no return, pc ' + hex(R[PC])); }
  if ((R[SP] >>> 0) !== STACK) throw new Error('stack pointer changed by ' + ((R[SP] >>> 0) - STACK));
  return R[0] >>> 0;
}
const kept = [...R], LIVE = call(0x7E79CC66, 0xc0, 12, { d0: 119, a0: DATA }) & 0xffff; kept.forEach((x, i) => { R[i] = x; }); console.log('live view packets have number ' + LIVE);
const prm = (tag) => { const s = [...R]; const v = call(0x7E44ED1C, 0xc0, 12, { d0: tag, a0: 0, d1: 0 }) & 255; s.forEach((x, i) => { R[i] = x; }); return v; };
const TAG = { magnify: 20401, peaking: 40721, color: 38945, intensity: 25217, dim: 38097 };
const all = () => Object.values(TAG).map(prm).join(',');
ok(all() === '0,0,0,0,0', 'all off after a reset', all());
for (const k of ['MENU', 'DOWN', 'DOWN', 'DOWN', 'RIGHT', 'RIGHT', 'DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN', 'RIGHT']) key(k);
for (const n of [0, 1, 2, 1, 1]) { key('RIGHT'); for (let i = 0; i < n; i++) key('DOWN'); key('OK'); key('DOWN'); }
ok(all() === '0,1,2,1,1', 'menu choices reach the settings', all());

// ---- a setting is replaced by a fixed value from here on
const want = { ...{} }; const GET = 0x7E44ED1C, tagOf = Object.fromEntries(Object.entries(TAG).map(([k, v]) => [v, k]));
const val = { magnify: 0, peaking: 1, color: 0, intensity: 0, dim: 0, 34145: 0 };
const at = (pc, f) => hooks.set(pc, f), hooks = new Map();
at(GET, () => { const t = tagOf[R[0] & 0xffff] ?? (R[0] & 0xffff); if (!(t in val)) return false; R[0] = val[t]; return 'ret'; });
// A mocked routine returns at once. All of them are entered with `call f,[d2,d3...],n`: find the matching ret by undoing the call.
const undo = (regs, size) => { const sp = (R[SP] >>> 0) + size; let p = sp; const list = []; if (regs & 0x80) list.push(2); if (regs & 0x40) list.push(3); if (regs & 0x20) list.push(6); if (regs & 0x10) list.push(7); for (const r of list) { p -= 4; R[r] = e.r32(p); } R[SP] = sp; R[PC] = e.r32(sp); };
const FRAME = new Map([[GET, [0xc0, 12]], [0x7E7A0503, [0, 0]], [0x7E7A0748, [0, 0]], [0x7E656E67, [0xc0, 12]], [0x7E656A1C, [0x80, 24]], [0x7E7E0435, [0xf0, 32]], [0x7EDCA6D9, [0xa0, 24]], [0x7EDCA71C, [0xa0, 24]]]);
let log = [];
function go(until, limit = 200000) {
  let n = 0;
  while (!until.has(R[PC] >>> 0)) {
    const pc = R[PC] >>> 0, h = hooks.get(pc);
    if (h) { const r = h(); if (r === 'ret') { undo(...FRAME.get(pc)); continue; } }
    step(); if (++n > limit) throw new Error('lost at ' + hex(R[PC]));
  }
  return R[PC] >>> 0;
}
const world = { movie: 0, kind: 1, used: { 4: 0, 5: 0 }, mode: 0, pool: 0, flag: 0, chooser: 0, info: {} };
const MODE = 0x60523538;
at(0x7E7A0503, () => { R[0] = world.movie; return 'ret'; });
at(0x7E7A0748, () => { R[0] = world.kind; return 'ret'; });
at(0x7E656E67, () => { R[0] = world.used[R[0]]; return 'ret'; });
at(0x7E656A1C, () => { log.push('mode ' + R[0]); e.w16(MODE, R[0]); return 'ret'; });
at(0x7E7E0435, () => { log.push('chooser'); e.w16(MODE, world.chooser); return 'ret'; });
at(0x7EDCA6D9, () => { R[0] = R[0] === 425 ? val.magnify : world.info[R[0]] ?? 0; return 'ret'; });
at(0x7EDCA71C, () => { R[0] = world.info[R[0]] ?? 0; return 'ret'; });
const reset = (o = {}) => { Object.assign(world, { movie: 0, kind: 1, used: { 4: 0, 5: 0 }, mode: 0, pool: 0, flag: 0, chooser: 0, info: {} }, o); Object.assign(val, { magnify: 0, peaking: 1, color: 0, intensity: 0, dim: 0 }, o.val ?? {}); e.w32(L, 0); e.w16(S.TIMER, o.timer ?? 0); e.w8(S.ZOOMED, o.zoomed ?? 0); e.w8(S.FORCED, o.forced ?? 0); e.w16(MODE, world.mode); e.w16(MODE + 2, world.pool); e.w16(MODE + 4, world.flag); log = []; };
const regs = (seed) => { for (let i = 0; i < 8; i++) R[i] = seed * 0x01010101 + i; R[SP] = STACK; };

// ---- one frame of the latch
function frame() { regs(3); R[PC] = 0x7E795DBB; go(new Set([0x7E795DC0])); ok(R[0] === 0 && (R[SP] >>> 0) === STACK - 488, 'latch: state on return'); return e.r8(S.L); }
const T = (name, o, expect, logs = '', after = {}) => { reset(o); const l = frame(); ok(l === expect && log.join() === logs, 'latch: ' + name, `L ${l}, ${log}`); for (const k in after) ok(e[(k === 'COLOR' || k === 'MASK') ? 'r32' : (k === 'FORCED' ? 'r8' : 'r16')](S[k]) >>> 0 === after[k], `latch: ${name}: ${k}`, hex(e.r32(S[k]))); };
T('nothing going on', {}, 0);
T('peaking off', { timer: 9, val: { peaking: 0 } }, 0);
T('strange setting', { timer: 9, val: { peaking: 7 } }, 0);
T('ring turned', { timer: 9 }, 1, 'mode 1', { TIMER: 8, GAIN1: 256, GAIN2: 512, COLOR: 0, FORCED: 1 });
T('magnified', { zoomed: 1, kind: 4 }, 1, 'mode 1', { TIMER: 0 });
T('last frame', { timer: 1 }, 1, 'mode 1', { TIMER: 0 });
T('movie', { timer: 9, movie: 1 }, 0);
for (const kind of [0, 2, 3, 5]) T('kind ' + kind, { timer: 9, kind }, 0);
T('mode already right', { timer: 9, mode: 1, pool: 1 }, 1, '', { FORCED: 0 });
T('photo in memory', { timer: 9, used: { 4: 0, 5: 1 } }, 2);
T('photo in art memory', { timer: 9, pool: 1, used: { 4: 1, 5: 0 } }, 2);
T('change waiting', { timer: 9, mode: 1, flag: 2 }, 2);
T('end, memory in use', { forced: 1, mode: 1, pool: 1, used: { 4: 1, 5: 0 } }, 0, '', { FORCED: 1 });
T('end, memory free', { forced: 1, mode: 1, pool: 1 }, 0, 'chooser', { FORCED: 0 });
T('end, changed by others', { forced: 1, mode: 2 }, 0, '', { FORCED: 0 });
const g2 = [[512, 768, 256], [0xff00, 0xfe00, 0xff80], [512, 768, 256], [512, 768, 256], [512, 768, 256]], col = [0, 0, 0xff, 0xffff, 0], mask = [0xc0c0c0c0, 0xe0e0e0e0, 0x80808080];
for (let c = 0; c < 5; c++) for (let i = 0; i < 4; i++) T(`color ${c} intensity ${i}`, { timer: 9, mode: 1, val: { color: c, intensity: i, dim: i & 1 } }, 1, '', { GAIN1: i & 1 ? 160 : 256, GAIN2: g2[c][i % 3], COLOR: col[c], MASK: mask[i % 3] });

// 3x: white and black are painted too, so that the lines can be made thin; a line must be stronger
for (let c = 0; c < 5; c++) for (let i = 0; i < 4; i++) { reset({ timer: 9, mode: 1, val: { color: c, intensity: i } }); e.w8(S.WIDE, 1); const l = frame(), want = ((([0xffffff, 0, 0xff, 0xffff, 0xffffff][c]) | [0x80, 0x40, 0xc0][i % 3] << 24) >>> 0);
  ok(l === 1 && e.r32(S.COLOR) >>> 0 === want && e.r32(S.MASK) >>> 0 === [0x80808080, 0xc0c0c0c0, 0x80808080][i % 3] && e.r16(S.GAIN2) === g2[c][i % 3] && e.r8(S.WIDE) === 1, `latch: 3x color ${c} intensity ${i}`, hex(e.r32(S.COLOR)) + ' ' + hex(e.r32(S.MASK))); e.w8(S.WIDE, 0); }

// ---- the focus ring question
function ring(o) { reset(o); regs(5); R[2] = 0; R[0] = 425; R[PC] = 0x7EDC93A3; const w = go(new Set([0x7EDC93AC, 0x7EDC93C9])); ok(R[2] === 0 && (R[SP] >>> 0) === STACK, 'ring: state'); return hex(w) + ' ' + e.r16(S.TIMER); }
for (const [o, r] of [[{ val: { magnify: 1 } }, '7edc93ac 0'], [{ val: { peaking: 0 } }, '7edc93c9 0'], [{ info: { 35: 1 } }, '7edc93c9 150'], [{ info: { 35: 0, 114: 1 } }, '7edc93c9 150'], [{ info: { 35: 0, 114: 0 } }, '7edc93c9 0'], [{ info: { 35: 2 } }, '7edc93c9 0']]) { const g = ring(o); ok(g === r, 'ring ' + JSON.stringify(o), g); }

// ---- every jump: lines off = same as the original; lines on = where it goes
const fill = (seed) => { let x = seed; for (let i = 0; i < 0x8000; i += 4) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; e.w32(DATA + i - 0x0, (i % 8 ? DATA + 0x100 + (x % 0x1000 & ~3) : x)); } };
const snap = () => Buffer.from(e.rd(DATA, 0x9000));
const put = (site, size, from) => e.wr(site, from.subarray(site - BASE, site - BASE + size));
const G = [0xA0784318, 0x605B4C10, 0x605B4E08];
function hook(site, size, exits, setup = () => {}, name = hex(site)) {
  for (let seed = 1; seed <= 12; seed++) {
    const res = [stock, made].map((img) => {
      reset({ kind: [1, 4, 2][seed % 3] }); val[34145] = 0; put(site, size, img); fill(seed);
      for (let i = 0; i < 4; i++) R[i] = (Math.imul(seed * 31 + i, 2654435761) >>> 0) >> (seed & 1 ? 24 : 0); for (let i = 4; i < 8; i++) R[i] = DATA + 0x200 + 0x400 * i;
      R[SP] = STACK - 0x400; setup(seed); R[PC] = site; const w = go(new Set(exits)); const r = Array.from(R).slice(0, 8).map((x) => x >>> 0);
      return { w: hex(w), r, sp: R[SP] >>> 0, m: snap() };
    });
    put(site, size, made); const [a, b] = res;
    // below the stack pointer, and in the slot that `call` uses at it, only return addresses can differ
    const low = STACK - 0x480 - DATA, live = a.sp - DATA + (calls.has(site) ? 4 : 0); for (const x of [a, b]) x.m.fill(0, low, live);
    const same = a.w === b.w && a.sp === b.sp && a.m.equals(b.m);
    const diff = a.r.map((x, i) => (x === b.r[i] ? '' : 'da'[i >> 2] + (i & 3))).filter(Boolean);
    ok(same && diff.every((d) => (hook.free[name] ?? '').includes(d)), `lines off, ${name}, seed ${seed}`, `${a.w} ${b.w} sp ${hex(a.sp)} ${hex(b.sp)} memory ${a.m.equals(b.m)} registers ${diff}`);
  }
}
hook.free = {}; const calls = new Set([0x7E79CD20]);
const H = [
  [0x7E795DBB, 5, [0x7E795DC0]], [0x7E79639A, 5, [0x7E79639F]], [0x7E79483F, 7, [0x7E794846]], [0x7E7950F5, 5, [0x7E7950FA]],
  [0x7E7959B6, 10, [0x7E7959C0, 0x7E7959D2], (s) => { R[0] = [5, 99, 100, 119, 200][s % 5]; }], [0x7E79D784, 8, [0x7E79D78C], () => { R[2] = DATA + 0x600; }],
  [0x7E796A32, 5, [0x7E796A37], () => { R[2] = DATA + 0x604; }], [0x7E79D71A, 10, [0x7E79D724, 0x7E79D772], (s) => { R[1] = s & 1; }],
  [0x7E79D119, 7, [0x7E79D120, 0x7E79D1C1], (s) => { R[1] = s & 1; }], [0x7E79D15C, 5, [0x7E79D161], () => { e.w32(R[6], DATA + 0x700); }],
  [0x7E79D18B, 6, [0x7E79D191], () => { e.w32(R[6], DATA + 0x700); }], [0x7E79CD20, 5, [0x7E79CD27]],
  [0x7E793552, 6, [0x7E793558, 0x7E7935B0], (s) => { R[0] = [5, 99, 100, 119, 200][s % 5]; }],
  [0x7E7FE862, 7, [0x7E7FE869], () => { e.w32(R[7], DATA + 0x700); e.w32((R[SP] >>> 0) + 20, DATA + 0x800); e.w16(DATA + 0x800, LIVE); }],
  [0x7E7FEB06, 6, [0x7E7FEB0C], () => { e.w32((R[SP] >>> 0) + 12, DATA + 0x800); e.w16(DATA + 0x800, LIVE); }],
  [0x7EC769F6, 7, [0x7EC769FD]], [0x7EC769C3, 7, [0x7EC769CA]], [0x7EEB803E, 8, [0x7EEB8046], (s) => { R[6] = [79, 85, 107, 121, 612][s % 5]; }],
];
globalThis.H = H;
const next = Object.fromEntries(H.map((h) => [hex(h[0]), h]));
// registers that the original sets again before it reads them (checked in the disassembly)
Object.assign(hook.free, { '7e79639a': '', '7e79483f': 'd0', '7e7950f5': 'd0', '7e795dbb': 'd1', '7e7959b6': 'd1', '7e79d784': 'd1', '7e796a32': 'd0', '7e79d119': 'd0', '7e79d15c': 'd0', '7e79d71a': 'd0', '7e793552': 'd1', '7e7fe862': 'd0a1', '7e7feb06': 'a0', '7e79cd20': '', '7ec769f6': '', '7ec769c3': '' });
for (const h of H) hook(h[0], h[1], h[2], h[3]);
// Live view can start before the late code is in memory: with all flags 0 the early jumps must not enter it.
let entered = 0; for (let i = 0; i < 0x400; i++) at(0x7ED6C000 + i, () => { entered++; return false; });
for (const h of H) if (h[0] < 0x7E9E0000) hook(h[0], h[1], h[2], h[3]);
for (const kind of [0, 1, 2, 3, 4, 5]) { reset({ kind }); ok(frame() === 0, 'latch: early, kind ' + kind); }
ok(entered === 0, 'late code entered with all flags 0', String(entered));
reset({ timer: 2 }); frame(); ok(entered > 0, 'the trap itself works'); for (let i = 0; i < 0x400; i++) hooks.delete(0x7ED6C000 + i);
// the getter's end is a return: compare what comes back
for (const on of [0, 1]) for (const ptr of [0, DATA + 0x40]) {
  reset(); e.w8(S.L, on); e.w32(DATA + 0x40, 0x55); regs(1); const sp0 = R[SP] = STACK - 64; for (let i = 0; i < 24; i += 4) e.w32(sp0 + i, 0x1000 + i); e.w32(sp0 + 20, STUB);
  R[2] = 72; R[6] = ptr; R[PC] = 0x7E79B110; go(new Set([STUB])); ok(R[0] === (on ? 163 : 72) && (R[SP] >>> 0) === sp0 + 20 && (!ptr || e.r8(ptr) === (on ? 119 : 0x55)), `getter end, L ${on}`, `${R[0]} ${e.r8(DATA + 0x40)}`);
}
const ON = (site, set, where, check, name) => { reset(); fill(7); e.w8(S.L, 1); e.w8(S.LJOB, 1); regs(2); R[SP] = STACK - 0x400; for (let i = 4; i < 8; i++) R[i] = DATA + 0x200 + 0x400 * i; set(); R[PC] = site; let w; try { w = go(new Set([...next[hex(site)][2], ...where])); } catch (x) { ok(false, name, x.message); return; } ok(where.includes(w) && check(), 'lines on: ' + name, hex(w)); };
ON(0x7E7959B6, () => { R[0] = 5; }, [0x7E7959D2], () => true, 'picture mode kept');
ON(0x7E79D784, () => { R[2] = DATA + 0x600; R[0] = 2; }, [0x7E79D7EB], () => e.r8(DATA + 0x601) === 1, 'filter type 1');
ON(0x7E796A32, () => { R[2] = DATA + 0x600; e.w32(DATA + 0x600, DATA + 0x700); }, [0x7E796A37], () => e.r8(DATA + 0x700 + 79) === 3 && e.r8(DATA + 0x700 + 83) === 2 && e.r8(0xA0784318) === 3, 'plain picture');
ON(0x7E79D71A, () => { R[1] = 1; e.w32(0x605B4E08, 0x1234); }, [0x7E79D724], () => R[5] === 0x1234, 'line job made when magnified');
ON(0x7E79D119, () => { R[1] = 1; e.w8(S.LJOB, 0); }, [0x7E79D120], () => e.r8(S.LJOB) === 1, 'line job sent when magnified');
ON(0x7E79D15C, () => { R[0] = 8; R[4] = DATA + 0x700; e.w32(R[6], DATA + 0x700); }, [0x7E79D161], () => e.r8(DATA + 0x700 + 89) === 8 && e.r8(DATA + 0x700 + 79) === 163, 'line job art code');
ON(0x7E79D18B, () => { e.w32(R[6], DATA + 0x700); }, [0x7E79D191], () => R[0] === 0 && e.r8(DATA + 0x700 + 89) === 0 && e.r8(DATA + 0x700 + 79) === 3, 'line job art code put back');
ON(0x7E79CD20, () => {}, [0x7E79CD63], () => true, 'normal art job kind');
ON(0x7E793552, () => { R[0] = 119; }, [0x7E7935A7], () => R[6] === 42 && R[7] === (DATA + 0x200 + 0x400 * 6 | 0), 'frame time');
for (const [kind, t] of [[1, 42], [4, 50]]) { const k = [...R]; ok(call(0x7E7AAE81, 0x80, 4, { d0: kind, d1: 42 }) === t, 'frame time stays in the 50 ms step', kind); k.forEach((x, i) => { R[i] = x; }); }
for (const kind of [LIVE, 1, 2]) ON(0x7E7FE862, () => { e.w32(R[7], DATA + 0x700); e.w8(DATA + 0x700 + 79, 163); e.w32((R[SP] >>> 0) + 20, DATA + 0x800); e.w16(DATA + 0x800, kind); }, [0x7E7FE869], () => e.r8(DATA + 0x700 + 90) === 2 && e.r8(DATA + 0x700 + 79) === (kind === LIVE ? 3 : 163), 'pass 3, job ' + kind);

// ---- pass 5: gains and the painted colour
function pass5(o) {
  reset(); e.w8(S.LJOB, o.l ?? 1); e.w16(S.GAIN1, 160); e.w16(S.GAIN2, 768); e.w32(S.COLOR, o.color ?? 0); e.w32(S.MASK, o.mask ?? 0xc0c0c0c0);
  regs(2); R[SP] = STACK - 0x400; const pk = DATA + 0x800, job = DATA + 0x900, ctx = DATA + 0xA00, line = 0x60320000 + (o.shift ?? 0), pic = 0x60340000;
  e.w32((R[SP] >>> 0) + 12, pk); e.w16(pk, o.kind ?? LIVE); const [mw, w, h] = o.size ?? [48, 40, 10]; e.w16(pk + 60, mw); e.w16(pk + 62, h); e.w16(pk + 64, w); e.w16(pk + 66, h);
  e.w16(job + 32, 256); e.w32(ctx + 8, pic); e.w32(ctx + 12, line); R[7] = job; R[3] = ctx;
  const n = mw * 3 * (h + 2), a = Buffer.alloc(n), b = Buffer.alloc(n); for (let i = 0; i < n; i++) b[i] = i % 251; o.pic?.(b); o.draw?.(a); for (const [x, y, v] of o.dots ?? []) a.fill(v, (y * mw + x) * 3, (y * mw + x) * 3 + 3);
  e.wr(line, a); e.wr(pic, b); R[PC] = 0x7E7FEB06; go(new Set([0x7E7FEB0C]), 4e7);
  ok(R[7] === job && R[3] === ctx && (R[SP] >>> 0) === STACK - 0x400, 'pass 5: registers'); const p = Buffer.from(e.rd(pic, n)); const ch = []; for (let i = 0; i < n; i += 3) if (p[i] !== b[i] || p[i + 1] !== b[i + 1] || p[i + 2] !== b[i + 2]) ch.push([(i / 3) % mw, i / 3 / mw | 0, p.readUIntBE(i, 3)]);
  return { g1: e.r16(job + 32), g2: R[0] & 0xffff, ch };
}
let p = pass5({ l: 0 }); ok(p.g1 === 256 && p.g2 === 0xff00 && !p.ch.length, 'pass 5: original', JSON.stringify(p));
for (const kind of [1, 2]) { p = pass5({ kind }); ok(p.g1 === 256 && p.g2 === 0xff00, 'pass 5: photo job untouched'); }
p = pass5({}); ok(p.g1 === 160 && p.g2 === 768 && !p.ch.length, 'pass 5: white', JSON.stringify(p));
// [x, y, value]: found in an even row, its neighbour below, a weak one, one outside the picture, one alone in an odd row
p = pass5({ color: 0xffff, dots: [[4, 2, 0x40], [5, 3, 0xff], [39, 8, 0xff], [20, 4, 0x3f], [44, 4, 0xff], [12, 7, 0xff]] });
ok(p.g1 === 160 && p.g2 === 0 && p.ch.map(String).join(' ') === '4,2,16776960 5,3,16776960 39,8,16776960', 'pass 5: yellow pixels', JSON.stringify(p));
for (let x = 0; x < 40; x++) { const r = pass5({ color: 0xff, dots: [[x, 0, 0x80]] }); ok(r.ch.length === 1 && r.ch[0].join() === [x, 0, 0xff0000].join(), 'pass 5: every column', x + ' ' + JSON.stringify(r.ch)); }
p = pass5({ color: 0xff, size: [50, 40, 10], dots: [[4, 2, 255]] }); ok(p.g2 === 768 && !p.ch.length, 'pass 5: odd row length falls back to white');
p = pass5({ color: 0xff, shift: 2, dots: [[4, 2, 255]] }); ok(p.g2 === 768 && !p.ch.length, 'pass 5: odd address falls back to white');
p = pass5({ color: 0xff, size: [48, 60, 10] }); ok(p.g2 === 768 && !p.ch.length, 'pass 5: impossible size falls back to white');

// 3x: only the ridge of a line is painted, and only where the picture is sharp. The top byte of the colour is the
// weakest line and sets how sharp. Every second row is read; eight rows at the top and bottom are left out.
const W3 = 200, H3 = 120, bump = (d, r) => 230 * Math.max(0, 1 - Math.abs(d) / r), LOW = 0xc00000ff, NORMAL = 0x800000ff, HIGH = 0x400000ff;
const each3 = (f) => (a) => { for (let y = 0; y < H3; y++) for (let x = 0; x < W3; x++) a.fill(Math.max(0, Math.min(255, f(x, y))) | 0, (y * W3 + x) * 3, (y * W3 + x) * 3 + 3); };
const run3 = (line, pic, o = {}) => pass5({ color: NORMAL, mask: 0x80808080, size: [W3, W3, H3], draw: each3(line), pic: each3(pic), ...o });
const noise = (x, y) => (Math.imul(x * 7919 + y * 104729, 2654435761) >>> 27) % 9, edge = (d, w) => 60 + 140 * Math.max(0, Math.min(1, d / w + 0.5));
for (const [name, u, half, wide, across, count, most] of [
  ['upright', (x, y) => x - 90.3, 5, 2.5, 1, H3 - 16, 1.7], ['level', (x, y) => y - 60.4, 7, 4, 0, W3 - 8, 1.6], ['slanted', (x, y) => (x - y - 30) * 0.7, 5, 3, 1, H3 - 16, 1.7],
  ['narrow', (x, y) => x - 60 - y * 0.2, 3.6, 2.5, 1, H3 - 16, 1.7], ['nearly level', (x, y) => y - 30 - x * 0.2, 7, 4, 0, W3 - 8, 2], ['nearly upright', (x, y) => x - 60 - y * 0.2, 5, 2.5, 1, H3 - 16, 1.7]]) {
  const line = (x, y) => bump(u(x, y), half) + noise(x, y), pic = (w) => (x, y) => edge(u(x, y), w) + noise(y, x) / 2;
  const thick = run3(line, pic(wide), { color: 0xff, mask: 0xc0c0c0c0 }).ch.length / count, q = run3(line, pic(wide)), n = q.ch.length / count;
  ok(q.g2 === 0 && n >= 0.9 && n <= most, `3x: ${name} line is thin`, `${thick.toFixed(1)} before, ${n.toFixed(2)} now`); console.log(`  ${name} line: ${thick.toFixed(1)} dots wide without thinning, ${n.toFixed(2)} with`);
  const seen = new Set(q.ch.map((c) => c[across])); ok(seen.size >= count * 0.98, `3x: ${name} line has no gaps`, seen.size + ' of ' + count);
  for (const color of [NORMAL, LOW]) { const b = run3(line, pic(wide * 4), { color }); ok(b.g2 === 0 && b.ch.length <= count * 0.1, `3x: ${name} line, blurred edge is left out`, hex(color) + ' ' + b.ch.length); }
}
const up = (k, w = 2.5, contrast = 1) => [(x, y) => bump(x - 90.3, 5) * k, (x, y) => (edge(x - 90.3, w) - 60) * contrast + 60];
const some = (q) => q.g2 === 0 && q.ch.length >= H3 - 16, none = (q) => q.g2 === 0 && !q.ch.length;
ok(none(run3(...up(0.5))), '3x: a weak line is left out'); ok(some(run3(...up(0.5), { color: HIGH, mask: 0xc0c0c0c0 })), '3x: a weak line shows with High'); ok(none(run3(...up(0.7), { color: LOW })), '3x: a middling line is left out with Low');
ok(some(run3(...up(1, 2.5, 0.2))), '3x: a sharp edge of low contrast shows'); ok(none(run3(...up(1, 40))), '3x: a very blurred one does not');
for (const [w, l, n, h] of [[2.5, 1, 1, 1], [3, 0, 1, 1], [3.6, 0, 0, 1], [5, 0, 0, 0]]) for (const [c, want] of [[LOW, l], [NORMAL, n], [HIGH, h]]) { const q = run3(...up(1, w), { color: c }); ok(want ? some(q) : none(q), `3x: edge of ${w} dots`, hex(c) + ' ' + q.ch.length); }
p = run3(...up(1), { color: 0x80000000 }); ok(some(p) && p.ch.every((c) => c[2] === 0), '3x: black');
p = run3(...up(1), { color: 0x80ffffff }); ok(some(p) && p.ch.every((c) => c[2] === 0xffffff), '3x: white');
p = run3((x, y) => bump(x - 90.3, 5), () => 100); ok(none(p), '3x: a flat picture has no lines');
p = pass5({ color: NORMAL, size: [48, 40, 17], dots: [[4, 2, 255]] }); ok(p.g2 === 768 && !p.ch.length, '3x: a picture of a few rows falls back to white');
for (let x = 1; x < 39; x++) { const dots = []; for (let y = 0; y < 32; y++) dots.push([x - 1, y, 0x90], [x, y, 0xa0], [x + 1, y, 0x90]);
  const r = pass5({ color: NORMAL, mask: 0x80808080, size: [48, 40, 30], dots, pic: (b) => { for (let i = 0; i < b.length / 3; i++) b.fill(((i + 4) % 48) - 4 < x ? 60 : 180, i * 3, i * 3 + 3); } });
  ok(r.ch.map(String).join(' ') === Array.from({ length: 14 }, (_, y) => `${x},${y + 8},16711680`).join(' '), '3x: every column', x + ' ' + JSON.stringify(r.ch).slice(0, 80)); }

// ---- work memory chooser calls
for (const [site, name] of [[0x7E7943DC, 'start'], [0x7E7AAEEE, 'keep'], [0x7E795D47, 'live'], [0x7E79B3E7, 'live'], [0x7E79D2A7, 'live'], [0x7E79D40C, 'live'], [0x7E79D4F0, 'live']])
  for (const l of [0, 1, 2]) for (const [mode, pool, used] of [[0, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1], [2, 0, 1]]) {
    reset({ mode, pool, used: { 4: used, 5: used } }); e.w8(S.L, l); regs(9); const r0 = [2, 3, 6, 7].map((i) => R[i]); R[PC] = site; go(new Set([site + 7]));
    const keep = (name === 'live' && l === 1) || (mode === 1 && pool === 1 && used); ok(log.join() === (keep ? '' : 'chooser') && [2, 3, 6, 7].every((r, i) => R[r] === r0[i]) && (R[SP] >>> 0) === STACK && e.r8(S.L) === (name === 'start' ? 0 : l), `memory ${hex(site)} L ${l} mode ${mode} pool ${pool} used ${used}`, log.join());
  }
console.log(`${good} checks passed, ${bad} failed`); process.exit(bad ? 1 : 0);
