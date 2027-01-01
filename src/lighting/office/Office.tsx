import { useState } from 'react'
import { save } from '../../organ/parts'
import { Button, Facts, Heading, NumberField, Pick, Screen, Status, TextField } from '../../ui/kit'
import { beamOf, FIXTURE, isOutside, nameOf, sceneOf, wattsOf, webOf, type LightingDesign, type Scene } from '../design'
import { Legend, Map, Polar, throwOf } from '../Drawings'
import { frontLooks, glareAt, levelOn, loadOf, luxAt, schedule, SKY_MOST, skyOf, TARGET, UGR_MOST, WALL_MOST, yearly } from '../figures'
import '../lighting.css'
import { peak, writeIes } from '../photometry'
import type { Lights } from '../rig'

const n0 = (v: number) => (v >= 10 ? Math.round(v).toLocaleString('en') : v.toFixed(1))
const PAGES = { schedule: 'Schedule', beams: 'Beams', levels: 'Light levels', scenes: 'Scenes', energy: 'Glare, sky and power' } as const
type PageId = keyof typeof PAGES
export interface OfficeProps { l: Lights; group: string; onGroup: (id: string) => void; onChange: (x: LightingDesign) => void; onImport: () => void; onClose: () => void }
/** The desk of whoever must specify, check and hand over the lighting. */
export function Office({ l, group, onGroup, onChange, onImport, onClose }: OfficeProps) {
  const [page, setPage] = useState<PageId>('schedule'), x = l.design, show = { schedule: Schedule, beams: Beams, levels: Levels, scenes: Scenes, energy: Energy }[page], Show = show
  return <Screen className="lightoffice" title="Lighting office" open onOpen={on => { if (!on) onClose() }} page={page} onPage={setPage} tools={<><small>{l.wait ? `Working out ${l.wait} of ${l.of} groups` : `${l.lamps.length} fittings`}</small><Pick label="Scene" value={sceneOf(x).id} options={x.scenes.map(s => ({ value: s.id, label: s.name }))} onChange={scene => onChange({ ...x, scene })} /></>}
    pages={(Object.keys(PAGES) as PageId[]).map(id => ({ id, name: PAGES[id], show: id === page && <div className="leaf"><Show {...{ l, group, onGroup, onChange, onImport, onClose }} /></div> }))} />
}
const csv = (rows: (string | number)[][]) => rows.map(r => r.map(c => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\r\n')

function Schedule({ l, group, onGroup }: OfficeProps) {
  const x = l.design, rows = schedule(x, l.lamps)
  const list = () => save('lighting-schedule.csv', csv([['Mark', 'Use', 'Fitting', 'Number', 'Lumens', 'Watts', 'Beam (degrees)', 'Kelvin', 'Colour rendering', 'Louvre (%)'], ...rows.map(r => [r.mark, nameOf(x, r.q), FIXTURE[r.q.fixture].name, r.count, r.q.lumens, r.watts.toFixed(1), beamOf(x, r.q), r.q.kelvin, r.ra, Math.round(r.q.louvre * 100)])]), 'text/csv')
  const aims = () => save('lighting-positions.csv', csv([['Mark', 'Fitting', 'South of the middle (m)', 'Height (m)', 'West of the crossing (m)', 'Turned (degrees from south to west)', 'Tilt (degrees, up is plus)', 'Share of its group'], ...l.lamps.map(p => [rows.find(r => r.q.id === p.group)!.mark, p.id, p.at[0].toFixed(2), p.at[1].toFixed(2), p.at[2].toFixed(2), ((Math.atan2(p.aim[2], p.aim[0]) * 180) / Math.PI).toFixed(1), ((Math.asin(p.aim[1]) * 180) / Math.PI).toFixed(1), p.level])]), 'text/csv')
  return <><div className="bar2"><Button onClick={list}>Save the schedule</Button><Button onClick={aims}>Save positions and aims</Button></div>
    <div className="scroll"><table><thead><tr><th>Mark</th><th className="text">Use</th><th className="text">Fitting</th><th>Number</th><th>Lumens</th><th>Watts</th><th>Beam</th><th>Colour</th><th>Ra</th></tr></thead><tbody>{rows.map(r => <tr key={r.q.id} data-act data-now={r.q.id === group} onClick={() => onGroup(r.q.id)}><td>{r.mark}</td><td className="text">{nameOf(x, r.q)}</td><td className="text">{r.q.ies ?? FIXTURE[r.q.fixture].name}</td><td>{r.count}</td><td>{r.q.lumens.toLocaleString('en')}</td><td>{r.watts.toFixed(0)}</td><td>{beamOf(x, r.q)}°</td><td>{r.q.kelvin} K</td><td>{r.ra}</td></tr>)}</tbody></table></div>
    <p><small>Watts and colour rendering are estimates for present LED fittings, until you bring in a maker’s file.</small></p></>
}
function Beams({ l, group, onGroup, onImport }: OfficeProps) {
  const x = l.design, q = x.groups.find(g => g.id === group) ?? x.groups[0], w = webOf(x, q)
  return <><div className="bar2"><Pick label="Group" value={q.id} options={x.groups.map(g => ({ value: g.id, label: nameOf(x, g), group: isOutside(g.station) ? 'Outside' : 'Inside' }))} onChange={onGroup} /><Button onClick={onImport}>Bring in an IES file</Button><Button onClick={() => save(`${nameOf(x, q).toLowerCase().replace(/[^a-z]+/g, '-')}.ies`, writeIes(nameOf(x, q), w, q.lumens, wattsOf(x, q)))}>Save as IES</Button></div>
    <div className="pair"><Polar x={x} q={q} /><div><Facts items={[['Greatest strength', `${n0((peak(w) * q.lumens) / 1000)} cd`], ['Beam, at half strength', `${beamOf(x, q)}°`], ['Light', `${q.lumens.toLocaleString('en')} lm`], ['Power', `${wattsOf(x, q).toFixed(0)} W`]]} />
      <Heading hint="Straight ahead of one fitting, at full, with no light thrown back.">What it gives</Heading><table><thead><tr><th>Distance</th><th>Lux</th><th>Width of the beam</th></tr></thead><tbody>{throwOf(x, q).map(t => <tr key={t.d}><td>{t.d} m</td><td>{n0(t.lux)}</td><td>{w.reach > 1.7 ? 'all round' : `${t.wide.toFixed(1)} m`}</td></tr>)}</tbody></table></div></div></>
}
function Levels({ l }: OfficeProps) {
  const x = l.design, [at, setAt] = useState('nave'), drawn = l.planes.filter(p => p.cols), plane = drawn.find(p => p.id === at) ?? drawn[0], lux = plane && luxAt(x, l.results, plane.id), mass = sceneOf(x).task === 'mass'
  return <><div className="scroll"><table><thead><tr><th>Where</th><th>Mean</th><th>Low</th><th>High</th><th>Evenness</th><th>Asked for</th></tr></thead><tbody>{l.planes.map(p => { const v = levelOn(x, l.results, p.id), t = TARGET[p.id]; return <tr key={p.id} data-act={p.cols ? true : undefined} data-now={p.id === plane?.id} title={p.about} onClick={() => p.cols && setAt(p.id)}><td>{p.name}</td><td>{n0(v.mean)}</td><td>{n0(v.least)}</td><td>{n0(v.most)}</td><td>{v.mean ? (v.least / v.mean).toFixed(2) : '0'}</td><td>{t ? <>{mass && v.mean < t.lux * 0.9 && <Status state="risk" />}{t.lux}</> : ''}</td></tr> })}</tbody></table></div>
    {plane && lux && <><Heading hint={`${plane.about} ${plane.outside ? 'Seen from the west.' : 'The altar is to the left.'}`}>{plane.name}</Heading><Map plane={plane} lux={lux} /><Legend /><div><Button onClick={() => save(`lux-${plane.id}.csv`, csv([['South of the middle (m)', 'Height (m)', 'West of the crossing (m)', 'Lux'], ...plane.at.map((p, i) => [p[0].toFixed(2), p[1].toFixed(2), p[2].toFixed(2), lux[i].toFixed(1)])]), 'text/csv')}>Save these figures</Button></div></>}
    <p><small>Lux, for new and clean lamps. Low and high leave out the darkest and the brightest twentieth of the points. Evenness is low over mean. Multiply by 0.8 for lamps some years old.</small></p></>
}
function Scenes({ l, onChange }: OfficeProps) {
  const x = l.design, set = (id: string, p: Partial<Scene>) => onChange({ ...x, scenes: x.scenes.map(s => (s.id === id ? { ...s, ...p } : s)) }), on = x.groups.filter(q => q.on)
  const add = () => { const now = sceneOf(x), id = `s${Date.now().toString(36)}`; onChange({ ...x, scene: id, scenes: [...x.scenes, { ...now, id, name: `${now.name}, copy`, hours: 0, levels: { ...now.levels } }] }) }
  return <><div className="bar2"><Button onClick={add}>Copy this scene</Button><Button disabled={x.scenes.length < 2} onClick={() => { const rest = x.scenes.filter(s => s.id !== x.scene); onChange({ ...x, scenes: rest, scene: rest[0].id }) }}>Remove this scene</Button></div>
    <div className="scroll grid"><table><thead><tr><th>Dimmer, %</th>{x.scenes.map(s => <th key={s.id}>{s.id === x.scene ? <b>{s.name}</b> : s.name}</th>)}</tr></thead><tbody>
      {on.map(q => <tr key={q.id}><td>{nameOf(x, q)}</td>{x.scenes.map(s => <td key={s.id}><NumberField bare label={`${nameOf(x, q)}, ${s.name}`} value={Math.round((s.levels[q.id] ?? 0) * 100)} step={5} min={0} max={100} onCommit={v => set(s.id, { levels: { ...s.levels, [q.id]: v / 100 } })} /></td>)}</tr>)}
      <tr><td>Fade, seconds</td>{x.scenes.map(s => <td key={s.id}><NumberField bare label={`Fade, ${s.name}`} value={s.fade} step={1} min={0} max={600} onCommit={fade => set(s.id, { fade })} /></td>)}</tr><tr><td>Hours a year</td>{x.scenes.map(s => <td key={s.id}><NumberField bare label={`Hours, ${s.name}`} value={s.hours} step={10} min={0} max={8784} onCommit={hours => set(s.id, { hours })} /></td>)}</tr>
      <tr><td>Power, W</td>{x.scenes.map(s => <td key={s.id}>{Math.round(loadOf(x, l.lamps, s).watts).toLocaleString('en')}</td>)}</tr><tr><td>Nave, lux</td>{x.scenes.map(s => <td key={s.id}>{n0(levelOn(x, l.results, 'nave', s).mean)}</td>)}</tr><tr><td>Altar, lux</td>{x.scenes.map(s => <td key={s.id}>{n0(levelOn(x, l.results, 'altar', s).mean)}</td>)}</tr>
    </tbody></table></div><TextField key={x.scene} label="Name of this scene" value={sceneOf(x).name} onCommit={name => name && set(x.scene, { name: name.slice(0, 60) })} /></>
}
function Energy({ l, onChange }: OfficeProps) {
  const x = l.design, load = loadOf(x, l.lamps), sky = skyOf(x, l.results), looks = frontLooks(x, l.results)
  return <><div className="bar2"><Pick label="Surroundings" value={x.zone} options={[{ value: 'E1', label: 'E1, dark country' }, { value: 'E2', label: 'E2, a village' }, { value: 'E3', label: 'E3, a town' }, { value: 'E4', label: 'E4, a great city' }]} onChange={zone => onChange({ ...x, zone })} /></div>
    <div className="pair"><div><Heading hint="The load while this scene is on, and the year’s use if every scene burns for its hours.">Power</Heading><Facts items={[['Inside', `${Math.round(load.inside).toLocaleString('en')} W`], ['Outside', `${Math.round(load.outside).toLocaleString('en')} W`], ['Fittings lit', load.count], ['In a year', `${Math.round(yearly(x, l.lamps)).toLocaleString('en')} kWh`]]} />
      <Heading hint="Limits from the Institution of Lighting Professionals for the surroundings chosen, before the late hour when lights are cut back.">Night sky</Heading><Facts items={[['Light past the church, upwards', <>{sky > Math.max(0.02, SKY_MOST[x.zone]) && <Status state="risk" />}{(sky * 100).toFixed(1)}%</>], ['At most, upwards', `${SKY_MOST[x.zone] * 100}%`], ['West front looks', <>{looks > WALL_MOST[x.zone] && <Status state="risk" />}{looks.toFixed(1)} cd/m²</>], ['At most, front', `${WALL_MOST[x.zone]} cd/m²`]]} /></div>
      <div><Heading hint={`The unified glare rating. Under 10 is not noticed. At most ${UGR_MOST} is asked for where people read. Whoever stands at the altar faces the lights that show them, so that figure is always higher.`}>Glare</Heading><table><thead><tr><th>Eyes at</th><th>Rating</th></tr></thead><tbody>{glareAt(x, l.results, l.eyes).map((e, i) => <tr key={i}><td>{e.name}{i < 6 ? (i % 2 ? ', north side' : ', south side') : ''}</td><td>{e.ugr > UGR_MOST && i < l.eyes.length - 1 && <Status state="risk" />}{e.ugr < 10 ? 'under 10' : e.ugr.toFixed(0)}</td></tr>)}</tbody></table></div></div></>
}
