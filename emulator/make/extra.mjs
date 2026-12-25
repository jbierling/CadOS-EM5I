  // S-SCPU (E097): the body's sub-CPU link ([SCPU], request queue 0x7e4611c5, one exchange started at 0x7e4613b7): the
  // exchange is answered at once with an all-zero reply, through the driver's own completion 0x7e461735
  // (command 4 asks its version: below 1.18 the panel set-up asks it to drive the panel's select line while it holds the
  // serial channel that request needs, and never goes on; 1.18 stands for a real body's, which is not known)
  e.hook(0x7E4613B7, 'S-SCPU', () => {
    const req = e.r32(0x6041B32C) >>> 0;
    if (req >= 0x60418A88 && req <= 0x6041B328 && e.r8(req) === 4) { e.w8(req + 258, 1); e.w8(req + 259, 18); }
    e.w8(0x60418A85, 1); e.post(0x7E461735, 0, 0); e.ret(0); });
  e.block(0x9A800000, 'E097: undeclared, plain storage (pc 0x7e817ba0)');
  e.block(0x99100000, 'E097: undeclared, plain storage (pc 0x7e782c34)');
  e.block(0x98A00000, 'E097: undeclared, plain storage (pc 0x7e78992c)');
