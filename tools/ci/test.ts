/**
 * Runs the tests as CI does, and proves that it ran them.
 *   bun tools/ci/test.ts                      every test
 *   bun tools/ci/test.ts --shard 2/5          the second of five parts
 *   bun tools/ci/test.ts --stress HEAD^1      every test, and those new or changed since then many times over
 *   bun tools/ci/test.ts --base origin/main   only what the change since then can reach. For a quick look, never a gate
 *   bun tools/ci/test.ts --base X --quick     of those, as many as take a few seconds, before a push
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { choose, TEST, type Change } from './select'
import { share } from './share'

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? '' : process.argv[i + 1] ?? '' }
const fail = (why: string): never => { console.error(`error: ${why}`); process.exit(1) }
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean)

const TIMES = 'tools/ci/timings.json'
/**
 * Seconds of processor a part may use before the change that slowed it is refused. Time by the clock would also rise on a
 * busy runner, and a check must not fail for that. Lower it when the tests get faster; never raise it to get a green.
 */
const BUDGET = 60
/** A file slower than this by the clock is named as a warning, before it holds up its part. */
const SLOW = 20

const all = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').filter(f => TEST.test(f) && !f.startsWith('node_modules/')).sort()
if (!all.length) fail('no test files were found')

const base = arg('base'), stress = arg('stress')
if (base && process.env.CI) fail('--base leaves tests out, so it is not for CI')
const changes = (): Change[] => { const p = git('diff', '-z', '--no-renames', '--name-status', base || stress), out: Change[] = []; for (let i = 0; i < p.length; i += 2) out.push({ how: p[i], file: p[i + 1] }); for (const file of git('ls-files', '-z', '--others', '--exclude-standard')) out.push({ how: 'A', file }); return out }
const since = base || stress ? changes() : [], choice = base ? choose(all, since) : { tests: all, why: 'every test' }

const [nth, of] = (arg('shard') || '1/1').split('/').map(Number)
if (!(nth >= 1 && nth <= of)) fail(`there is no part ${arg('shard')}`)
const known = (JSON.parse(readFileSync(TIMES, 'utf8')) as { files: Record<string, number> }).files, parts = share(choice.tests, known, of)
// Every part works out all the parts from the same commit, so each can see that none is left out and none is done twice.
const dealt = parts.flat().sort()
if (dealt.join() !== [...choice.tests].sort().join()) fail('the parts do not add up to the tests chosen')
let mine = parts[nth - 1]
console.log(`Running ${choice.why}. Part ${nth} of ${of} has ${mine.length} files.`)
if (process.argv.includes('--quick')) {
  let left = 6000; const all = mine; mine = [...all].sort((a, b) => (known[a] ?? 1000) - (known[b] ?? 1000)).filter(f => (left -= known[f] ?? 1000) >= 0)
  if (mine.length < all.length) console.log(`Running the ${mine.length} quick ones now. CI runs the other ${all.length - mine.length}.`)
}
if (!mine.length) process.exit(0)

const dir = mkdtempSync(join(tmpdir(), 'tests-')), list = join(dir, 'files'), report = join(dir, 'report.xml'), seed = arg('seed') || String(1 + Math.floor(Math.random() * 2 ** 31)), began = performance.now()
writeFileSync(list, mine.join('\n'))
declare const Bun: { spawnSync(args: string[], how: object): { exitCode: number | null; resourceUsage: { cpuTime: { total: number | bigint } } } }
// With CI set, Bun refuses test.only, here as well as there.
const bun = (args: string[]) => Bun.spawnSync(['bun', ...args], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, CI: '1' } })
// Running each test once over changes nothing, except that Bun then refuses a retry set in bunfig.toml.
const run = bun(['test', '--parallel', '--rerun-each=1', '--only-failures', `--timings=${TIMES}`, `--seed=${seed}`, '--reporter=junit', '--reporter-junit-suites=flat', `--reporter-outfile=${report}`, `--files-from=${list}`])
const took = (performance.now() - began) / 1000, work = Number(run.resourceUsage.cpuTime.total) / 1e6
if (run.exitCode !== 0) { console.error(`\nTo see it again: bun tools/ci/test.ts --seed ${seed}${arg('shard') ? ` --shard ${arg('shard')}` : ''}${base ? ` --base ${base}` : ''}\nOne file alone:  bun test --seed=${seed} <file>`); process.exit(run.exitCode || 1) }

// A green run must have run what it was given, all of it, and skipped nothing.
const plain = (s: string) => s.replace(/&(lt|gt|quot|apos|amp);/g, (_, n: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[n]!)
const spent = new Map<string, number>(); let count = 0
for (const [tag] of readFileSync(report, 'utf8').matchAll(/<testcase\b[^>]*>/g)) { const file = plain(/\bfile="([^"]*)"/.exec(tag)?.[1] ?? fail('the report names no file')); count++; spent.set(file, (spent.get(file) ?? 0) + Number(/\btime="([^"]*)"/.exec(tag)?.[1] ?? 0)) }
const missed = mine.filter(f => !spent.has(f)); if (missed.length) fail(`these files ran no tests: ${missed.join(', ')}`)
if (spent.size !== mine.length) fail(`${spent.size} files ran where ${mine.length} were given`)
if (/<skipped\b/.test(readFileSync(report, 'utf8'))) fail('a test was skipped or left to do. A test that should not run should not exist.')
console.log(`times ${JSON.stringify(Object.fromEntries([...spent].map(([f, s]) => [f, Math.round(s * 1000)])))}`)
const slow = [...spent].sort((a, b) => b[1] - a[1]), line = `${count} tests in ${mine.length} files passed in ${took.toFixed(1)}s, with ${work.toFixed(0)}s of processor, part ${nth} of ${of}, seed ${seed}. Slowest: ${slow.slice(0, 3).map(([f, s]) => `${f} ${s.toFixed(1)}s`).join(', ')}.`
console.log(line); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`)
// A test that is new or rewritten must pass many times, in many orders, before it can stand in anyone's way.
if (stress) {
  const rounds = new Map<number, string[]>()
  for (const { how, file } of since) if ((how === 'A' || how === 'M') && mine.includes(file)) { const s = spent.get(file)!, times = s > 4 ? 3 : s > 1 ? 5 : 20; rounds.set(times, [...(rounds.get(times) ?? []), file]) }
  for (const [times, files] of rounds) {
    // Running again within one go keeps the order, so each go has a seed of its own.
    const orders = Math.min(5, times), each = times / orders
    for (let i = 1; i <= orders; i++) {
      const again = Number(seed) + i, r = bun(['test', '--parallel', '--only-failures', `--rerun-each=${each}`, `--seed=${again}`, ...files.map(f => `./${f}`)])
      if (r.exitCode !== 0) fail(`a new or changed test does not pass every time. To see it again: bun test --rerun-each=${each} --seed=${again} <file>`)
    }
    console.log(`New or changed, and passed ${times} times over, in ${orders} orders: ${files.join(', ')}`)
  }
}
if (process.env.CI) {
  for (const [f, t] of slow) if (t > SLOW) console.log(`::warning file=${f}::${f} took ${t.toFixed(1)}s. Split it, or make it faster, before it holds up every pull request.`)
  if (work > BUDGET) fail(`part ${nth} used ${work.toFixed(0)}s of processor and may use ${BUDGET}s. Make the slowest files faster.`)
}
