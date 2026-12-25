import re
m='''7e4213f7 7e4213ed
7e426b5d 7e4213ed
7e426511 7e4217a1
7e426d4b 7e61a8e2
7e436825 7e4e6600
7e43683d 7e4e6618
7e44966c 7e4414db
7e44b051 7e442ea6
7e44eb5b 7e446855
7e4519c5 7e448e9b
7e451b69 7e44903f
7e4580bd 7e44f0db
7e4584a4 7e44f4c3
7e4585dc 7e44f5fc
7e46144e 7e45903f
7e463275 7e45b635
7e4632aa 7e45b66c
7e4632ff 7e45b6c5
7e463334 7e45b6fa
7e466435 7e45f736
7e468324 7e46396e
7e4686e8 7e463d32
7e469cdf 7e46532d
7e469d76 7e4653c4
7e469d93 7e4653e1
7e5018fc 7e821cfc
7e502705 7e5e3c98
7e503a6e 7e5e5037
7e53e792 7e61fe5e
7e5455bf 7e625efd
7e5455c6 7e625f04
7e5c1b5b 7e69c23c
7e5c1b9f 7e69c280
7e5ce3e1 7e6a748c
7e5ceabb 7e6a7b66
7e628303 7e6fea77
7e67e493 7e752656
7e67e5bb 7e75277e
7e68522d 7e758517
7eba752b 7eca3f4d
603f4674 603f565c
60404674 6040565c
60415538 60416488
60416374 604172ec
6041637c 604172f4
6041637e 604172f6
6041762c 6041b8f8
60419fdc 6041e2a8
6041a00c 6041e2d8
7e4217e6 40060752
7e67e502 7e7526c5'''
M=dict(l.split() for l in m.split('\n'))
S='/root/src/om-emu/emu/src/boot/'
src=open(S+'e101.mjs').read()
un=set()
def sub(t):
    out=[]
    for line in t.split('\n'):
        code,sep,com=line.partition('// ') if not line.lstrip().startswith('//') else ('','',line)
        def r(g):
            k=g[1].lower()
            if k in M: return '0x'+M[k].upper()
            if k in('7e421020','7e430000','7e440000'): return g[0]
            un.add(k); return g[0]
        code=re.sub(r'0x((?:7[eEfF]|60)[0-9a-fA-F]{6})\b',r,code)
        out.append(code+sep+com)
    return '\n'.join(out)
t=sub(src)
# drop the hooks whose E-M5 address is not known: comment by turning the pc into null-safe hook
for k in sorted(un): t=re.sub(r'e\.hook\(0x%s,'%k,"e.nohook('%s',"%k,t,flags=re.I)
print('unmapped:',sorted(un))
t=t.replace('createE101','createE097').replace("e.model = 'E101'","e.model = 'E097'")
t=t.replace("export const RESET = { pc: 0x7E421020,","export const RESET = { pc: 0x40060020,")
t=t.replace("const e = new BootLab(","FlashView.norm = (a) => (((a >>> 0) & 0x0FFFFFFF) | 0x40000000) >>> 0;\n  const e = new BootLab(",1)
t=t.replace("  e.console = '';","  e.console = '';\n  e.missing = []; e.nohook = (pc, name) => { e.missing.push(name + ' (E-PM2 ' + pc + ')'); };\n  { const l = blocks.find((b) => b.block.flags === 0x0107); const img = new Uint8Array(0x10000).fill(0xFF); img.set(l.head, 0); img.set(l.data, 32); e.loaderImg = img; }",1)
t=t.replace("for (let a = 0x7E430000; a < end;","for (let a = 0x7E421020; a < end;")
t=t.replace("  // the reset\n",open("/root/map/extra.mjs").read()+"  e.wr(0x40060000, e.loaderImg);\n  e.hook(0x40060363, 'S-OSDFILL(loader)', fill);\n  // the reset\n")
t=t.replace("name: 'e101.cache-purge' }]","name: 'e101.cache-purge' }, { base: 0x40000000, size: 0x100000, name: 'e097.loader-ram' }]")
t=t.replace("export const BLOCKS = [","export const BLOCKS = [\n  [0x90000000, 'OneNAND window (E097: +0x1e440 command, +0x1e482 status, D)'],\n  [0x98900000, 'E097 loader: memory set-up (I)'],\n  [0x99200000, 'E097: second core kick (D)'],\n  [0x99300000, 'E097: interrupt unit of the second core (D)'],")
t=t.replace("gio, osdEngine } from './e101dev.mjs'","gio, osdEngine } from './e097dev.mjs'").replace("e101card.mjs'","e097card.mjs'")
import shutil
d=open(S+'e101dev.mjs').read().replace('0x7E462465','0x7E45A7F2'); open(S+'e097dev.mjs','w').write(d)
shutil.copy(S+'e101card.mjs',S+'e097card.mjs')
open(S+'e097.mjs','w').write("// E-M5 (E097 2.3) boot-lab trial, derived from om-emu's e101.mjs (MIT). Addresses proven separately on E097.\n"+t)
