# tiny-stack-vm-01

An interpreter of make.fun's tiny stack ISA v1, in one file: wrapping 32-bit integers, a 256-value stack,
calls, 256 memory words, input and output, the ten traps and the step and output limits.

`main.ts` runs each `/input/<id>/program.bin` on its `input.bin` and writes `/output/<id>/stdout.bin`
and `exit.txt`. Node 22, no dependencies.
