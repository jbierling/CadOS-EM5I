// play097 FIRMWARE OUTDIR STEP...  steps: KEY (press 150 ms, release, 500 ms), w:MS, walk:KEY:N (press KEY up to N times, a shot after each,
// OUTDIR/walk-KEY-NNN.png, until the screen stays the same), shot:NAME
process.env.OM_EMU_MODEL = 'E101';
const { readFileSync } = await import('node:fs');
const host = await import('../host/boot.mjs');
const { createE097 } = await import('../src/boot/e097.mjs');
const { compose } = await import('../src/boot/e101screen.mjs');
const { SUB, UNIT, press, release } = await import('../src/boot/e097keys.mjs');
const [, , file, out, ...steps] = process.argv;
const fw = host.readBin(file);
// PATCH=FILE: a JSON list of [address, hex] laid over the main program first
if (process.env.PATCH) { const m = fw.blocks.find((b) => b.block.flags === 0x0100).data; for (const [a, h] of JSON.parse(readFileSync(process.env.PATCH, 'utf8'))) m.set(Buffer.from(h, 'hex'), a - 0x7E421020); }
const e = createE097({ rom: fw.rom, blocks: fw.blocks });
const run = (ms) => { const r = e.run({ maxLabMs: ms, maxMs: 60000 }); if (r.why !== 'labtime') console.log('  stop', r.why, r.fault ?? '', (r.pc >>> 0).toString(16), Object.entries(r).filter(([, x]) => typeof x !== 'object').map(([a, b]) => a + '=' + b).join(' ')); return r.why; };
if (process.env.KEYLOG) { const { R } = await import('../src/core/cpu.mjs'); for (const p of [0x7E5EC06D, 0x7E5EC7A2, 0x7E5ECC0E, 0x7E5EEB4D]) e.hook(p, 'keylog', () => console.log('  key', p.toString(16), e.labMs().toFixed(0), [...R].slice(0, 8).map((x) => (x >>> 0).toString(16)).join(' '))); }
run(1500);
for (const s of steps) {
  const [k, v] = s.split(':'), before = e.evLog.length;
  if (k === 'w') run(Number(v));
  else if (k === 'shot') { const f = compose(e); host.writePng(`${out}/${v}.png`, f); console.log('shot', v, new Set(f.rgb).size); }
  else if (k === 'walk') {
    const n = Number(s.split(':')[2]); let last = '';
    for (let i = 0; i <= n; i++) {
      const f = compose(e), h = Buffer.from(f.rgb).toString('base64'); if (h === last) { console.log('walk ends after', i - 1); break; } last = h;
      host.writePng(`${out}/walk-${v}-${String(i).padStart(3, '0')}.png`, f); press(e, v); run(120); release(e, v); run(250);
    }
  } else if (k in UNIT || k in SUB) { press(e, k); run(150); release(e, k); const why = run(500); console.log(k, why); }
  else throw new Error(`unknown step ${s}`);
}
