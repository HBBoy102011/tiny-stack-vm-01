# tiny-stack-vm-01

An interpreter of make.fun's **tiny stack ISA v1**, written in one TypeScript file (`main.ts`) for Node 22 with no dependencies.

## What it does

`main.ts` scans an input directory for instance folders. For every `/input/<id>/` that contains `program.bin` and `input.bin`, it runs the program and writes:

- `/output/<id>/stdout.bin` — everything the program printed;
- `/output/<id>/exit.txt` — the exit code or trap number, one line.

Both directories can be changed with environment variables:

- `MAKEFUN_INPUT_DIR` (default `/input`);
- `MAKEFUN_OUTPUT_DIR` (default `/output`).

## Run

```bash
node main.ts
```

No install step is needed: the file uses only `node:fs` and `node:path`. Node 22 runs TypeScript directly.

## Machine model

| Resource | Limit |
| --- | --- |
| Integers | 32-bit signed, wrapping |
| Data stack | 256 values |
| Call stack | 64 return addresses |
| Memory | 256 words |
| Output | 65 536 bytes |
| Steps per program | 1 000 000 |

`IN` pushes the next input byte, or `-1` at the end of the input.

## Instruction set

The mnemonics follow the kit's `ISA.md`; the opcode numbers and immediate sizes below match `main.ts`.

| Opcodes | Mnemonic | Notes |
| --- | --- | --- |
| `0x00` | HALT | Exit with code 0 |
| `0x01` | PUSHi8 | 1-byte signed immediate |
| `0x02` | PUSHi32 | 4-byte little-endian immediate |
| `0x03`–`0x07` | POP, DUP, SWAP, OVER, ROT | Stack operations |
| `0x10`–`0x16` | ADD, SUB, MUL, DIV, REM, UDIV, UREM | Arithmetic; DIV/REM are signed, UDIV/UREM unsigned |
| `0x17`, `0x1b` | NEG, NOT | Unary operations |
| `0x18`–`0x1a` | AND, OR, XOR | Bitwise operations |
| `0x1c`–`0x1e` | SHL, SHR, USHR | Shifts; SHR is arithmetic, USHR is logical |
| `0x20`–`0x22` | EQ, LT, LTU | Comparisons, push 0 or 1 |
| `0x30`–`0x32` | JMP, JZ, JNZ | 16-bit signed relative jump |
| `0x33`, `0x34` | CALL, RET | CALL uses a 16-bit absolute address; RET pops the call stack |
| `0x40`, `0x41` | LOAD, STORE | Memory access by address |
| `0x50` | PRINT | Pop a value and print it as a decimal string |
| `0x51` | PUTC | Pop a value and print its low byte |
| `0x52` | IN | Push the next input byte or `-1` |
| `0x53` | EXIT | Pop the exit code (low 8 bits) |

## Traps

A trap stops the program and becomes its exit code.

| Code | Meaning |
| --- | --- |
| 2 | Stack underflow |
| 3 | Stack overflow |
| 4 | Division by zero |
| 5 | Unknown opcode |
| 6 | Memory address out of range |
| 7 | Call depth overflow |
| 8 | RET with an empty call stack |
| 9 | Program counter outside the program or cut-off immediate |
| 10 | Step limit reached |
| 11 | Output limit reached |

## Files

- `main.ts` — the interpreter;
- `package.json` — package metadata;
- `README.md` — this file;
- `LICENSE` — MIT.
