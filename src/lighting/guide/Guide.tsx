import { useEffect, useMemo, useState } from 'react'
import { Course, Glossary, Options, Page, type CoursePage } from '../../guide/Course'
import { Button, Facts, Slider } from '../../ui/kit'
import { isOutside, type LightingDesign } from '../design'
import { Cross, swatch } from '../Drawings'
import '../lighting.css'
import { beam, intensity } from '../photometry'
import { commission, WISH, type Wish } from './commission'
import { LESSONS, WORDS } from './lessons'

type Choice<K extends keyof Wish> = { value: Wish[K]; label: string; line: string }
const STEPS: CoursePage[] = [
  { id: 'first', name: 'What is seen', title: 'What should people see first?', line: 'Choose what carries the light of the nave.', more: ['Lanterns bring a tall nave down to the size of people. Hidden light leaves the stone alone to speak.'] },
  { id: 'hung', name: 'What hangs', title: 'What hangs in the nave?', line: 'All are bronze, on chains from the vault.', more: ['The crown of light at Hildesheim was given to the cathedral in 1061, with seventy-two candles. It pictures the heavenly Jerusalem and its twelve gates.'], source: { text: 'Hildesheim Cathedral, the Hezilo chandelier', url: 'https://www.dom-hildesheim.de/en/treasures/cathedral-works-of-art/the-hezilo-chandelier/' } },
  { id: 'warm', name: 'Its warmth', title: 'How warm?', line: 'Warmer feels closer to candlelight. Cooler shows the stone’s own colour.', more: ['The lanterns and the hidden lights are kept close in colour, so that the church looks whole.'] },
  { id: 'vault', name: 'The vaults', title: 'How bright should the vaults be?', line: 'They are what lifts the eyes.', more: ['Lit vaults also give soft light back to the floor, without any shadow.'] },
  { id: 'outside', name: 'Outside', title: 'What should shine at night?', line: 'The windows glow by themselves whenever the church is lit within.', more: ['All the outside lights have scenes of their own, and most go out after eleven.'] },
  { id: 'near', name: 'Its neighbours', title: 'Where does the church stand?', line: 'The darker the place, the less light is right.', more: ['These are the zones that lighting engineers use. They set how much light may miss the church, and how bright its front may look.'] },
]
const FIRST: Choice<'first'>[] = [{ value: 'both', label: 'Lanterns and vaults', line: 'Warm lanterns for the people, hidden light above.' }, { value: 'hidden', label: 'Only the stone', line: 'No fitting is seen in the nave.' }, { value: 'lanterns', label: 'Only lanterns', line: 'Vaults in shadow, and the altar brightest.' }]
const HUNG: Choice<'hung'>[] = [{ value: 'lantern', label: 'Lanterns', line: 'Six panes under a steep roof.' }, { value: 'crown', label: 'Crowns', line: 'A ring of twelve lights, for the twelve gates of heaven’s city.' }, { value: 'candles', label: 'Clusters', line: 'Small, and quiet to look at.' }]
const WARM: Choice<'warm'>[] = [{ value: '3000', label: 'Warm white', line: '3000 K. Stone looks like itself.' }, { value: '2700', label: 'Warmer', line: '2700 K. Like an old lamp.' }, { value: '2400', label: 'Near candlelight', line: '2400 K. Golden.' }]
const VAULT: Choice<'vault'>[] = [{ value: 'soft', label: 'Softly lit', line: 'Every rib can be read.' }, { value: 'bright', label: 'Bright', line: 'For feasts, and for painted vaults.' }, { value: 'shadow', label: 'In shadow', line: 'Height is felt more than seen.' }]
const OUTSIDE: Choice<'outside'>[] = [{ value: 'whole', label: 'The whole church', line: 'Front, towers, buttresses and east end.' }, { value: 'doors', label: 'Doors and spires', line: 'A welcome below, and a sign above.' }, { value: 'dark', label: 'Nothing', line: 'Only the windows.' }]
const NEAR: Choice<'near'>[] = [{ value: 'E3', label: 'A town', line: 'Small centres and suburbs.' }, { value: 'E4', label: 'A great city', line: 'Busy streets, bright at night.' }, { value: 'E2', label: 'A village', line: 'Few lights about.' }, { value: 'E1', label: 'Dark country', line: 'Stars can be seen. Nothing may shine upwards.' }]
const GROUPS = [{ name: 'Learn', pages: LESSONS }, { name: 'Build', pages: [...STEPS, { id: 'yours', name: 'Your lighting' }] }, { name: 'Look up', pages: [{ id: 'glossary', name: 'Words' }] }]
const kept: { page: string; wish: Wish } = { page: 'why', wish: WISH }

/** From no knowledge at all to lights that suit the church: eight short lessons, then six plain questions. */
export function Guide({ onTake, onClose }: { onTake: (x: LightingDesign) => void; onClose: () => void }) {
  const [page, setPage] = useState(kept.page), [w, setWish] = useState(kept.wish), [wide, setWide] = useState(24), [k, setK] = useState(3000), set = (p: Partial<Wish>) => setWish(q => ({ ...q, ...p })), made = useMemo(() => commission(w), [w])
  useEffect(() => { kept.page = page; kept.wish = w }, [page, w])
  const all = [...LESSONS, ...STEPS], of = all.find(p => p.id === page), warm = Number(w.warm)
  const yours: Parameters<typeof Cross>[0]['on'] = [...(w.first !== 'lanterns' ? ['floor' as const] : []), ...(w.first !== 'hidden' ? ['lantern' as const] : []), ...(w.vault !== 'shadow' ? ['vault' as const, 'aisle' as const] : []), ...(w.outside === 'whole' ? ['outside' as const] : [])]
  const picture = of && ({ why: <Cross on={['altar', 'vault']} />, much: <Levels />, beam: <Beam angle={wide} />, colour: <Warmth k={k} />, layers: <Cross on={['floor', 'lantern', 'vault', 'altar']} />, hide: <Cross on={['glare']} warm={4000} />, rites: <Cross on={['lantern', 'altar']} warm={2400} />, night: <Cross on={['outside', 'sky']} /> } as Record<string, React.ReactNode>)[of.id]
  const ask = of && ({ beam: <Slider label="Beam" value={wide} min={6} max={90} step={1} show={`${wide}°`} onChange={setWide} />, colour: <Slider label="Colour" value={k} min={1900} max={5500} step={100} show={`${k} K`} onChange={setK} />,
    first: <Options label={of.title} list={FIRST} value={w.first} first="both" onPick={first => set({ first })} />, hung: w.first === 'hidden' ? <p>Nothing hangs, as you chose. Go on.</p> : <Options label={of.title} list={HUNG} value={w.hung} first="lantern" onPick={hung => set({ hung })} />, warm: <Options label={of.title} list={WARM} value={w.warm} first="3000" onPick={v => set({ warm: v })} />, vault: <Options label={of.title} list={VAULT} value={w.vault} first="soft" onPick={vault => set({ vault })} />, outside: <Options label={of.title} list={OUTSIDE} value={w.outside} first="whole" onPick={outside => set({ outside })} />, near: <Options label={of.title} list={NEAR} value={w.near} first="E3" onPick={near => set({ near })} /> } as Record<string, React.ReactNode>)[of.id]
  const on = made.groups.filter(q => q.on)
  return <Course title="Lighting the church" groups={GROUPS} page={page} done="yours" onPage={setPage} onClose={onClose} next={p => (p === LESSONS[LESSONS.length - 1].id ? 'Begin building' : p === 'near' ? 'See your lighting' : undefined)}>
    {page === 'glossary' ? <Glossary words={WORDS} /> : page === 'yours' ? <div className="two"><section><h2>Your lighting</h2><p className="say">Ready to hang in the church.</p>
      <Facts items={[['Kinds of light inside', on.filter(q => !isOutside(q.station)).length], ['Kinds of light outside', on.filter(q => isOutside(q.station)).length], ['Scenes', made.scenes.length], ['Warmth', `${w.warm} K`]]} />
      <p>It comes with scenes for prayer, Mass, feasts, the Easter Vigil and the night. All of it can be changed afterwards.</p><div><Button variant="primary" onClick={() => onTake(made)}>Light the church</Button></div></section><Cross on={yours} warm={warm} hung={w.hung} /></div>
      : of && <Page of={of} picture={picture ?? <Cross on={yours} warm={warm} hung={w.hung} />}>{ask}</Page>}
  </Course>
}
function Levels() { const rows: [string, number][] = [['Full moon', 0.25], ['A candle, one metre off', 1], ['A church at prayer', 10], ['Reading in the nave', 100], ['On the altar', 300], ['An office', 500]]; return <figure><svg className="picture levels" viewBox="0 0 360 250" role="img" aria-label="Levels of light in lux">{rows.map(([n, v], i) => <g key={n}><text x={0} y={18 + i * 40}>{n}</text><rect x={0} y={25 + i * 40} height={6} rx={3} width={20 + ((Math.log10(v) + 0.7) / 3.5) * 290} /><text className="end" x={360} y={18 + i * 40}>{v} lux</text></g>)}</svg></figure> }
function Beam({ angle }: { angle: number }) { const t = Math.tan((angle * Math.PI) / 360), at = [3, 6, 10], cd = intensity(beam(angle), 0); return <figure><svg className="picture beam" viewBox="0 0 360 300" role="img" aria-label="A beam, and what it gives at three distances"><path d={`M180 12L${180 + t * 270} 282H${180 - t * 270}Z`} fill={swatch(3000)} opacity=".26" /><circle cx={180} cy={12} r={5} fill={swatch(3000)} />{at.map(d => <g key={d}><line x1={Math.max(4, 180 - t * d * 27)} x2={Math.min(356, 180 + t * d * 27)} y1={12 + d * 27} y2={12 + d * 27} /><text x={4} y={8 + d * 27}>{d} m</text><text className="end" x={356} y={8 + d * 27}>{(2 * d * t).toFixed(1)} m wide, {Math.round(cd / (d * d)).toLocaleString('en')} lux</text></g>)}</svg><figcaption>A lamp of 1,000 lumens</figcaption></figure> }
function Warmth({ k }: { k: number }) { return <figure className="warmth"><div style={{ background: `radial-gradient(circle at 50% 30%, ${swatch(k)}, color-mix(in oklab, ${swatch(k)} 30%, #14100a) 78%)` }} /><figcaption>{k < 2200 ? 'Candlelight' : k < 2850 ? 'An old lamp' : k < 3300 ? 'Warm white' : k < 4500 ? 'Cool white' : 'Daylight'}</figcaption></figure> }
