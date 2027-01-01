/**
 * The workshop from a shell, for agents. The work is kept in a file that the app can open.
 *   npx vite-node tools/craft.ts -- church.json look '{"tool":"church","section":"pier"}'
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { begin, openChurch } from '../src/craft/church'
import { paintFor } from '../src/craft/paint'
import { sheet } from '../src/craft/sheet'
import { see, SIGHTS, type Eye, type Picture, type Sight } from '../src/craft/sight'
import { fromFile } from '../src/model/store'

const png = ({ w, h, rgb }: Picture) => {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1)
  const chunk = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]) }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const [file, verb = 'look', text = '', to] = process.argv.slice(2).filter(a => a !== '--')
const say = (x: unknown) => console.log(JSON.stringify(x))
if (!file) { say({ error: 'Name a file, then look, try, act, weigh, reach, matter, meaning, teaches, walk, see or trace.' }); process.exit(1) }
const saved = existsSync(file) ? fromFile(readFileSync(file, 'utf8')) : null, fresh = begin(saved?.design), shop = openChurch(saved ? { design: saved.design, belfry: saved.belfry ?? fresh.belfry, chapels: saved.chapels ?? fresh.chapels, seating: saved.seating ?? fresh.seating, sanctuary: saved.sanctuary ?? fresh.sanctuary, mosaic: saved.mosaic ?? [] } : fresh)
// What no tool here shapes, such as the organ and the land, is handed on untouched.
const { name: _name, design: _design, ...rest } = saved ?? { name: '', design: null }
const given = (): never => { try { return JSON.parse(text || '{}') as never } catch { say({ error: 'That is not JSON.' }); process.exit(1) } }
switch (verb) {
  case 'look': say(shop.look(given())); break
  case 'try': say(shop.try(given())); break
  case 'act': { const r = shop.act(given()); if (r.ok) writeFileSync(file, JSON.stringify({ app: 'cathedral', kind: 'bay', version: 1, units: 'pieds du roi, 0.3248 m', name: saved?.name ?? 'Cathedral', ...rest, ...shop.now() }, null, 1)); say(r); break }
  case 'reach': { const q = given() as { tool: string; measure: string }; say(shop.reach(q.tool, q.measure)); break }
  case 'weigh': say(shop.weigh(given())); break
  case 'matter': say(shop.matter(text)); break
  case 'meaning': say(shop.meaning(text)); break
  case 'teaches': say(shop.teaches()); break
  case 'walk': say(shop.walk(text || undefined)); break
  case 'see': {
    // A way to look, a place by its id, or an eye of one's own.
    const stand = text.startsWith('{') ? (given() as Eye) : text in SIGHTS ? (text as Sight) : shop.before(text)
    if (!stand || (typeof stand === 'object' && ![stand.from, stand.to].every(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)))) { say({ error: 'Name a way to look, the id of a window, a statue or a surface, or give {"from":[x,y,z],"to":[x,y,z],"wide":55}.', ways: SIGHTS }); break }
    const out = to ?? `${text.replace(/[^\w]+/g, '-').slice(0, 40)}.png`; writeFileSync(out, png(see(shop.now(), stand, 900, 900, await paintFor(shop.now())))); say({ picture: out, ...(typeof stand === 'object' ? { eye: stand } : {}) }); break
  }
  case 'trace': { const on = text || 'west rose', p = sheet(shop.now(), on), out = to ?? `${on.replace(/[^\w]+/g, '-')}.png`; if (!p) { say({ error: `Nothing is drawn in "${on}".`, places: ['west rose', 'transept roses'] }); break } writeFileSync(out, p); say({ picture: out, left: 'the carved stone', right: 'its lines and crossings by name; what reaches nothing is dashed in red' }); break }
  default: say({ error: 'The calls are look, try, act, weigh, reach, matter, meaning, teaches, walk, see and trace.' })
}
