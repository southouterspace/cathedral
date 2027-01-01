/**
 * The workshop from a shell, for agents. The work is kept in a file that the app can open.
 *   npx vite-node tools/craft.ts -- church.json look '{"tool":"church","section":"pier"}'
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { begin, openChurch } from '../src/craft/church'
import { see, SIGHTS, type Picture, type Sight } from '../src/craft/sight'
import { fromFile } from '../src/model/store'

const png = ({ w, h, rgb }: Picture) => {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1)
  const chunk = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]) }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const [file, verb = 'look', text = '', to] = process.argv.slice(2).filter(a => a !== '--')
const say = (x: unknown) => console.log(JSON.stringify(x))
if (!file) { say({ error: 'Name a file, then look, try, act, reach, meaning or see.' }); process.exit(1) }
const saved = existsSync(file) ? fromFile(readFileSync(file, 'utf8')) : null, fresh = begin(saved?.design), shop = openChurch(saved ? { design: saved.design, belfry: saved.belfry ?? fresh.belfry, chapels: saved.chapels ?? fresh.chapels } : fresh)
const given = (): never => { try { return JSON.parse(text || '{}') as never } catch { say({ error: 'That is not JSON.' }); process.exit(1) } }
switch (verb) {
  case 'look': say(shop.look(given())); break
  case 'try': say(shop.try(given())); break
  case 'act': { const r = shop.act(given()); if (r.ok) writeFileSync(file, JSON.stringify({ app: 'cathedral', kind: 'bay', version: 1, units: 'pieds du roi, 0.3248 m', name: 'Cathedral', ...shop.now() }, null, 1)); say(r); break }
  case 'reach': { const q = given() as { tool: string; measure: string }; say(shop.reach(q.tool, q.measure)); break }
  case 'meaning': say(shop.meaning(text)); break
  case 'see': { if (!(text in SIGHTS)) { say({ error: `Ways to look: ${JSON.stringify(SIGHTS)}` }); break } const out = to ?? `${text}.png`; writeFileSync(out, png(see(shop.now().design, text as Sight))); say({ picture: out }); break }
  default: say({ error: 'The calls are look, try, act, reach, meaning and see.' })
}
