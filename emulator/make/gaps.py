import re,struct,collections
M=1<<32
d=open('/root/work/e097blocks/block0_0100.bin','rb').read();B=0x7E421020;E=B+len(d)
segs=[('head (entry, log)',0x7E421000,0x7E4219B1,'loader'),('kernel range',0x7E430000,0x7E4EEF60,'loader'),
('data image',0x7EA0C000,0x7EA217E0,'loader'),('2nd data image',0x7EA24800,0x7EA26C64,'loader'),
('segment 1',0x7E517000,0x7E9DF718,'boot task 7e441eef'),('segment 2',0x7EA27000,0x7ED6BC88,'Usr1 7e5e64b6'),
('segment 3',0x7EDC3000,0x7F013818,'Usr1 7e5e6580'),('part 4',0x7F043000,0x7F065CC8,'7e5e67d2'),('part 5',0x7F0CB000,0x7F13ECC8,'7e5e6851'),
('SRAM image',0x7F14B000,0x7F14B820,'loader')]
segs.sort(key=lambda s:s[1])
regs=[];p=B
for n,a,b,w in segs:
    if a>p: regs.append(('gap',p,a))
    regs.append((n,a,b)); p=b
regs.append(('gap',p,E))
fill=[(0x7e43008a,32630),(0x7e438010,32752),(0x7e44006a,3990),(0x7e4c2a64,328)]
look=[(a,b,'gap') for n,a,b in regs if n=='gap']+[(a,a+l,'filler in kernel range') for a,l in fill]
hits=collections.defaultdict(list)
num=re.compile(r'(-?\d{7,10}|0x[0-9a-f]{7,8})')
fnre=re.compile(r'^([0-9a-f]{8}):\s+(\S+)\s*(.*)$')
for line in open('/root/map/em5/functions.txt'):
    m=fnre.match(line)
    if not m: continue
    pc=int(m[1],16); ops=m[3].split('<')[0]
    for t in num.findall(ops):
        v=(int(t,16) if 'x' in t else int(t,10))%M
        for al in (0,0x40000000,0x80000000):
            w=(v-al)%M
            if B-0x20<=w<E:
                for i,(a,b,k) in enumerate(look):
                    if a<=w<b: hits[i].append((pc,m[2],v,ops))
def inreg(x):
    for n,a,b in regs:
        if a<=x<b: return n
# aligned words, only inside loaded space
words=collections.defaultdict(list)
for i in range(0,len(d)-3):
    v=struct.unpack_from('<I',d,i)[0]
    if (B+i)&3: continue
    if B<=v<E or B<=v-0x40000000<E:
        w=v if v<E else v-0x40000000
        for j,(a,b,k) in enumerate(look):
            if a<=w<b: words[j].append((B+i,v))
if __name__=='__main__':
    print('-- map'); 
    for n,a,b in regs:
        c=d[max(a,B)-B:b-B]; ff=c.count(255)
        print('%-18s %08x-%08x %9d  0xFF %5.1f%%'%(n,a,b,b-a,100*ff/len(c)))
    for i,(a,b,k) in enumerate(look):
        c=d[max(a,B)-B:b-B]
        print('\n%s %08x-%08x size %d nonFF %d; code refs %d; aligned words %d (chance ~%.0f)'%(k,a,b,b-a,len(c)-c.count(255),len(hits[i]),len(words[i]),2*len(d)/4*(b-a)/M))
        for h in hits[i][:10]: print('   code %08x %s %08x  %s  [%s]'%(h[0],h[1],h[2],h[3][:50],inreg(h[0])))
        for h in words[i][:6]: print('   word %08x = %08x [%s]'%(h[0],h[1],inreg(h[0])))
