/** Which test files a change can reach. Whatever this cannot follow makes every test run: it may say too much, and never too little. */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'

export interface Change { /** One letter, as git gives it: A, M, D, T. */ how: string; file: string }
export interface Choice { tests: string[]; why: string }

export const TEST = /(\.|_)(test|spec)\.[cm]?[jt]sx?$/
const CODE = /^(src|tools)\/.*\.tsx?$/, WORDS = /^(README\.md|\.claude\/.*\.md)$/
/** Changes to the way tests are run reach every test. So does a change to any file that is not code, because tests read those from the disk. */
const ROOTS = /^tools\/check\//
const GAP = String.raw`(?:\s|/\*[\s\S]*?\*/|//[^\n]*\n)*`
/** Every name of a file that an import, an export, a worker or the like loads. A `.` or `..` is a folder's index. */
const LOADED = new RegExp(String.raw`(?:\bfrom|\bimport|\bimport${GAP}\(|\brequire${GAP}\(|\bimportActual${GAP}\(|\bmock${GAP}\(|\bresolve${GAP}\(|\bnew URL${GAP}\()${GAP}['"\x60](\.{1,2}(?:/[^'"\x60?]*)?)['"\x60?]`, 'g')
/** Any other words that look like a file beside this one: too many do no harm. */
const NAMED = /['"`](\.{1,2}\/[^'"`?\s]*)['"`]/g
/** A worker or a picture beside this file, which may leave out the `./`. */
const BESIDE = /\bnew URL\(\s*['"`]([^'"`?:]+)['"`]\s*,\s*import\.meta\.url/g
/** Ways to load a file that words cannot follow. Sounds and pictures may be gathered with a glob: a change to one of those runs every test anyway. */
const BLIND = new RegExp(String.raw`import\.meta\.glob(?!(?:<\w+>)?\(\s*'[^']*\.(?:mp3|wav|png|jpg|webp|svg|glb)')|(?:\bfrom|\bimport|\bimport${GAP}\()${GAP}['"\x60]#|\b(?:import|require)${GAP}\(${GAP}[^'"\x60\s/)]`)
const DISK = /['"](?:node:)?fs(?:\/promises)?['"]|\bBun\.(?:file|Glob)\b/
const isFile = (f: string) => existsSync(f) && statSync(f).isFile()

/** The files that one file loads, or null where a name leads nowhere. */
function loads(file: string, text: string): string[] | null {
  if (BLIND.test(text)) return null
  const out: string[] = [], find = (name: string) => { const at = normalize(join(dirname(file), name)); return [at, `${at}.ts`, `${at}.tsx`, `${at}.js`, `${at}.mjs`, `${at}.d.ts`, `${at}.json`, `${at}/index.ts`, `${at}/index.tsx`].find(isFile) }
  for (const [, name] of text.matchAll(LOADED)) { const hit = find(name); if (!hit) return null; out.push(hit) }
  for (const [, name] of [...text.matchAll(NAMED), ...text.matchAll(BESIDE)]) { const hit = find(name); if (hit) out.push(hit) }
  return out
}

export function choose(all: string[], changes: Change[]): Choice {
  const every = (why: string): Choice => ({ tests: all, why: `every test, because ${why}` })
  const real = changes.filter(c => !WORDS.test(c.file))
  const odd = real.find(c => ROOTS.test(c.file) || !CODE.test(c.file) || !(c.how === 'A' || c.how === 'M'))
  if (odd) return every(`${odd.file} ${odd.how === 'D' ? 'was deleted' : 'changed, and imports cannot say who reads it'}`)
  const changed = new Set(real.map(c => c.file)), known = new Map<string, { next: string[]; disk: boolean }>()
  const tests: string[] = []
  for (const test of all) {
    const seen = new Set([test]), queue = [test]; let hit = changed.size > 0 && changed.has(test), disk = false
    for (const file of queue) {
      let k = known.get(file)
      if (!k) {
        const text = /\.(json|css|mp3|png|glb)$/.test(file) ? '' : readFileSync(file, 'utf8'), next = loads(file, text)
        if (!next) return every(`${file} loads something this cannot find`)
        known.set(file, (k = { next, disk: DISK.test(text) }))
      }
      hit ||= changed.has(file); disk ||= k.disk
      for (const n of k.next) if (!seen.has(n)) { seen.add(n); queue.push(n) }
    }
    // What a test reads from the disk is hidden from its imports, so these always run when any code has changed.
    if (hit || (disk && changed.size > 0)) tests.push(test)
  }
  return { tests, why: `${tests.length} of ${all.length} test files, for ${changed.size} changed source files` }
}
