process.env.OM_EMU_MODEL = 'E101';   // the board facts (memory map) are the E-PM2's; every address is E097's
const host = await import('../host/boot.mjs');
const { createE097, tasks } = await import('../src/boot/e097.mjs');
const { R, S, PC, h8 } = await import('../src/boot/bootlab.mjs');
const fw = host.readBin(process.argv[2]);
const ms = Number(process.argv[3] ?? 50);
const e = createE097({ rom: fw.rom, blocks: fw.blocks, log: process.env.V ? (s) => console.log(s) : null });
const t0 = Date.now(), r = e.run({ maxLabMs: ms, maxMs: Number(process.env.WALL ?? 60000) });
console.log('stop', JSON.stringify({ ...r, pc: h8(r.pc) }), 'lab ms', e.labMs().toFixed(2), 'wall', Date.now() - t0, 'insns', S.insns, 'cpu1', JSON.stringify(e.m.cores.state()).slice(0, 200));
console.log('regs', e.regs());
console.log('marks', e.marks.length, e.marks.map((x) => x[0]).join(' ').slice(-600));
console.log('console:\n' + e.console.slice(-3000));
console.log('errors', e.errLog.length, '\n  ' + e.errLog.slice(0, 15).join('\n  '));
console.log('denied', [...new Set(e.denied.map(([d, a, w, pc]) => `${d} ${h8(a)}/${w} pc ${h8(pc)}`))].slice(0, 20).join('\n  '));
console.log('hooks', [...e.hooks.values()].filter((h) => h.count).map((h) => `${h.name} x${h.count}`).join(', '));
console.log('missing', e.missing.join(', '));
for (const c of [0, 1]) try { const by = {}; for (const t of tasks(e, c)) by[t.state] = (by[t.state] || 0) + 1; console.log(`cpu${c} tasks`, JSON.stringify(by)); } catch (x) { console.log(`cpu${c} tasks ?`, x.message); }
console.log('stderr', e.stderrTail(1200));
if (process.env.TASKS) { const { taskReport } = await import('../src/boot/e097.mjs'); console.log(taskReport(e, 0)); }
if (process.env.LOGS) { console.log('i2c', e.i2cLog.map((x) => `ch${x.ch} ${x.tx}/${x.rx ?? ''} ${x.pc.toString(16)}`).join(' ; ')); console.log('sio', JSON.stringify(e.sioLog.slice(0, 20))); console.log('gio pins', [...e.pinReads].map(([a, n]) => a.toString(16) + 'x' + n).join(' ')); }
