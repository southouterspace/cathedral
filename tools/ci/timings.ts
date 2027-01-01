/** Learns how long each test file takes from the log of a run on main: gh run view <id> --log | bun tools/ci/timings.ts */
import { readFileSync, writeFileSync } from 'node:fs'

const files: Record<string, number> = {}
for (const [, found] of readFileSync(0, 'utf8').matchAll(/ times (\{.*\})/g)) Object.assign(files, JSON.parse(found))
if (!Object.keys(files).length) throw new Error('That log holds no times. Give it a run of CI on main.')
writeFileSync('tools/ci/timings.json', `${JSON.stringify({ version: 1, files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))) }, null, 2)}\n`)
console.log(`${Object.keys(files).length} files timed`)
