import { Button, Colour, Disclosure, Pick, Row, Slider, TextField } from '../ui/kit'
import { MATERIALS } from '../structure/materials'
import { KIN_IDS, RANGE, type Kin } from './mix'
import type { Quarry } from './quarries'

const percent = (v: number) => `${Math.round(v * 100)}%`
type Layer = [string, number, number, number]
const START: Record<'cloud' | 'vein' | 'speck', Layer> = { cloud: ['#a89f8c', 0.5, 2, 2], vein: ['#6d6a66', 0.5, 3, 0.05], speck: ['#f4efe4', 0.5, 80, 0.3] }

/** Everything that makes a stone: what colour it is, what runs through it, and what it weighs and bears. */
export function Mixer({ q, onChange, onDrop }: { q: Quarry; onChange: (q: Quarry) => void; onDrop: () => void }) {
  const put = (p: Partial<Quarry>) => onChange({ ...q, ...p })
  const layer = (k: 'cloud' | 'vein' | 'speck', says: [much: string, size: string, last: string], last: { span: readonly [number, number, number]; show: (v: number) => string; flip?: boolean }, size: readonly [number, number, number]) => {
    const v = (q[k] ?? [START[k][0], 0, START[k][2], START[k][3]]) as Layer, set = (i: number, x: string | number) => { const n = [...v] as Layer; (n as (string | number)[])[i] = x; put({ [k]: n }) }, [low, high, step] = last.span, turn = (x: number) => (last.flip ? low + high - x : x)
    return <><Slider label={says[0]} value={v[1]} min={0} max={1} step={0.01} show={percent(v[1])} onChange={x => set(1, x)} />
      {v[1] > 0 && <><Colour label="Colour" value={v[0]} onChange={x => set(0, x)} />
        {/* Sizes run over many doublings, so the slider moves in equal doublings too. */}
        <Slider label={says[1]} value={Math.log2(size[1] / v[2])} min={0} max={Math.log2(size[1] / size[0])} step={0.02} show={100 / v[2] >= 10 ? `${Math.round(100 / v[2])} cm` : `${(1000 / v[2]).toFixed(0)} mm`} onChange={x => set(2, Math.round((size[1] / 2 ** x) * 100) / 100)} />
        <Slider label={says[2]} value={turn(v[3])} min={low} max={high} step={step} show={last.show(v[3])} onChange={x => set(3, Math.round(turn(x) * 1000) / 1000)} /></>}</>
  }
  return <div className="aside">
    <TextField label="Name" value={q.name} maxLength={60} onCommit={name => name && put({ name })} />
    <Colour label="Ground colour" value={q.tone} onChange={tone => put({ tone })} />
    {q.shine ? <><Colour label="When polished" value={q.shine} onChange={shine => put({ shine })} /><Button onClick={() => put({ shine: undefined })}>Takes no polish</Button></> : <Button onClick={() => put({ shine: q.tone })}>Let it take a polish</Button>}
    <Disclosure label="Clouds and beds">{layer('cloud', ['Strength', 'Size', 'Drawn out along the bed'], { span: RANGE.cloud.drawn, show: v => `${v.toFixed(1)} ×` }, RANGE.cloud.size)}</Disclosure>
    <Disclosure label="Veins">{layer('vein', ['Strength', 'Apart', 'Width'], { span: RANGE.vein.wide, show: v => percent(v) }, RANGE.vein.size)}</Disclosure>
    <Disclosure label="Crystals, shells and grains">{layer('speck', ['Strength', 'Size', 'How many'], { span: RANGE.speck.rare, show: v => (v < 0.2 ? 'crowded' : v < 0.35 ? 'many' : 'few'), flip: true }, RANGE.speck.size)}</Disclosure>
    <Slider label="Holes" value={q.pores ?? 0} min={0} max={1} step={0.01} show={percent(q.pores ?? 0)} onChange={pores => put({ pores })} />
    <Disclosure label="Weight and strength"><Row label="Kind" hint="It sets how the stone moves with heat and how it stands fire, and the figures it starts from."><Pick label="Kind" value={q.kin as Kin} options={KIN_IDS.map(value => ({ value, label: MATERIALS[value].name }))} onChange={kin => put({ kin, density: MATERIALS[kin].density, strength: MATERIALS[kin].strength })} /></Row>
      <Slider label="Weight" value={q.density!} min={RANGE.density[0]} max={RANGE.density[1]} step={RANGE.density[2]} show={`${q.density!.toLocaleString('en')} kg/m³`} onChange={density => put({ density })} />
      <Slider label="Bears" value={q.strength!} min={RANGE.strength[0]} max={RANGE.strength[1]} step={RANGE.strength[2]} show={`${q.strength} MPa`} onChange={strength => put({ strength })} /></Disclosure>
    <Button onClick={onDrop}>Throw this stone away</Button>
  </div>
}
