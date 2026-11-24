// tiny-stack-vm-01: an interpreter of make.fun's tiny stack ISA (ISA.md v1), node22, main.ts.
// Runs every /input/<id>/program.bin on its input.bin and writes /output/<id>/stdout.bin and exit.txt.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAXS = 256, MAXC = 64, MAXM = 256, MAXO = 65536, MAXSTEP = 1000000;

// opcode validity and immediate length, one table each (unknown opcodes trap 5)
const OK = new Uint8Array(256), IMM = new Uint8Array(256);
for (let b = 0; b < 8; b++) OK[b] = 1;
for (let b = 0x10; b < 0x1f; b++) OK[b] = 1;
for (let b = 0x20; b < 0x23; b++) OK[b] = 1;
for (let b = 0x30; b < 0x35; b++) OK[b] = 1;
OK[0x40] = OK[0x41] = 1;
for (let b = 0x50; b < 0x54; b++) OK[b] = 1;
IMM[0x01] = 1;
IMM[0x02] = 4;
IMM[0x30] = IMM[0x31] = IMM[0x32] = IMM[0x33] = 2;

// run(program, input) -> { out: Uint8Array, code: number }; a trap's code is the exit code.
// The traps, as ISA.md numbers them: 2 underflow, 3 overflow, 4 divide by zero, 5 unknown opcode,
// 6 memory address, 7 call depth, 8 RET empty, 9 pc outside or immediate cut off, 10 steps, 11 output.
function run(p, inp) {
  const n = p.length;
  const D = new Int32Array(MAXS), C = new Int32Array(MAXC), M = new Int32Array(MAXM);
  const out = new Uint8Array(MAXO);
  let sp = 0, cp = 0, pc = 0, ip = 0, ol = 0, steps = 0;
  const end = (code) => ({ out: out.slice(0, ol), code });

  for (;;) {
    if (steps === MAXSTEP) return end(10); // step limit
    if (pc < 0 || pc >= n) return end(9); // pc outside the program
    const op = p[pc];
    if (OK[op] !== 1) return end(5); // unknown opcode
    const imm = IMM[op];
    if (pc + imm >= n) return end(9); // immediate cut off by the end
    steps++;
    const next = pc + 1 + imm;
    pc = next;

    // unary stack ops first: 0x17 NEG, 0x1b NOT, 0x03 POP, 0x04 DUP, 0x52 IN
    if (op === 0x17 || op === 0x1b || op === 0x03) {
      if (sp < 1) return end(2);
      if (op === 0x03) sp--;
      else D[sp - 1] = op === 0x17 ? -D[sp - 1] | 0 : ~D[sp - 1];
      continue;
    }
    if (op === 0x04) {
      if (sp < 1) return end(2);
      if (sp === MAXS) return end(3);
      D[sp] = D[sp - 1];
      sp++;
      continue;
    }
    if (op === 0x52) {
      if (sp === MAXS) return end(3);
      D[sp++] = ip < inp.length ? inp[ip++] : -1;
      continue;
    }

    switch (op) {
      case 0x00:
        return end(0);
      case 0x01:
        if (sp === MAXS) return end(3);
        D[sp++] = (p[next - 1] << 24) >> 24;
        continue;
      case 0x02:
        if (sp === MAXS) return end(3);
        D[sp++] = p[next - 4] | (p[next - 3] << 8) | (p[next - 2] << 16) | (p[next - 1] << 24);
        continue;
      case 0x05: { // SWAP
        if (sp < 2) return end(2);
        const t = D[sp - 1];
        D[sp - 1] = D[sp - 2];
        D[sp - 2] = t;
        continue;
      }
      case 0x06: // OVER
        if (sp < 2) return end(2);
        if (sp === MAXS) return end(3);
        D[sp++] = D[sp - 3];
        continue;
      case 0x07: { // ROT
        if (sp < 3) return end(2);
        const a = D[sp - 3];
        D[sp - 3] = D[sp - 2];
        D[sp - 2] = D[sp - 1];
        D[sp - 1] = a;
        continue;
      }
      case 0x30: // JMP
        pc = next + ((p[next - 2] | (p[next - 1] << 8)) << 16 >> 16);
        continue;
      case 0x31:
      case 0x32: {
        if (sp < 1) return end(2);
        const rel = ((p[next - 2] | (p[next - 1] << 8)) << 16) >> 16;
        const v = D[--sp];
        if (op === 0x31 ? v === 0 : v !== 0) pc = next + rel;
        continue;
      }
      case 0x33: // CALL
        if (cp === MAXC) return end(7);
        C[cp++] = next;
        pc = p[next - 2] | (p[next - 1] << 8);
        continue;
      case 0x34: // RET
        if (cp === 0) return end(8);
        pc = C[--cp];
        continue;
      case 0x40: { // LOAD
        if (sp < 1) return end(2);
        const a = D[sp - 1];
        if (a < 0 || a >= MAXM) return end(6);
        D[sp - 1] = M[a];
        continue;
      }
      case 0x41: { // STORE
        if (sp < 2) return end(2);
        const a = D[sp - 1];
        if (a < 0 || a >= MAXM) return end(6);
        M[a] = D[sp - 2];
        sp -= 2;
        continue;
      }
      case 0x50: { // PRINT
        if (sp < 1) return end(2);
        const s = String(D[sp - 1]);
        if (ol + s.length > MAXO) return end(11);
        for (let i = 0; i < s.length; i++) out[ol++] = s.charCodeAt(i);
        sp--;
        continue;
      }
      case 0x51: // PUTC
        if (sp < 1) return end(2);
        if (ol + 1 > MAXO) return end(11);
        out[ol++] = D[--sp] & 255;
        continue;
      case 0x53: // EXIT
        if (sp < 1) return end(2);
        return end(D[--sp] & 255);
    }

    // every remaining opcode is binary arithmetic, comparison or a bitwise op
    if (sp < 2) return end(2);
    const b = D[sp - 1], a = D[sp - 2];
    let r;
    switch (op) {
      case 0x10: r = a + b | 0; break;
      case 0x11: r = a - b | 0; break;
      case 0x12: r = Math.imul(a, b); break;
      case 0x13:
        if (b === 0) return end(4);
        r = a === -2147483648 && b === -1 ? a : a / b | 0;
        break;
      case 0x14:
        if (b === 0) return end(4);
        r = b === -1 ? 0 : a % b | 0;
        break;
      case 0x15:
        if (b === 0) return end(4);
        r = Math.floor((a >>> 0) / (b >>> 0)) | 0;
        break;
      case 0x16:
        if (b === 0) return end(4);
        r = (a >>> 0) % (b >>> 0) | 0;
        break;
      case 0x18: r = a & b; break;
      case 0x19: r = a | b; break;
      case 0x1a: r = a ^ b; break;
      case 0x1c: r = a << (b & 31); break;
      case 0x1d: r = a >> (b & 31); break;
      case 0x1e: r = (a >>> (b & 31)) | 0; break;
      case 0x20: r = a === b ? 1 : 0; break;
      case 0x21: r = a < b ? 1 : 0; break;
      default: r = (a >>> 0) < (b >>> 0) ? 1 : 0; // LTU
    }
    sp--;
    D[sp - 1] = r;
  }
}

const ids = readdirSync(IN).sort();
for (const id of ids) {
  const dir = join(IN, id);
  let program, input;
  try {
    program = new Uint8Array(readFileSync(join(dir, 'program.bin')));
    input = new Uint8Array(readFileSync(join(dir, 'input.bin')));
  } catch {
    continue; // not an instance directory
  }
  const r = run(program, input);
  mkdirSync(join(OUT, id), { recursive: true });
  writeFileSync(join(OUT, id, 'stdout.bin'), r.out);
  writeFileSync(join(OUT, id, 'exit.txt'), r.code + '\n');
}
