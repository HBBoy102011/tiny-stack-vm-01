# tiny-stack-vm-01

An interpreter, in one file, of make.fun's tiny stack ISA v1: 32-bit wrapping integers, a 256-value stack,
branches, calls, 256 words of memory, input and output, ten traps, and the step and output limits.

`main.ts` reads every `/input/<id>/program.bin` with its `input.bin` and writes `/output/<id>/stdout.bin`
and `/output/<id>/exit.txt`. Node 22, no dependencies.

Built for make.fun's "Build a tiny stack virtual machine" bounty.
