process.env.OM_EMU_MODEL = 'E101';
const fs = await import('node:fs');
const host = await import('../host/boot.mjs');
const { createE097, tasks } = await import('../src/boot/e097.mjs');
const { buildFat16 } = await import('../src/boot/e097card.mjs');
const { R, S, h8 } = await import('../src/boot/bootlab.mjs');
const fw = host.readBin(process.argv[2]); const card = buildFat16(host.folderTree(process.argv[3])).img;
if (process.env.HURT) { const l = fw.blocks.find((b) => b.block.flags === 0x0107); l.data[0x5000] ^= 0xff; }
const ok = process.argv[5] !== 'no-ok';
const e = createE097({ rom: fw.rom, blocks: fw.blocks, card, flashWrites: true, log: process.env.V ? (s) => { if (/flash/.test(s)) console.log(s); } : null });
// the OK button through the firmware's own key query 0x7e5ebb4b(d0 = key 4): held
if (ok) e.hook(0x7E5EBB4B, 'OK held', () => { if ((R[0] >>> 0) === 4) e.ret(0); });
const W = { 0x7e5e6cab: 'update flag byte cleared (OK held)', 0x7e5e619b: 'start task takes the UPDATE branch', 0x7e5e61a4: 'start task takes the NORMAL branch', 0x7e5e620a: 'updater task started',
  0x7e5e64b6: 'segment 2 load', 0x7e5e6580: 'segment 3 load', 0x7e623a56: 'FIRMUP_CLI body', 0x7e623b05: 'update file found on the card', 0x7e623eca: 'FIRMUP_SRV body' };
for (const [p, n] of Object.entries(W)) { let c = 0; const old = e.hooks.get(Number(p)); e.hook(Number(p), n, (...a) => { if (!c++) console.log(`${e.labMs().toFixed(2)} ms  ${h8(p)}  ${n}`); if (old) return old.fn(...a); }); }
const r = e.run({ maxLabMs: Number(process.argv[4] ?? 3000), maxMs: Number(process.env.WALL ?? 50000) });
console.log('stop', r.why, h8(r.pc), 'lab', e.labMs().toFixed(0), 'insns', S.insns);
console.log(e.console.slice(-1500)); console.log('card', e.card?.reads, 'reads', e.card?.writes, 'writes'); console.log('errors', e.errLog.slice(0, 5).join(' ; '));
console.log('flash log', e.flashLog.length, e.flashLog.slice(0, 12).join('\n  ')); console.log('denied', e.denied.slice(0, 5).map((d) => d.map(String).join(' ')).join(';'), e.stderrTail(300));
console.log('ALL FLASH\n' + e.flashLog.join('\n'));
{ const { readdirSync } = await import('node:fs'); const dir = process.argv[3] + '/DCOLYMP/'; const fresh = host.readBin(dir + readdirSync(dir)[0]);   // the file on the card
  const big = e.flashWrites.filter(([a, d]) => d.length >= 0x1000);
  for (const b of fresh.blocks) { const img = Buffer.concat([Buffer.from(b.head), Buffer.from(b.data)]); const a0 = ((b.block.load & 0x0fffffff) | 0x40000000) >>> 0;
    const now = Buffer.from(e.flash.read(b.block.load, img.length)); let diff = 0, first = -1; for (let i = 0; i < img.length; i++) if (img[i] !== now[i]) { if (first < 0) first = i; diff++; }
    const touched = e.flashWrites.some(([a, d]) => a < a0 + img.length && a + d.length > a0);
    console.log('block', b.name, h8(b.block.load), 'len', h8(img.length), 'written by the updater:', touched, 'differs from the card file:', diff, first >= 0 ? 'first +' + first.toString(16) : ''); } }
