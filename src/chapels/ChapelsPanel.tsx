import { useMemo, useState } from 'react'
import type { BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { symbolsOf } from '../model/symbols'
import { Reading } from '../ui/Meanings'
import type { Side } from './beside'
import { MATERIALS } from '../structure/materials'
import { carried, SHALLOW } from '../structure/crypt'
import type { Check } from '../structure/analyse'
import { layCrypt, type Crypt, type CryptKind } from './crypt'
import { CHAPELS_DEFAULT, COLUMNS, commonOf, fitOf, SPAN, type ChapelsDesign, type Fit } from './design'
import { besides, missing } from './room'
import { Button, Dials, DialSheet, Facts, Heading, Hint, Notice, Panel, Pick, quiet, Row, Segmented, Slider, Status, SwitchRow, type PickOption } from '../ui/kit'
import './chapels.css'

const HOLDS: { key: 'arcade' | 'piscina' | 'aumbry' | 'tomb'; name: string; about: string }[] = [
  { key: 'arcade', name: 'Arches along the wall', about: 'Over a stone bench, below the windows.' },
  { key: 'piscina', name: 'Piscina', about: 'Two basins south of the altar, for washing the hands and the cup.' },
  { key: 'aumbry', name: 'Aumbry', about: 'An oak-doored cupboard facing them, for the vessels.' },
  { key: 'tomb', name: 'Tomb', about: 'Under an arch in the north wall of a chapel behind the altar, where the wall is long enough. The dead lie with their feet to the east, and the chapels between the buttresses have a window on that wall.' },
]
type Key = 'statues' | 'head' | 'back'
const PICK: { key: Key; name: string; options: [string, string][]; about: string }[] = [
  { key: 'statues', name: 'Saints on the walls', options: [['framed', 'In a frame'], ['cut', 'In a hollow'], ['none', 'None']], about: 'Until about 1300 they stood in frames built out from the wall. Hollows cut into it came after, says Viollet-le-Duc, and a figure was seldom left alone.' },
  { key: 'head', name: 'Arches', options: [['cusped', 'Cusped'], ['pointed', 'Pointed'], ['round', 'Round']], about: 'Shapes the niches, the arches along the wall and the tomb.' },
  { key: 'back', name: 'Behind the saint', options: [['stone', 'Stone'], ['blue', 'Blue and stars'], ['gold', 'Gold']], about: '' },
]

const CRYPT: [CryptKind, string][] = [['none', 'None'], ['shrine', 'Shrine'], ['hall', 'Hall'], ['ring', 'Galleries']]
const ABOUT: Record<CryptKind, string> = {
  none: 'A room under the choir, for relics and quiet prayer.',
  shrine: 'A small vaulted chamber under the high altar, with a stair down on either side of the altar steps. The floor of the church stays as it is.',
  hall: 'Vaults on rows of short columns under the whole choir, which is raised to give them height. Stairs go down on either side of the steps up.',
  ring: 'Two long vaulted galleries under the aisles, joined by a bend under the walk round the altar, with three deep chapels at the east. Bishop Fulbert built one like it at Chartres from 1020 to 1024, and the present cathedral stands on it. Its galleries are about 5 m wide and over 220 m long. The floor of the church stays as it is.',
}
const OLDER = 'Out of period in a wholly new Gothic church, says Viollet-le-Duc: from the late 12th century the saints were moved up beside the altars. Older crypts were kept, as at Chartres. Pilgrims went down by one stair and came up by the other.'
/** What stands below, in figures. */
function Below({ c, design }: { c: Crypt; design: BayDesign }) {
  const stone = MATERIALS[design.pierStone === 'oak' ? 'limestone' : design.pierStone], b = carried(c, design, stone), high = `${(c.crown - c.floor).toFixed(1)} m`, deep = `${(-c.floor).toFixed(1)} m down`
  if (c.ring) return <Facts items={[['Length', `${(2 * (c.west - c.east - c.ring.ro) + (Math.PI * (c.ring.ri + c.ring.ro)) / 2).toFixed(0)} m`], ['Width and height', `${(c.half * 2).toFixed(1)} m by ${high}`], ['Floor', `${deep}, ${c.down} steps`]]} />
  if (c.kind !== 'hall') return <Facts items={[['Room', `${(c.half * 2).toFixed(1)} m square, ${high} high`], ['Floor', deep]]} />
  return <Facts items={[['Columns', `${c.columns.length} in ${c.aisles} aisles`], ['Height', high], ['Floor', deep], ['Choir raised', `${c.raise.toFixed(1)} m, ${c.count} steps`], ['Load on each column', `${(b.load / 9810).toFixed(0)} t`], [`What its ${stone.name.toLowerCase()} can bear`, `${b.columns.toFixed(1)} times that`]]} />
}

/** Pairs of a value and its name, as choices. */
const from = <T extends string>(pairs: readonly (readonly [T, string])[]) => pairs.map(([value, label]) => ({ value, label }))
const WHERE = from<Side>([['none', 'None'], ['nave', 'Nave'], ['choir', 'Choir'], ['both', 'Both']]), LADY = from([['0', 'As the rest'], ['1', '+1 bay'], ['2', '+2 bays'], ['3', '+3 bays']])
const HEADS = from<ChapelsDesign['heads']>([['block', 'Rounded blocks'], ['leaves', 'Leaves']]), FOOT = from<ChapelsDesign['footings']>([['deep', 'Down to its floor'], ['shallow', 'As they were']]), LONG = from<ChapelsDesign['gallery']>([['choir', 'Under the choir'], ['whole', 'Under the nave too']])

const NICHE = { id: 'niche', name: 'Shape of a niche', controls: ([['width', 'Width'], ['height', 'Height'], ['depth', 'Depth'], ['foot', 'Height from the floor'], ['shafts', 'Shafts'], ['gable', 'Gable'], ['leaves', 'Leaf hooks']] as const).map(([key, label]) => ({ key, label, kind: 'number', range: SPAN[key] })) }

const METRES = 'In metres. A saint is up to 2.2 m tall, and grows or shrinks with the niche.'

/** What the chapels hold and how their niches are shaped, all together or one by one. */
export function ChapelsPanel({ value, design: church, checks = [], onChange, onSaints, onCrypt }: { value: ChapelsDesign; design: BayDesign; /** How the crypt and the hollowed walls stand, from the strength check. */ checks?: Check[]; onChange: (f: (v: ChapelsDesign) => ChapelsDesign) => void; onSaints: () => void; onCrypt?: () => void }) {
  // The church comes without its chapels, whose choices are kept apart from it.
  const design = useMemo(() => ({ ...church, chapels: value }), [church, value]), l = useMemo(() => lay(design), [design]), [picked, setPicked] = useState(''), rooms = useMemo(() => besides(l), [l]), apse = l.chapels ? Array.from({ length: l.sides }, (_, i) => ({ key: `${i + 1}`, name: i ? `Chapel ${i + 1}` : 'The Lady chapel' })) : [], one = [...apse, ...rooms].some(x => x.key === picked) ? picked : '', beside = rooms.some(x => x.key === one), { alone } = value, fit: Fit = one ? fitOf(value, one) : commonOf(value)
  // What a chapel shares with the others is not written down for it, so that it still follows them.
  const set = (p: Partial<Fit>) => onChange(v => {
    if (!one) return { ...v, ...p }
    const { alone } = v, all = commonOf(v), mine = Object.fromEntries(Object.entries({ ...alone[one], ...p }).filter(([k, x]) => x !== all[k as keyof Fit])), rest = { ...alone }; delete rest[one]
    return { ...v, alone: Object.keys(mine).length ? { ...rest, [one]: mine } : rest }
  })
  const notes = useMemo(() => missing(l, value, layCrypt(design, l)), [l, value, design]), meanings = [...symbolsOf('piscina'), ...symbolsOf('burial'), ...(value.crypt === 'none' ? [] : symbolsOf('crypt'))], [reset, setReset] = useState(0)
  const named = (group: string) => (x: { key: string; name: string }): PickOption<string> => ({ value: x.key, label: `${x.name}${alone[x.key] ? ', on its own' : ''}`, group })
  const put = (p: Partial<ChapelsDesign>) => onChange(c => ({ ...c, ...p }))
  return <Panel name="chapels" title="Chapels and niches" about="Where the chapels stand, the saints on their walls, the basin and the cupboard beside each altar, and tombs."
    meaning={<>{!quiet && <h3>What it has meant</h3>}{meanings.map(s => <Reading key={s.part + s.title} s={s} />)}</>}>
    <Row label="Between the buttresses" hint="The outer wall of the aisle opens, and a new one stands at the face of the buttresses. Notre-Dame in Paris gained its nave chapels this way in the 13th century."><Segmented label="Chapels between the buttresses" value={value.side} options={WHERE} onChange={side => put({ side })} /></Row>
    {l.beside && <Facts items={[['Chapels', rooms.length], ['Each', `${(l.beside.half * 2).toFixed(1)} m by ${(l.beside.x1 - l.beside.x0).toFixed(1)} m`]]} />}
    {l.chapels && <Row label="The Lady chapel"><Segmented label="Length of the Lady chapel" value={`${value.lady}`} options={LADY} onChange={v => put({ lady: Number(v) })} /></Row>}
    <Row label="Crypt" hint={<>{ABOUT[value.crypt]}{value.crypt !== 'none' && <> {OLDER}</>}</>}><Segmented label="Crypt" value={value.crypt} options={from(CRYPT)} onChange={crypt => put({ crypt })} /></Row>
    {l.crypt && <Below c={l.crypt} design={design} />}
    {checks.length > 0 && <ul className="stands" aria-label="How they stand">{checks.map(c => { const why = `${c.why}${c.status !== 'stands' ? ` ${c.fix}` : ''}`, open = !quiet || c.status !== 'stands'; return <li key={c.part}><Status state={c.status} /><span><b>{c.label}: margin {c.safety > 9.9 ? 'over 10' : c.safety.toFixed(1)}{!open && <Hint about={c.label}>{why}</Hint>}</b>{open && <small>{why}</small>}</span></li> })}</ul>}
    {l.crypt?.kind === 'hall' && <><Row label="Heads of its columns"><Segmented label="Heads of its columns" value={value.heads} options={HEADS} onChange={heads => put({ heads })} /></Row>
      <Slider label="Thickness of its columns" show={`${Math.round(value.column * 100)} cm`} min={COLUMNS.least} max={COLUMNS.most} step={COLUMNS.step} value={value.column} onChange={column => put({ column })} /></>}
    {l.crypt && design.foundation === 'footings' && <Row label="Footings of the piers beside it" hint={`Without a crypt they go about ${SHALLOW} m down. Soil left under a footing leans on the wall of the room dug beside it.`}><Segmented label="Footings of the piers beside it" value={value.footings} options={FOOT} onChange={footings => put({ footings })} /></Row>}
    {l.crypt?.kind === 'ring' && <Row label="Length of the galleries"><Segmented label="Length of the galleries" value={value.gallery} options={LONG} onChange={gallery => put({ gallery })} /></Row>}
    {l.crypt && onCrypt && <Button onClick={onCrypt}>Go down into it</Button>}
    {!l.chapels && !rooms.length ? <p className="fact">No chapels stand yet. Choose some above, or give those behind the altar some depth under Plan.</p> : <>
    <Row label="Shape"><Pick label="Which chapels to shape" value={one} options={[{ value: '', label: 'All the chapels' }, ...apse.map(named('Behind the altar')), ...rooms.map(named('Between the buttresses'))]} onChange={setPicked} /></Row>
    {one && alone[one] && <Button onClick={() => { onChange(v => { const rest = { ...v.alone }; delete rest[one]; return { ...v, alone: rest } }); setReset(r => r + 1) }}>Make it like the others</Button>}
    {HOLDS.filter(h => h.key !== 'tomb' || !beside).map(h => <SwitchRow key={h.key} label={h.name} hint={h.about} checked={fit[h.key] === 'yes'} onChange={on => set({ [h.key]: on ? 'yes' : 'no' })} />)}
    {PICK.filter(c => c.key !== 'back' || fit.statues !== 'none' || (fit.tomb === 'yes' && !beside)).map(c => <Row key={c.key} label={c.name} hint={c.about}><Segmented label={c.name} value={fit[c.key] as string} options={from(c.options)} onChange={v => set({ [c.key]: v })} /></Row>)}
    {fit.statues !== 'none' && <>
      {quiet && <Heading hint={METRES}>Shape of a niche</Heading>}
      <Dials key={`${one} ${reset}`} section={NICHE} design={fit} onChange={set} />
      <DialSheet />
      {!quiet && <p className="fact">{METRES}</p>}
      <SwitchRow label="A candle before each saint" hint="On an iron bracket." checked={fit.candle === 'yes'} onChange={on => set({ candle: on ? 'yes' : 'no' })} />
      <Button onClick={onSaints}>Choose who stands in each niche</Button>
    </>}
    </>}
    {notes.map(m => <Notice key={m}>{m}</Notice>)}
    {JSON.stringify(value) !== JSON.stringify(CHAPELS_DEFAULT) && <Button onClick={() => { onChange(() => CHAPELS_DEFAULT); setReset(r => r + 1) }}>As it was at first</Button>}
  </Panel>
}
