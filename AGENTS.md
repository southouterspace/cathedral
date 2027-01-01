# Working on this repository

Bun 1.5 does everything: `bun install`, `bun run check` (types), `bun run lint`, `bun run test`, `bun run build`.
Look at one file with `bun test <file>`, and run what CI runs with `bun tools/ci/checks.ts` and `bun tools/ci/test.ts`.

## Checks tell the truth

- Every pull request runs every test. Never skip one, retry one, or give one more time. If it fails now and then, it has a bug: `bun test --rerun-each=20 --randomize <file>` shows it.
- CI refuses a part that uses more processor than its budget in `tools/ci/test.ts`. Make the slow thing faster. Never raise the budget.
- A test file that takes over 10 seconds holds up everyone. Split it.
- After the suite changes much, learn the times again from a run on main: see `tools/ci/timings.ts`.

## Tests worth having

A test should fail when the church would be wrong for the person building it, and for no other reason. Do not write tests that only notice change:

- a snapshot or a hash of a mesh, a picture or a whole result
- a copy of a constant, a label or a list from the source
- a count of calls to our own functions
- a class name or the structure of the markup

If such a test fails for a change that broke nothing, delete it and say so in the commit. Never delete one that guards saved designs, the statics, or work shared between workers.
