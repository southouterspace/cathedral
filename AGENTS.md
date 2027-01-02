# Working on this repository

Bun 1.5 does everything: `bun install`, `bun run check` (types), `bun run lint`, `bun run test`, `bun run build`.
Look at one file with `bun test <file>`, and run types, lint and build together with `bun tools/check/checks.ts`.

Work lands straight on main, behind a flag, and every push to main goes live through Cloudflare. No checks run on GitHub, so run `bun run test` before you push. The push hook runs only the quick tests your change can reach.

## Checks tell the truth

- Never skip a test, retry one, or give one more time. If it fails now and then, it has a bug: `bun test --rerun-each=20 --randomize <file>` shows it.
- A test file that takes over 10 seconds holds up everyone. Split it.
- After the suite changes much, learn the times again with `bun tools/check/test.ts --learn`. The push hook uses them to pick quick tests.

## Tests worth having

A test should fail when the church would be wrong for the person building it, and for no other reason. Do not write tests that only notice change:

- a snapshot or a hash of a mesh, a picture or a whole result
- a copy of a constant, a label or a list from the source
- a count of calls to our own functions
- a class name or the structure of the markup

If such a test fails for a change that broke nothing, delete it and say so in the commit. Never delete one that guards saved designs, the statics, or work shared between workers.
