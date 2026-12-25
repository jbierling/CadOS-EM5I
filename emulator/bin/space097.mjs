process.env.OM_EMU_MODEL = 'E101';
const host = await import('../host/boot.mjs');
const { createE097 } = await import('../src/boot/e097.mjs');
const { R, S, PC, h8 } = await import('../src/boot/bootlab.mjs');
const { createHash } = await import('node:crypto');
const fw = host.readBin(process.argv[2]); const ms = Number(process.argv[3]), mode = process.argv[4] ?? 'stock';
const B = 0x7E421020, main = fw.blocks.find((b) => b.block.flags === 0x0100).data;
const cand = { early: [[0x7E43008C, 0x7E438000], [0x7E438010, 0x7E440000], [0x7E44006C, 0x7E441000], [0x7E4C2A64, 0x7E4C2BAC]],
  gaps: [[0x7E4219B1, 0x7E430000], [0x7E4EEF60, 0x7E517000], [0x7E9DF71B, 0x7EA0C000], [0x7EA217E0, 0x7EA24800], [0x7EA26C64, 0x7EA27000], [0x7ED6BC8B, 0x7EDC3000], [0x7F01381B, 0x7F043000], [0x7F065CCB, 0x7F0CB000], [0x7F13ECCB, 0x7F14B000], [0x7F14B820, 0x7F1A0FE0]] };
if (process.env.RANGE) cand.early = [process.env.RANGE.split('-').map((v) => parseInt(v, 16))];
let x = 12345; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) >>> 16 & 0xff;
if (mode === 'junk') for (const [i, [a, b]] of cand.early.entries()) if (!process.env.ONLY || process.env.ONLY === String(i)) for (let p = a; p < b; p++) main[p - B] = rnd();
if (mode === 'junk2') { // seg 2's copy made longer: end 0x7ed6bc88 -> 0x7edc3000, the gap filled with junk
  for (let p = 0x7ED6BC8B; p < 0x7EDC3000; p++) main[p - B] = rnd();
  const o = 0x7E5E64A7 - B; if (main[o] !== 0xfc || main[o + 1] !== 0xcc) throw new Error('size literal'); main[o + 2] = 0x00; main[o + 3] = 0x30; main[o + 4] = 0xdc; main[o + 5] = 0x7e; }
const orig = main.slice();
const loads = [];
const e = createE097({ rom: fw.rom, blocks: fw.blocks, log: (s) => { if (/flashread/.test(s)) loads.push([e?.labMs?.(), s]); } });
const rec = []; const h = e.hooks.get(0x40060752), f0 = h.fn; h.fn = (...a) => { rec.push(`${e.labMs().toFixed(2)} ms  ${h8(R[4])} -> ${h8(R[5])} ${h8(R[1])}  from ${h8(R[11])}`); return f0(...a); };
if (process.env.DEEP) for (const [n, r] of Object.entries(cand)) if (mode === 'stock') for (const [a, b] of r) if (n === 'gaps') { const z = new Uint8Array(b - a).fill(0xA5); e.wr(a, z); }
const r = e.run({ maxLabMs: ms, maxMs: 200000 });
const sig = createHash('sha256').update(JSON.stringify([e.console, e.marks, e.errLog, e.evLog, e.apiLog])).digest('hex').slice(0, 16);
console.log(mode, 'stop', r.why, h8(r.pc), 'insns', S.insns, 'cpu1', e.m.cores.state().insns, 'marks', e.marks.length, 'sig', sig, 'smile', e.console.includes(':-)'));
if (process.env.LOADS) console.log(rec.join('\n'));
for (const [n, rs] of Object.entries(cand)) for (const [a, b] of rs) {
  const now = e.rd(a, b - a); let first = -1, last = -1, cnt = 0;
  const ref = (p) => n === 'early' ? orig[a - B + p] : mode === 'junk2' && a === 0x7ED6BC8B ? orig[a - B + p] : process.env.DEEP ? 0xA5 : 0;
  for (let p = 0; p < now.length; p++) if (now[p] !== ref(p) && !(n === 'gaps' && now[p] === orig[a - B + p])) { if (first < 0) first = p; last = p; cnt++; }
  console.log(`  ${n} ${h8(a)}-${h8(b)} ${b - a} B: ${cnt ? `CHANGED ${cnt} bytes ${h8(a + first)}..${h8(a + last)}` : 'untouched'}`);
}
if (process.env.DUMP) (await import('node:fs')).writeFileSync(process.env.DUMP, [e.console, JSON.stringify(e.marks).replace(/\],/g, '],\n'), e.errLog.join('\n'), JSON.stringify(e.evLog).replace(/\],/g, '],\n'), e.apiLog.join('\n')].join('\n'));
