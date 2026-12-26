/** Quick pictures while carving: node look.mjs <saint> out.png [cam=40 el=1.4 aim=1.4 fov=9 w=500 h=800 spp=32 side=0] ... several views are split by commas. */
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { script } from './saints.mjs'
const [id, out, ...views] = process.argv.slice(2), bob = process.env.BOB ?? 'bob', dir = mkdtempSync(join(tmpdir(), 'look-'))
const sets = (views.length ? views.join(' ') : 'cam=0').split(',').map(v => Object.fromEntries(v.trim().split(/\s+/).filter(Boolean).map(p => p.split('='))))
const run = (cmd, args) => new Promise((ok, no) => { const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('exit', c => (c ? no(new Error(`${cmd} ${c}`)) : ok())) })
const files = await Promise.all(sets.map(async (s, i) => {
  const v = { cam: 0, el: 1.0, aim: 0.95, fov: 26, w: 500, h: 800, spp: 32, dist: 5.2, side: 0, ...s }, f = join(dir, `${i}.pipe`), png = join(dir, `${i}.png`), a = (v.cam * Math.PI) / 180
  writeFileSync(f, `${script(id)}
light("area", at=(-2.4, -3.0, 3.6), look=(0, 0, 1), power=420, size=0.8)
light("area", at=(3.0, -2.0, 1.6), look=(0, 0, 1), power=40, size=2)
world(color=(0.25, 0.27, 0.3))
camera((${v.dist * Math.sin(a) + +v.side}, ${-v.dist * Math.cos(a)}, ${v.el}), (${v.side}, 0, ${v.aim}), fov=${v.fov})
render(size=(${v.w}, ${v.h}), spp=${v.spp}, ground=false)
`)
  await run(bob, ['eval', '-q', '--render', png, f])
  return png
}))
await run('ffmpeg', ['-v', 'error', '-y', ...files.flatMap(f => ['-i', f]), ...(files.length > 1 ? ['-filter_complex', `hstack=inputs=${files.length}`] : []), out])
