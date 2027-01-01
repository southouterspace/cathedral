import { useEffect, useMemo, useRef, useState } from 'react'
import type { BayDesign } from '../model/params'
import { Button, Disclosure, Facts, Panel, Segmented, Tile, Tiles } from '../ui/kit'
import type { SetMasonry } from './Controls'
import type { MasonryDesign } from './design'
import { grainOf } from './grain'
import { HUES, LIGHT_TO_DARK, NO_STONES, PLACES, quarry, quarryAt, rockAt, rockOfQuarry, STONE_KEYS, type Hue, type Quarry, type StonePlace } from './quarries'

const drawn = new Map<string, ImageData>()
/** A piece of the stone, as it looks sawn flat: so many metres across. */
export function Swatch({ q, polished = false, across = 0.5, wide = 132, high = 96 }: { q: Quarry; polished?: boolean; across?: number; wide?: number; high?: number }) {
  const at = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = at.current?.getContext('2d'), key = `${q.id} ${polished} ${across} ${wide} ${high}`; if (!c) return
    const old = drawn.get(key); if (old) { c.putImageData(old, 0, 0); return }
    // One at a time, so that the page never waits for forty of them.
    const t = setTimeout(() => {
      const d = c.createImageData(wide, high), grain = grainOf(q, polished), step = across / wide
      for (let y = 0, i = 0; y < high; y++) for (let x = 0; x < wide; x++, i += 4) { const g = grain(3 + x * step, 2 - y * step, 1.3); for (let k = 0; k < 3; k++) d.data[i + k] = 255 * (g[k] <= 0.0031308 ? g[k] * 12.92 : 1.055 * g[k] ** (1 / 2.4) - 0.055); d.data[i + 3] = 255 }
      drawn.set(key, d); c.putImageData(d, 0, 0)
    }, 0)
    return () => clearTimeout(t)
  }, [q, polished, across, wide, high])
  return <canvas ref={at} className="swatch" width={wide} height={high} style={{ background: polished && q.shine ? q.shine : q.tone }} aria-hidden />
}

const places = Object.keys(PLACES) as StonePlace[]
/** Stones from real quarries, from light to dark, and where in the church each is used. */
export function StoneLibrary({ d, m, set }: { d: BayDesign; m: MasonryDesign; set: SetMasonry }) {
  const [place, setPlace] = useState<StonePlace>('wall'), [hue, setHue] = useState<Hue | 'all'>('all'), now = { ...d, masonry: m }, id = m[STONE_KEYS[place]], q = quarry(id), polished = place === 'shaft' && !!q?.shine
  const shown = useMemo(() => LIGHT_TO_DARK.filter(s => hue === 'all' || s.hue === hue), [hue]), put = (stone: string) => set({ [STONE_KEYS[place]]: stone }), rock = q ? rockOfQuarry(q) : rockAt(now, place), any = places.some(p => m[STONE_KEYS[p]])
  return <Panel title="Stones" tools={<Segmented label="Place" value={place} options={places.map(value => ({ value, label: PLACES[value] }))} onChange={setPlace} />}>
    <div className="pair wide"><div className="aside">
      <Segmented label="Colour" value={hue} options={[{ value: 'all', label: 'All' }, ...(Object.keys(HUES) as Hue[]).map(value => ({ value, label: HUES[value] }))]} onChange={setHue} />
      <Tiles label="Stones, from light to dark" columns={5} className="stones">{shown.map(s => <Tile key={s.id} aria-pressed={s.id === id} onClick={() => put(s.id === id ? '' : s.id)} picture={<Swatch q={s} polished={place === 'shaft' && !!s.shine} />}>{s.name}</Tile>)}</Tiles>
    </div><div className="aside keep">
      {q ? <><Swatch key={q.id} q={q} polished={polished} across={1} wide={600} high={400} /><header><h3>{q.name}</h3><small>{q.from}</small></header><p>{q.note}</p></> : <p>{rock.name}, as chosen under Material. Pick a stone to put in its place.</p>}
      <Facts items={[q && ['Seen in', q.used], ['Weight', `${rock.density.toLocaleString('en')} kg/m³`], place === 'shaft' ? null : ['Bears', `${rock.strength} MPa`], q && ['Takes a polish', q.shine ? 'Yes, on shafts' : 'No']]} />
      {q && <><div className="row"><Button onClick={() => set(Object.fromEntries(places.map(p => [STONE_KEYS[p], q.id])))}>Use it everywhere</Button><Button onClick={() => put('')}>Take it out</Button></div><Disclosure label="Where this comes from"><p>Its history is from <a href={q.source} target="_blank" rel="noreferrer">this source</a>. The colour and grain are our own, mixed from descriptions. Weight and strength are safe, typical figures for its kind. Test the real stone before you build.</p></Disclosure></>}
      {any && <><div className="palette" role="group" aria-label="The stones chosen">{places.map(p => { const s = quarryAt(now, p); return <button key={p} type="button" aria-pressed={p === place} onClick={() => setPlace(p)}>{s ? <Swatch q={s} polished={p === 'shaft' && !!s.shine} wide={44} high={32} across={0.3} /> : <i style={{ background: rockAt(now, p).tone }} />}<span>{PLACES[p]}</span><small>{s?.name ?? rockAt(now, p).name}</small></button> })}</div><Button onClick={() => set({ ...NO_STONES })}>Take them all out</Button></>}
    </div></div>
  </Panel>
}
