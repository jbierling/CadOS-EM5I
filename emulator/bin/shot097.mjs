process.env.OM_EMU_MODEL = 'E101';
const host = await import('../host/boot.mjs');
const { createE097 } = await import('../src/boot/e097.mjs');
const { compose } = await import('../src/boot/e101screen.mjs');
const fw = host.readBin(process.argv[2]);
const e = createE097({ rom: fw.rom, blocks: fw.blocks });
const r = e.run({ maxLabMs: 3000, maxMs: 40000 });
console.log(r.why, 'osd runs', e.osd.runs, 'events', e.evLog.length, e.evLog.slice(-5).join(' '), 'last osd notes', e.osd.log.slice(0, 5));
console.log('quick start:', e.fastLog.join(' | ')); console.log('api:', e.apiLog.join(' ; ').slice(0, 900)); console.log('take/pins', [...e.pinReads].map(([a, n]) => a.toString(16) + 'x' + n).join(' '));
try { const f = compose(e); host.writePng('/tmp/m5.png', f); console.log('shot', f.w, f.h, new Set(f.rgb).size); } catch (x) { console.log('compose', x.message); }
