/**
 * Runs the tests, and proves that it ran them.
 *   bun tools/check/test.ts                      every test
 *   bun tools/check/test.ts --learn              every test, and keeps how long each file took
 *   bun tools/check/test.ts --base origin/main   only what the change since then can reach
 *   bun tools/check/test.ts --base X --quick     of those, as many as take a few seconds, before a push
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { choose, TEST, type Change } from './select'

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? '' : process.argv[i + 1] ?? '' }
const fail = (why: string): never => { console.error(`error: ${why}`); process.exit(1) }
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean)

const TIMES = 'tools/check/timings.json'
const all = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').filter(f => TEST.test(f) && !f.startsWith('node_modules/')).sort()
if (!all.length) fail('no test files were found')

const base = arg('base'), learn = process.argv.includes('--learn')
if (base && learn) fail('--learn times every test, so it cannot go with --base')
const changes = (): Change[] => { const p = git('diff', '-z', '--no-renames', '--name-status', base), out: Change[] = []; for (let i = 0; i < p.length; i += 2) out.push({ how: p[i], file: p[i + 1] }); for (const file of git('ls-files', '-z', '--others', '--exclude-standard')) out.push({ how: 'A', file }); return out }
const choice = base ? choose(all, changes()) : { tests: all, why: 'every test' }

const known = (JSON.parse(readFileSync(TIMES, 'utf8')) as { files: Record<string, number> }).files
let mine = choice.tests
console.log(`Running ${choice.why}.`)
if (process.argv.includes('--quick')) {
  let left = 6000; const all = mine; mine = [...all].sort((a, b) => (known[a] ?? 1000) - (known[b] ?? 1000)).filter(f => (left -= known[f] ?? 1000) >= 0)
  if (mine.length < all.length) console.log(`Running the ${mine.length} quick ones now. \`bun run test\` runs the other ${all.length - mine.length} as well.`)
}
if (!mine.length) process.exit(0)

const dir = mkdtempSync(join(tmpdir(), 'tests-')), list = join(dir, 'files'), report = join(dir, 'report.xml'), seed = arg('seed') || String(1 + Math.floor(Math.random() * 2 ** 31)), began = performance.now()
writeFileSync(list, mine.join('\n'))
declare const Bun: { spawnSync(args: string[], how: object): { exitCode: number | null; resourceUsage: { cpuTime: { total: number | bigint } } } }
// With CI set, Bun refuses test.only.
const bun = (args: string[]) => Bun.spawnSync(['bun', ...args], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, CI: '1' } })
// Running each test once over changes nothing, except that Bun then refuses a retry set in bunfig.toml.
const run = bun(['test', '--parallel', '--rerun-each=1', '--only-failures', `--timings=${TIMES}`, `--seed=${seed}`, '--reporter=junit', '--reporter-junit-suites=flat', `--reporter-outfile=${report}`, `--files-from=${list}`])
const took = (performance.now() - began) / 1000, work = Number(run.resourceUsage.cpuTime.total) / 1e6
if (run.exitCode !== 0) { console.error(`\nTo see it again: bun tools/check/test.ts --seed ${seed}${base ? ` --base ${base}` : ''}\nOne file alone:  bun test --seed=${seed} <file>`); process.exit(run.exitCode || 1) }

// A green run must have run what it was given, all of it, and skipped nothing.
const plain = (s: string) => s.replace(/&(lt|gt|quot|apos|amp);/g, (_, n: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[n]!)
const spent = new Map<string, number>(); let count = 0
for (const [tag] of readFileSync(report, 'utf8').matchAll(/<testcase\b[^>]*>/g)) { const file = plain(/\bfile="([^"]*)"/.exec(tag)?.[1] ?? fail('the report names no file')); count++; spent.set(file, (spent.get(file) ?? 0) + Number(/\btime="([^"]*)"/.exec(tag)?.[1] ?? 0)) }
const missed = mine.filter(f => !spent.has(f)); if (missed.length) fail(`these files ran no tests: ${missed.join(', ')}`)
if (spent.size !== mine.length) fail(`${spent.size} files ran where ${mine.length} were given`)
if (/<skipped\b/.test(readFileSync(report, 'utf8'))) fail('a test was skipped or left to do. A test that should not run should not exist.')
const slow = [...spent].sort((a, b) => b[1] - a[1])
console.log(`${count} tests in ${mine.length} files passed in ${took.toFixed(1)}s, with ${work.toFixed(0)}s of processor, seed ${seed}. Slowest: ${slow.slice(0, 3).map(([f, s]) => `${f} ${s.toFixed(1)}s`).join(', ')}.`)
if (learn) writeFileSync(TIMES, `${JSON.stringify({ version: 1, files: Object.fromEntries([...spent].sort(([a], [b]) => (a < b ? -1 : 1)).map(([f, s]) => [f, Math.round(s * 1000)])) }, null, 2)}\n`)
