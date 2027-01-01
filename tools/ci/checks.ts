/** Runs every check at once and prints all that fail, each with the command that shows it again. */
import { spawn } from 'node:child_process'

/** Seconds each may take in CI before the change that slowed it is refused. */
const CHECKS: { name: string; run: string; budget: number }[] = [
  { name: 'types', run: 'bun check --no-script --no-pretty', budget: 10 },
  { name: 'lint', run: 'bun lint --no-script -f agent --max-warnings=0', budget: 10 },
  { name: 'build', run: 'bunx --no-install vite build --logLevel warn', budget: 20 },
]
const done = await Promise.all(CHECKS.map(c => new Promise<{ name: string; run: string; budget: number; code: number | null; out: string; took: number }>(ok => {
  const began = performance.now(), p = spawn(c.run, { shell: true, env: { ...process.env, NO_COLOR: '1' } }); let out = ''
  p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (out += d)); p.on('error', e => (out += e.message))
  p.on('close', code => ok({ ...c, code, out, took: (performance.now() - began) / 1000 }))
})))
let bad = false
for (const { name, run, budget, code, out, took } of done) {
  const slow = !!process.env.CI && took > budget; bad ||= code !== 0 || slow
  console.log(`${code === 0 ? 'passed' : 'FAILED'}  ${name}  ${took.toFixed(1)}s`)
  if (code !== 0) console.log(`${out.trim()}\nTo see it again: ${run}\n`)
  if (slow) console.log(`error: ${name} may take ${budget}s. Find what slowed it.\n`)
}
process.exit(bad ? 1 : 0)
