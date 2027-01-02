import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import type { BayDesign } from '../model/params'
import { Button, Disclosure, Facts, Panel, Pick, Row, Segmented, Slider, SwitchRow, Tile, Tiles } from '../ui/kit'
import type { SetMasonry } from './Controls'
import { courses, finder } from './courses'
import type { MasonryDesign } from './design'
import { canMix, isPolished, MOST, NO_DRESS, type Dress } from './dress'
import { grainOf } from './grain'
import { isSecond, secondMask } from './laid'
import { laidAt, type Sort } from './laidAt'
import { copyOf, OWN_MOST } from './mix'
import { Mixer } from './Mixer'
import { coursing } from './paint'
import { HUES, LIGHT_TO_DARK, lightness, NO_STONES, PLACE_IDS, PLACES, quarry, rockAt, rockOfQuarry, STONE_KEYS, type Hue, type Quarry, type StonePlace } from './quarries'
import { inScheme, SCHEMES } from './schemes'
import { ROW } from './stones'

type Rgb = ArrayLike<number>
const byte = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
/** Draws a picture point by point, once the page has had time to breathe. */
function Drawn({ id, wide, high, paint, back }: { id: string; wide: number; high: number; paint: () => (x: number, y: number) => Rgb; back: string }) {
  const at = useRef<HTMLCanvasElement>(null), how = useRef(paint); how.current = paint
  useEffect(() => {
    const c = at.current?.getContext('2d'); if (!c) return
    const old = drawn.get(id); if (old) { c.putImageData(old, 0, 0); return }
    const t = setTimeout(() => {
      const d = c.createImageData(wide, high), f = how.current()
      for (let y = 0, i = 0; y < high; y++) for (let x = 0; x < wide; x++, i += 4) { const g = f(x, y); for (let k = 0; k < 3; k++) d.data[i + k] = byte(g[k]); d.data[i + 3] = 255 }
      if (drawn.size > 200) drawn.clear()
      drawn.set(id, d); c.putImageData(d, 0, 0)
    }, 0)
    return () => clearTimeout(t)
  }, [id, wide, high])
  return <canvas ref={at} className="swatch" width={wide} height={high} style={{ background: back }} aria-hidden />
}
const drawn = new Map<string, ImageData>()
const looks = (q: Quarry) => JSON.stringify([q.tone, q.shine, q.cloud, q.vein, q.speck, q.pores])
/** A piece of the stone, as it looks sawn flat: so many metres across. */
export function Swatch({ q, polished = false, across = 0.5, wide = 132, high = 96 }: { q: Quarry; polished?: boolean; across?: number; wide?: number; high?: number }) {
  return <Drawn id={`${looks(q)} ${polished} ${across} ${wide}`} wide={wide} high={high} back={polished && q.shine ? q.shine : q.tone} paint={() => { const grain = grainOf(q, polished), step = across / wide; return (x, y) => grain(3 + x * step, 2 - y * step, 1.3) }} />
}

const LIME: Rgb = [0.62, 0.59, 0.52]
/** The work as it will be laid: a length of wall, or the head of an arch. */
function Laid({ m, place, d }: { m: MasonryDesign; place: StonePlace; d: BayDesign }) {
  const l = laidAt(m, place); if (!l) return null
  const wide = 300, high = 200, joint = m.joint / 2000
  const paint = () => {
    const sort = (s: Sort) => grainOf(s.q, s.polished), a = sort(l.first), b = l.second ? sort(l.second) : a, k = secondMask(m, place), face = (x: number, y: number, tile: number, id: number, edge: number, half: number): Rgb => { if (edge < half) return LIME; const h = Math.imul(id + 7, 2654435761) >>> 0, mark = 0.2 + (0.8 * (h % 997)) / 997; return (isSecond(k, tile, x, y, mark) ? b : a)(x, y, 0, mark) }
    if (place === 'arch') {
      const n = Math.max(5, Math.round((Math.PI * 1.5) / m.voussoir / 2) * 2 + 1)
      return (px: number, py: number) => { const x = (px - wide / 2) * 0.0125, y = (high - 8 - py) * 0.0125, r = Math.hypot(x, y), t = (Math.atan2(y, x) / Math.PI) * n; if (r > 1.75 || r < 1.25 || y < 0) return [0.006, 0.008, 0.012]; const i = Math.floor(t), e = Math.min(t - i, 1 - t + i) * ((Math.PI * r) / n); return face(r, (Math.abs(i - (n - 1) / 2) + 0.5) * ROW, ROW * 8, i, e, Math.max(joint, 0.008)) }
    }
    if (place === 'floor') return (px: number, py: number) => { const x = px * 0.012, y = py * 0.012, fx = (x / 0.6) % 1, fy = (y / 0.6) % 1; return face(x, y, 3.6, Math.floor(x / 0.6) * 31 + Math.floor(y / 0.6), Math.min(fx, 1 - fx, fy, 1 - fy) * 0.6, 0.006) }
    const c = (place === 'web' ? coursing('web', m) : place === 'pier' || place === 'shaft' ? coursing('dressed', m) : null) ?? courses(m), at = finder(c)
    return (px: number, py: number) => { const x = (px * 0.012) % c.tile, up = (high - 1 - py) * 0.012, y = up % c.tile, q = at(x, y); return face(x, up, c.tile, q.id, q.d, Math.max(joint, 0.007)) }
  }
  return <Drawn id={`laid ${place} ${looks(l.first.q)} ${l.first.polished} ${l.second ? looks(l.second.q) : ''} ${JSON.stringify([m.dress[place], m.course, m.vary, m.long, m.bond, m.drum, m.webCourse, m.voussoir, m.joint])} ${d.scheme}`} wide={wide} high={high} back={l.first.q.tone} paint={paint} />
}

const counted = (n: number, place: StonePlace) => `${n} ${place === 'arch' ? (n === 1 ? 'stone' : 'stones') : n === 1 ? 'course' : 'courses'}`
/** Stones from real quarries and stones of one's own, from light to dark, and where and how in the church each is laid. */
export function StoneLibrary({ d, m, set }: { d: BayDesign; m: MasonryDesign; set: SetMasonry }) {
  const [place, setPlace] = useState<StonePlace>('wall'), [hue, setHue] = useState<Hue | 'all' | 'own'>('all'), [turn, setTurn] = useState<'first' | 'second'>('first')
  const now = { ...d, masonry: m }, own = m.own, key = STONE_KEYS[place], x = m.dress[place], first = quarry(m[key], own), slot = first && canMix(place) ? turn : 'first', id = slot === 'second' ? x.with : m[key], q = quarry(id, own), mine = own.find(s => s.id === id), later = useDeferredValue(m)
  const shown = useMemo(() => (hue === 'own' ? own : hue === 'all' ? [...LIGHT_TO_DARK, ...own].sort((a, b) => lightness(b.tone) - lightness(a.tone)) : LIGHT_TO_DARK.filter(s => s.hue === hue)), [hue, own])
  const dress = (p: Partial<Dress>, at = place) => ({ ...m.dress, [at]: { ...m.dress[at], ...p } }), polished = isPolished(x, place), shines = (s: Quarry) => polished && !!s.shine
  const put = (stone: string) => set(slot === 'second' ? { dress: dress({ with: stone }) } : stone ? { [key]: stone } : { [key]: '', dress: dress({ with: '' }) })
  const go = (p: StonePlace) => { setPlace(p); setTurn('first') }
  const copy = (s: Quarry) => { const c = copyOf(s, own); set({ own: [...own, c], ...(slot === 'second' ? { dress: dress({ with: c.id }) } : { [key]: c.id }) }) }
  const drop = (gone: string) => set({ own: own.filter(s => s.id !== gone), ...Object.fromEntries(PLACE_IDS.filter(p => m[STONE_KEYS[p]] === gone).map(p => [STONE_KEYS[p], ''])), dress: Object.fromEntries(PLACE_IDS.map(p => [p, m.dress[p].with === gone ? { ...m.dress[p], with: '' } : m.dress[p]])) as MasonryDesign['dress'] })
  const rock = q ? rockOfQuarry(q) : rockAt(now, place), any = PLACE_IDS.some(p => m[STONE_KEYS[p]])
  return <Panel title="Stones" tools={<Pick label="Begin from a church" placeholder="Begin from a church" value={null} options={SCHEMES.map(s => ({ value: s.id, label: s.name, note: s.note }))} onChange={v => set(inScheme(SCHEMES.find(s => s.id === v)!))} />}>
    <div className="quarry">
      <div className="aside"><div className="palette" role="group" aria-label="Parts of the church">{PLACE_IDS.map(p => { const around = p === 'tower' || p === 'tracery' ? 'wall' : p === 'carving' ? 'pier' : null, l = laidAt(later, p), near = !m[STONE_KEYS[p]] && around ? laidAt(later, around) : undefined, seen = l ?? (near && { first: near.first, second: undefined }); return <button key={p} type="button" aria-pressed={p === place} onClick={() => go(p)}>{seen ? <span className="pair2"><Swatch q={seen.first.q} polished={seen.first.polished} wide={44} high={32} across={0.3} />{seen.second && <Swatch q={seen.second.q} polished={seen.second.polished} wide={44} high={32} across={0.3} />}</span> : <i style={{ background: p === 'floor' ? '#cfc4ad' : rockAt(now, p).tone }} />}<span>{PLACES[p]}<small>{near ? 'As the work around it' : l ? [l.first.q.name, l.second?.q.name].filter(Boolean).join(', ') : p === 'floor' ? 'Paving' : rockAt(now, p).name}</small></span></button> })}</div>
        {any && <Button onClick={() => set({ ...NO_STONES, dress: NO_DRESS })}>Take them all out</Button>}</div>
      <div className="aside">
        {first && canMix(place) && <Segmented label="Which stone" value={slot} options={[{ value: 'first', label: 'Main stone' }, { value: 'second', label: 'Second stone' }]} onChange={setTurn} />}
        <Segmented label="Colour" value={hue} options={[{ value: 'all', label: 'All' }, ...(Object.keys(HUES) as Hue[]).map(value => ({ value, label: HUES[value] })), { value: 'own', label: 'Mine' }]} onChange={setHue} />
        {hue === 'own' && !own.length && <p>Pick any stone, then choose “Make it my own” to change its colour, grain, weight and strength.</p>}
        <Tiles label="Stones, from light to dark" columns={4} className="stones">{shown.map(s => <Tile key={s.id} aria-pressed={s.id === id} onClick={() => put(s.id === id ? '' : s.id)} picture={<Swatch q={s} polished={shines(s)} />}>{s.name}</Tile>)}</Tiles>
      </div>
      <div className="aside keep">
        {first ? <Laid m={later} place={place} d={d} /> : null}
        {first && x.with && canMix(place) && <>
          <Row label="Laid"><Segmented label="Laid" value={x.how} options={[{ value: 'bands', label: place === 'floor' ? 'Chequered' : place === 'arch' ? 'By turns' : 'In stripes' }, { value: 'mixed', label: 'Mingled' }]} onChange={how => set({ dress: dress({ how }) })} /></Row>
          {x.how === 'mixed' ? <Slider label="Share of the second" value={x.share} min={0.05} max={0.9} step={0.01} show={`${Math.round(x.share * 100)}%`} onChange={share => set({ dress: dress({ share }) })} /> : place !== 'floor' && <><Slider label="Main stone" value={x.every} min={1} max={MOST.every} step={1} show={counted(x.every, place)} onChange={every => set({ dress: dress({ every }) })} /><Slider label="Second stone" value={x.band} min={1} max={MOST.band} step={1} show={counted(x.band, place)} onChange={band => set({ dress: dress({ band }) })} /></>}
        </>}
        {first && (first.shine || quarry(x.with, own)?.shine) && <SwitchRow label="Polished" checked={polished} onChange={on => set({ dress: dress({ polish: on ? 'yes' : 'no' }) })} />}
        {q ? <><header><h3>{q.name}</h3><small>{q.from}</small></header>{!first || mine ? <Swatch q={q} polished={shines(q)} across={0.8} wide={300} high={150} /> : null}{q.note && <p>{q.note}</p>}</> : <p>{slot === 'second' ? 'Pick a second stone to lay among the first.' : place === 'carving' || place === 'tracery' ? 'Cut from the stone around it. Pick another to set it apart.' : place === 'tower' ? 'Built as the walls are. Pick a stone to set them apart.' : place === 'floor' ? 'Plain paving. Pick a stone to lay in its place.' : `${rock.name}, as chosen under Material. Pick a stone to put in its place.`}</p>}
        {q && <><Facts items={[q.used ? ['Seen in', q.used] : null, ['Weight', `${rock.density.toLocaleString('en')} kg/m³`], ['Bears', `${rock.strength} MPa`]]} />
          <div className="row">{slot === 'first' && <Button onClick={() => set({ ...Object.fromEntries(PLACE_IDS.map(p => [STONE_KEYS[p], q.id])), dress: Object.fromEntries(PLACE_IDS.map(p => [p, { ...m.dress[p], with: '' }])) as MasonryDesign['dress'] })}>Use it everywhere</Button>}<Button onClick={() => put('')}>Take it out</Button><Button disabled={own.length >= OWN_MOST} onClick={() => copy(q)}>{mine ? 'Make a copy' : 'Make it my own'}</Button></div></>}
        {mine && <Mixer key={mine.id} q={mine} onChange={n => set({ own: own.map(s => (s.id === n.id ? n : s)) })} onDrop={() => drop(mine.id)} />}
        {q && !mine && <Disclosure label="Where this comes from"><p>Its history is from <a href={q.source} target="_blank" rel="noreferrer">this source</a>. The colour and grain are our own, mixed from descriptions. Weight and strength are safe, typical figures for its kind. Test the real stone before you build.</p></Disclosure>}
      </div>
    </div>
  </Panel>
}
