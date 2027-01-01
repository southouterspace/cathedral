import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { symbolsOf } from '../model/symbols'
import { Reading } from '../ui/Meanings'
import { Button, Chips, Disclosure, Facts, Heading, Notice, OptionCard, Panel, Pick, quiet, Row, Segmented, Slider, Status, SwitchRow } from '../ui/kit'
import { checkSanctuary, later, stoneOf } from './check'
import { SCHEMES, schemeOf, SPAN, type SanctuaryDesign, type Scheme, type Size } from './design'
import { Front, Ground, type Lit } from './Drawing'
import { arrange, suited, type ThingId } from './layout'
import './sanctuary.css'

const Guide = lazy(() => import('./guide/Guide').then(m => ({ default: m.Guide })))
type Choice<K extends keyof SanctuaryDesign> = { value: SanctuaryDesign[K] & string; label: string }[]
type Yes = { [K in keyof SanctuaryDesign]: SanctuaryDesign[K] extends 'yes' | 'no' ? K : never }[keyof SanctuaryDesign]
const FORM: Choice<'form'> = [{ value: 'block', label: 'Plain' }, { value: 'arches', label: 'Arched' }, { value: 'columns', label: 'On columns' }], STONE: Choice<'stone'> = [{ value: 'limestone', label: 'Limestone' }, { value: 'marble', label: 'White marble' }, { value: 'dark', label: 'Dark marble' }]
const FRONT: Choice<'front'> = [{ value: 'bare', label: 'Bare stone' }, { value: 'cloth', label: 'Cloth' }, { value: 'gold', label: 'Beaten gold' }], BEHIND: Choice<'behind'> = [{ value: 'none', label: 'Nothing' }, { value: 'retable', label: 'A retable of gilded arches' }, { value: 'winged', label: 'A painted altarpiece with wings' }, { value: 'dossal', label: 'A hanging cloth' }]
const OVER: Choice<'over'> = [{ value: 'none', label: 'Nothing' }, { value: 'curtains', label: 'Curtains' }, { value: 'ciborium', label: 'Stone canopy' }], CROSS: Choice<'cross'> = [{ value: 'altar', label: 'On the altar' }, { value: 'rod', label: 'On a rod' }, { value: 'hung', label: 'Hung' }], LIGHTS: Choice<'lights'> = [{ value: 'altar', label: 'On the altar' }, { value: 'floor', label: 'Beside it' }]
const KEPT: Choice<'sacrament'> = [{ value: 'hung', label: 'Hung above the altar in a dove' }, { value: 'tabernacle', label: 'In a tabernacle on the altar' }, { value: 'tower', label: 'In a tower of stone' }, { value: 'chapel', label: 'In the chapel behind the apse' }], RELICS: Choice<'relics'> = [{ value: 'sealed', label: 'Sealed in' }, { value: 'seen', label: 'Seen' }, { value: 'raised', label: 'In a shrine' }]
const AMBO: Choice<'ambo'> = [{ value: 'none', label: 'None' }, { value: 'one', label: 'One' }, { value: 'two', label: 'Two' }], RAIL: Choice<'rail'> = [{ value: 'none', label: 'None' }, { value: 'brass', label: 'Brass' }, { value: 'stone', label: 'Marble' }], PAVING: Choice<'paving'> = [{ value: 'church', label: 'As the church' }, { value: 'tiles', label: 'Tiles' }, { value: 'rounds', label: 'Rounds' }]
/** The days of the Church and what she wears for them: Innocent III, as the Catholic Encyclopedia gives him under “Liturgical Colours”. */
export const COLOURS: { value: SanctuaryDesign['colour']; label: string; note: string }[] = [
  { value: 'white', label: 'White', note: 'Christmas, Easter, Our Lady, confessors and virgins.' }, { value: 'red', label: 'Red', note: 'Pentecost, the Passion, Apostles and martyrs.' }, { value: 'green', label: 'Green', note: 'The Sundays after Epiphany and after Pentecost.' },
  { value: 'violet', label: 'Violet', note: 'Advent and Lent.' }, { value: 'black', label: 'Black', note: 'Good Friday, and Masses for the dead.' }, { value: 'gold', label: 'Cloth of gold', note: 'The greatest feasts, in place of white, red or green.' },
]
const cm = (v: number) => `${Math.round(v * 100)} cm`, m = (v: number) => `${v.toFixed(2)} m`
/** Which part of the picture a thing on the plan belongs to, and what is said of it when it is chosen. */
const THINGS: Partial<Record<ThingId, string>> = {
  steps: 'The altar is raised so that all can see it, on an uneven number of steps.', shrine: 'A casket of gold on four columns, with a small altar under it, so that pilgrims can come round to the saint.', tower: 'On the north side, where these towers usually stand.',
  credence: 'A side table on the south, for the bread, the wine and water, and the basin for the priest’s hands.', piscina: 'The water that has washed the holy vessels runs from it into the ground, and not into a drain.', ambo: 'Where the Gospel is read, raised so that the voice carries. The eagle is Saint John’s.', ambo2: 'For the Epistle, on the south side.',
  people: 'For the Mass the people could see, before the screen that shut the choir.', people2: 'The second of the pair, on the other side of the door.',
}

export interface SanctuaryPanelProps { value: SanctuaryDesign; /** The church as it is built, with the sanctuary in it. */ church: BayDesign; onChange: (f: (v: SanctuaryDesign) => SanctuaryDesign) => void; onChurch: (p: Partial<BayDesign>) => void; /** Walks to a place on the floor and faces the altar. */ onStand?: (x: number, z: number, kneeling: boolean) => void; onSee?: () => void }

/** The altar and everything round it: what it is, what stands over it, and whether Mass can be said there. */
export function SanctuaryPanel({ value: s, church, onChange, onChurch, onStand, onSee }: SanctuaryPanelProps) {
  const l = useMemo(() => lay(church), [church]), q = useMemo(() => arrange(s, church, l), [s, church, l]), findings = useMemo(() => checkSanctuary(s, q, church), [s, q, church]), trouble = findings.filter(f => f.state !== 'stands'), notes = later(s), weight = stoneOf(s)
  const [guided, setGuided] = useState(false), [look, setLook] = useState<'front' | 'plan'>('front'), [thing, setThing] = useState<ThingId | ''>(''), put = (p: Partial<SanctuaryDesign>) => onChange(v => ({ ...v, ...p }))
  const steps = Math.round(church.altarSteps), candles = Math.round(church.altarCandles), close = (x: Scheme) => schemeOf({ ...s, forward: x.design.forward }, steps, candles)?.id === x.id, now = SCHEMES.find(close), chosen = q.things.find(t => t.id === thing), colour = COLOURS.find(c => c.value === s.colour)!, coloured = s.front === 'cloth' || s.over === 'curtains' || s.behind === 'dossal' || s.people === 'yes'
  const take = (d: SanctuaryDesign, p: Scheme['church']) => { onChurch(p); onChange(() => suited(d, { ...church, ...p }, l)) }
  const slide = (k: Size, label: string, show: (v: number) => string) => <Slider key={k} label={label} show={show(s[k])} min={SPAN[k][0]} max={SPAN[k][1]} step={SPAN[k][2]} value={s[k]} onChange={v => put({ [k]: Number(v.toFixed(2)) })} />
  const yes = (k: Yes, label: string, hint?: ReactNode) => <SwitchRow label={label} hint={hint} checked={s[k] === 'yes'} onChange={on => put({ [k]: on ? 'yes' : 'no' })} />
  const one = <K extends 'form' | 'stone' | 'front' | 'over' | 'cross' | 'lights' | 'relics' | 'ambo' | 'rail' | 'paving'>(k: K, label: string, options: Choice<K>, hint?: ReactNode) => <Row label={label} hint={hint}><Segmented label={label} value={s[k] as string} options={options} onChange={v => put({ [k]: v })} /></Row>
  const lit: Lit | undefined = thing === 'shrine' ? 'relics' : undefined
  return <>
    {guided && <Suspense fallback={null}><Guide church={church} plan={l} now={s} onClose={() => setGuided(false)} onTake={(d, p) => { take(d, p); setGuided(false); onSee?.() }} /></Suspense>}
    <Panel name="sanctuary" title="Altar and sanctuary" about="The altar, what stands over it and round it, and where the Blessed Sacrament is kept. Everything else in the church leads here." tools={<Button onClick={() => setGuided(true)}>Guide</Button>}
      meaning={<>{!quiet && <h3>What it has meant</h3>}{(['altar', 'altarSteps', 'altarCross', 'candles', 'linen', 'veils', 'pyx', 'pulpit'] as const).flatMap(symbolsOf).map(x => <Reading key={x.part + x.title} s={x} />)}</>}>
      <Segmented label="Which drawing" value={look} options={[{ value: 'front', label: 'From the nave' }, { value: 'plan', label: 'From above' }]} onChange={setLook} />
      {look === 'front' ? <Front s={s} q={q} d={church} lit={lit} label="The altar as the people see it" /> : <Ground s={s} q={q} d={church} l={l} chosen={thing || undefined} onChoose={t => setThing(o => (o === t ? '' : t))} />}
      {look === 'plan' && <Row label="On the floor" hint="Click the plan to choose something. What has no room is drawn in red."><Pick label="On the floor" value={chosen ? thing : ''} options={[{ value: '', label: 'Nothing chosen' }, ...q.things.map(t => ({ value: t.id, label: t.name }))]} onChange={setThing} /></Row>}
      {look === 'plan' && chosen && <p className="fact">{chosen.meets.length ? `It runs into ${chosen.meets.join(' and ')}. ` : ''}{THINGS[chosen.id]}</p>}
      <Facts items={[['Top of the table', `${m(q.up + q.table)} over the nave`], ['Floor before the steps', m(Math.max(0, q.floor))], ['Stone in the altar', `${(weight.all / 1000).toFixed(1)} t, its table ${(weight.table / 1000).toFixed(1)} t`]]} />
      {onStand && <div className="acts"><Button onClick={() => onStand(0, q.place.foot.z1 + 0.7, true)}>Kneel before it</Button><Button onClick={() => onStand(0, Math.min(l.west - 2, 14), false)}>See it from the nave</Button></div>}
      {trouble.map(f => <Notice key={f.id} state={f.state} title={f.label} actions={f.fix && <Button onClick={() => { put(f.fix!.patch); if (f.fix!.church) onChurch(f.fix!.church) }}>{f.fix.label}</Button>}>{f.say}</Notice>)}
      <Disclosure label="What the Mass asks of it" count={findings.length} hint="From the Catholic Encyclopedia and the General Instruction of the Roman Missal, with a few measures of our own. src/sanctuary/sources.md says which is which."><ul className="asked">{findings.map(f => <li key={f.id}><Status state={f.state} /><span><b>{f.label}</b><small>{f.say}</small></span></li>)}</ul></Disclosure>
      {notes.length > 0 && <Disclosure label="Later than the High Gothic" count={notes.length}>{notes.map(t => <p key={t}>{t}</p>)}</Disclosure>}
      <Disclosure label="Begin from a whole one" count={SCHEMES.length}><div className="schemes">{SCHEMES.map(x => <OptionCard key={x.id} title={x.name} note={x.note} badge={x.id === 'period' ? 'Suggested' : undefined} aria-pressed={now?.id === x.id} onClick={() => take(x.design, x.church)} />)}</div></Disclosure>

      <Heading>The altar</Heading>
      {one('form', 'Shape', FORM, 'Solid stone, stone carved with arches and saints, or a table on columns. All three were made in the period.')}
      {one('stone', 'Stone', STONE)}
      {one('front', 'Front', FRONT, 'A cloth of the day’s colour could hang before it, and on feasts a plate of gold.')}
      {coloured && <Chips label="Colour of the day" value={s.colour} options={COLOURS.map(({ value, label, note }) => ({ value, label, title: note }))} onChange={v => put({ colour: v })} />}{coloured && <p className="fact">{colour.note}</p>}
      {slide('wide', 'Width', m)}{slide('deep', 'Depth', m)}{slide('high', 'Height', m)}{s.form === 'columns' && <>{slide('slab', 'Thickness of the table', cm)}{slide('columns', 'Columns in front', String)}</>}
      <Heading hint="The top step counts as one. It must be deep enough to kneel on.">Its steps</Heading>
      <Slider label="Steps" show={String(steps)} min={0} max={9} step={1} value={steps} onChange={v => onChurch({ altarSteps: v })} />
      {slide('before', 'Top step, before the altar', m)}{slide('beside', 'Top step, at its ends', m)}{slide('back', 'Top step, behind it', m)}{slide('tread', 'Depth of a step', cm)}{slide('rise', 'Height of a step', cm)}{slide('forward', 'Distance west of the apse', m)}
      <Heading>Honour over it</Heading>
      {one('over', 'Over the altar', OVER, 'Curtains hung on rods between columns, or a roof on four pillars. Both set the altar apart as the holiest place.')}{s.over !== 'none' && slide('overHigh', s.over === 'curtains' ? 'Height of the columns' : 'Height to the eaves', m)}
      <Row label="Behind it"><Pick label="Behind it" value={s.behind} options={BEHIND} onChange={behind => put({ behind: behind as SanctuaryDesign['behind'] })} /></Row>{s.behind !== 'none' && slide('backHigh', 'Height behind it', m)}
      {yes('lent', 'The veil of Lent', 'A great cloth between the choir and the altar, taken away before Easter. Durandus reads it as the veil of the temple.')}
      <Heading>Cross and lights</Heading>
      {one('cross', 'The cross', CROSS)}{slide('crossHigh', 'Height of the cross', m)}
      <Slider label="Candles" show={String(candles)} min={0} max={12} step={1} value={candles} onChange={v => onChurch({ altarCandles: v })} />
      {one('lights', 'Where they stand', LIGHTS)}{yes('standards', 'Two great candles by the steps')}
      <Heading>The Blessed Sacrament</Heading>
      <Row label="Kept" hint="In the High Gothic of France it hung over the altar in a dove or a small tower of gold, under a veil."><Pick label="Kept" value={s.sacrament} options={KEPT} onChange={v => put({ sacrament: v as SanctuaryDesign['sacrament'] })} /></Row>{s.sacrament === 'tower' && slide('towerHigh', 'Height of the tower', m)}{slide('lamps', 'Lamps before it', String)}
      {one('relics', 'Relics', RELICS, 'Every altar was consecrated over relics of the martyrs. They can be shut in the stone, seen through a grille, or raised in a shrine behind it.')}
      <Heading>Round about</Heading>
      {one('ambo', 'Ambo', AMBO, 'A raised place to read from, with a desk on an eagle.')}{one('rail', 'Rail', RAIL)}{one('paving', 'Floor', PAVING, 'Glazed tiles in red, green and dark, as in northern France, or rounds of coloured marble, as in Rome.')}
      {yes('credence', 'Side table', THINGS.credence)}{yes('piscina', 'Basin', THINGS.piscina)}{yes('people', 'An altar for the people', THINGS.people)}
      {now?.id !== 'period' && <Button onClick={() => take(SCHEMES[0].design, SCHEMES[0].church)}>Back to the Gothic high altar</Button>}
    </Panel>
  </>
}
