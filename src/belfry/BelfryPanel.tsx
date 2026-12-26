import { DialRoot, useDialKit, type DialConfig } from 'dialkit'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { Switch } from '@ui-sdk/react/switch'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { PIED } from '../model/params'
import { SYMBOLS } from '../model/symbols'
import { analyseBelfry, type BelfryAnalysis } from './analyse'
import './belfry.css'
import { clampBelfry, RANGE, type BelfryDesign, type Measure, type Tower } from './design'
import { Glyph, Louvres, Section } from './Drawing'
import { CHOICES, difference, largestFor, mend, recommend, ROLES, STEPS, type ChoiceKey, type StepId } from './guide'
import { canRing, listen, type BellSound, type How } from './listen'
import { castOf, castRing, ringOf, TUNINGS } from './ring'
import { USES } from './uses'

const IN_STEP: Record<StepId, { choices: ChoiceKey[]; measures: Measure[] }> = {
  bells: { choices: ['tuning', 'rib', 'place'], measures: ['count', 'largest'] },
  hanging: { choices: ['hanging', 'axis'], measures: ['swing'] },
  frame: { choices: ['frame', 'bracing'], measures: ['timber', 'clearance', 'seat'] },
  louvres: { choices: ['covering'], measures: ['slope', 'gap'] },
}
/** DialKit writes each label from its name. */
const DIAL: Record<Measure, { name: string; label: string; unit: string; about: string }> = {
  count: { name: 'numberOfBells', label: 'Number of bells', unit: '', about: '' },
  largest: { name: 'greatestBell', label: 'Greatest bell', unit: 'm', about: 'Across the mouth. Twice as wide sounds an octave lower and weighs about eight times as much.' },
  swing: { name: 'swingToEachSide', label: 'Swing to each side', unit: '°', about: 'Wider is louder and livelier, and pulls harder. A great bell usually swings less than a small one.' },
  timber: { name: 'timberThickness', label: 'Timber thickness', unit: 'm', about: 'Thicker oak bows less and keeps its joints longer.' },
  clearance: { name: 'roomToTheWalls', label: 'Room to the walls', unit: 'm', about: 'The frame must be free to give. If it touches, it knocks.' },
  seat: { name: 'heightInTheTower', label: 'Height in the tower', unit: '', about: 'From 0 at the floor of the bell chamber. Higher carries farther, and rocks the tower more.' },
  slope: { name: 'slopeOfTheBoards', label: 'Slope of the boards', unit: '°', about: 'Steeper keeps out more rain, and more of the sound in.' },
  gap: { name: 'spaceBetweenBoards', label: 'Space between boards', unit: 'm', about: 'Wider lets out more sound, and at last the rain in. 0 leaves the openings bare.' },
}
const WORD = { stands: 'Sound', risk: 'At risk', fails: 'Fails' } as const, RANK = { stands: 2, risk: 1, fails: 0 }
const tonnes = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`)
const patchOf = (key: ChoiceKey, value: string, d: BelfryDesign): Partial<BelfryDesign> => (key === 'tuning' && value === 'own' ? { tuning: 'own', own: castRing(d).map(b => Math.round(b.diameter * 100) / 100) } : { [key]: value })
const same = (a: BelfryDesign, b: BelfryDesign) => (Object.keys(a) as (keyof BelfryDesign)[]).every(k => (k === 'own' ? a.tuning !== 'own' || String(a.own) === String(b.own) : a[k] === b[k]))
const asGiven = () => { try { return localStorage.getItem('cathedral.belfry.guidance') !== 'off' } catch { return true } }

function Sliders({ step, value, measures, onChange }: { step: StepId; value: BelfryDesign; measures: Measure[]; onChange: (p: Partial<BelfryDesign>) => void }) {
  const config: DialConfig = {}
  for (const k of measures) { const [a, b, s] = RANGE[k], v = value[k]; config[DIAL[k].name] = k === 'count' ? { type: 'stepper', default: v, min: a, max: b } : [v, Math.min(a, v), Math.max(b, v), s] }
  const got = useDialKit('Belfry', config, { id: `belfry-${step}` }) as Record<string, number>, packed = JSON.stringify(got), first = useRef(packed), seen = useRef(value)
  useEffect(() => { seen.current = value }, [value])
  useEffect(() => {
    if (packed === first.current) return
    const p: Partial<BelfryDesign> = {}; for (const k of measures) { const v = got[DIAL[k].name]; if (typeof v === 'number' && Math.abs(v - seen.current[k]) > 1e-9) p[k] = v }
    if (Object.keys(p).length) onChange(p)
  }, [packed]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export interface BelfryPanelProps {
  value: BelfryDesign; towers: Tower[]
  onChange: (d: BelfryDesign) => void
  /** The belfry being pointed at but not yet chosen, or null. */
  onPreview?: (d: BelfryDesign | null) => void
  sound?: BellSound | null
}

/** Everything about the belfry in one place: a drawing that shows a choice before it is made, plain advice, and the sound. */
export function BelfryPanel({ value, towers, onChange, onPreview, sound }: BelfryPanelProps) {
  const [step, setStep] = useState<StepId>('bells'), [guided, setGuided] = useState(asGiven), [turn, setTurn] = useState(0)
  const [tried, setTried] = useState<{ name: string; design: BelfryDesign } | null>(null), [past, setPast] = useState<BelfryDesign[]>([]), [ringing, setRinging] = useState('')
  const stop = useRef<(() => void) | null>(null), tell = useRef(onPreview); useEffect(() => { tell.current = onPreview }, [onPreview])
  useEffect(() => () => { stop.current?.(); tell.current?.(null) }, [])

  const now = useMemo(() => analyseBelfry(value, towers), [value, towers]), later = useDeferredValue(value)
  const shown = tried?.design ?? value, then = useMemo(() => (tried ? analyseBelfry(tried.design, towers) : now), [tried, towers, now]), change = useMemo(() => (tried ? difference(now, then) : []), [tried, now, then])
  const { count, tuning, rib, covering } = later
  const start = useMemo(() => recommend({ ...later, own: [] }, towers), [count, tuning, rib, covering, towers]) // eslint-disable-line react-hooks/exhaustive-deps
  const best = useMemo(() => (step === 'bells' && tuning !== 'own' ? largestFor(later, towers) : null), [later, towers, step, tuning])
  const ring = useMemo(() => ringOf(value, towers), [value, towers]), own = value.tuning === 'own', room = useMemo(() => [value, start], [value, start])

  const look = (name: string, design: BelfryDesign | null) => { const t = design && !same(design, value) ? { name, design } : null; setTried(t); onPreview?.(t?.design ?? null) }
  const drop = () => look('', null)
  /** A choice made outside the sliders, which must then be redrawn. */
  const choose = (d: BelfryDesign) => { drop(); if (same(d, value)) return; setPast(p => [...p.slice(-19), value]); onChange(d); setTurn(t => t + 1) }
  const undo = () => { const d = past.at(-1); if (!d) return; drop(); setPast(p => p.slice(0, -1)); onChange(d); setTurn(t => t + 1) }
  /** What pointing at something, or reaching it with the keyboard, shows before it is chosen. */
  const trying = (name: string, d: BelfryDesign) => ({ onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') look(name, d) }, onPointerLeave: drop, onFocus: (e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) look(name, d) }, onBlur: drop, onClick: () => choose(d) })
  const sounds = canRing(sound)
  const hear = (id: string, d: BelfryDesign, how: How, from = 0) => {
    if (!canRing(sound)) return
    if (ringing === id) return stop.current?.()
    const bells = ringOf(d, towers); setRinging(id); stop.current = listen(sound, how === 'one' ? bells.slice(from, from + 1) : bells, how, analyseBelfry(d, towers).open, () => setRinging(r => (r === id ? '' : r)))
  }
  const Listen = ({ id, d, how, from, children }: { id: string; d: BelfryDesign; how: How; from?: number; children: string }) => <button className="listen" aria-pressed={ringing === id} onClick={() => hear(id, d, how, from)}>{ringing === id ? 'Stop' : children}</button>

  const measures = IN_STEP[step].measures.filter(k => !(k === 'swing' && (value.hanging === 'still' || value.hanging === 'full')) && !(k === 'clearance' && value.frame === 'walls') && !(k === 'largest' && own))
  const def = STEPS.find(s => s.id === step)!, trouble = now.checks.filter(c => c.status !== 'stands').sort((a, b) => a.safety - b.safety), fine = now.checks.filter(c => c.status === 'stands')
  const cures = useMemo(() => { const a = analyseBelfry(later, towers); return new Map(a.checks.filter(c => c.status !== 'stands').map(c => [c.part, mend(later, towers, c, a)])) }, [later, towers])
  const great = ring[0], suggested = !same(start, value)
  const guidance = (on: boolean) => { setGuided(on); try { localStorage.setItem('cathedral.belfry.guidance', on ? 'on' : 'off') } catch { /* A private window keeps nothing. */ } }

  if (!towers.length) return <section className="belfry"><div className="lead"><h2>Belfry</h2><p>There is no tower to hang bells in. Raise a tower first.</p></div></section>
  return (
    <section className="belfry" data-guided={guided}>
      <div className="lead"><h2>Belfry</h2><label><Switch checked={guided} onCheckedChange={guidance} />Guidance</label></div>

      <figure className="view" data-trying={!!tried}>
        <Section design={shown} now={tried ? value : undefined} room={room} towers={towers} label={`The bell chambers cut down the middle, with ${shown.count === 1 ? 'one bell' : `${shown.count} bells`}`} />
        <figcaption aria-live="polite">
          {tried ? <><b>{tried.name}</b>{change.length ? <ul>{change.slice(0, 3).map(c => <li key={c.text} data-good={c.good}>{c.text}</li>)}</ul> : <p>No change to weight or strength.</p>}</>
            : <><b><i data-status={now.status} />{now.status === 'stands' ? 'A sound belfry' : `${now.worst.label}: ${WORD[now.worst.status].toLowerCase()}`}</b><p>{great && `Greatest bell ${great.note}, ${great.diameter.toFixed(2)} m, ${tonnes(great.mass)}. ${count === 1 ? '' : `${tonnes(now.bronze)} of bronze in all.`}`}</p></>}
        </figcaption>
      </figure>
      <div className="acts">
        {sounds && <><Listen id="one" d={value} how="one">Greatest bell</Listen>{value.count > 1 && <Listen id="each" d={value} how="each">Each in turn</Listen>}<Listen id="peal" d={value} how="peal">{value.count > 1 ? 'All together' : 'Swinging'}</Listen></>}
        <button className="undo" onClick={undo} disabled={!past.length}>Undo</button>
      </div>

      {guided && suggested && <div className="start"><p><b>A good place to start.</b> {startText(start, towers)}</p><div><button className="primary" {...trying('The suggested belfry', start)}>Use this</button>{sounds && <Listen id="start" d={start} how="peal">Listen</Listen>}</div></div>}

      {trouble.map(c => <div className="check" key={c.part} data-status={c.status}>
        <b><i data-status={c.status} />{c.label}: {WORD[c.status].toLowerCase()}</b><p>{c.why}</p>
        {cures.get(c.part)?.length ? <div>{cures.get(c.part)!.map(r => <button key={r.say} {...trying(r.say, { ...value, ...r.patch })}>{r.say}</button>)}</div> : <p>{c.fix}</p>}
      </div>)}

      <SegmentedControl value={step} onValueChange={v => { if (v) { drop(); setStep(v as StepId) } }} aria-label="Part of the belfry">
        <SegmentedControlIndicator />{STEPS.map(s => <SegmentedControlItem key={s.id} value={s.id}>{s.name}</SegmentedControlItem>)}
      </SegmentedControl>
      {guided && <p className="intro">{def.intro}</p>}
      {step === 'louvres' && <Louvres design={shown} tower={towers[0]} />}

      {step === 'bells' && <div className="roles" role="group" aria-label="How many bells">{ROLES.map(r => { const d = { ...value, count: r.count, ...(own ? { own: castRing({ ...value, count: r.count }).map(b => b.diameter) } : {}) }; return <button key={r.count} className="option" aria-pressed={value.count === r.count} {...trying(r.name, d)}><Count n={r.count} /><span><b>{r.name}</b>{guided && <small>{r.text}</small>}</span></button> })}</div>}

      <Sliders key={`${step}-${turn}-${measures.join()}`} step={step} value={value} measures={measures} onChange={p => { drop(); onChange({ ...value, ...p }) }} />
      <DialRoot mode="inline" theme="dark" productionEnabled />
      {guided && <dl className="about">{measures.filter(k => DIAL[k].about).map(k => <div key={k}><dt>{DIAL[k].label}{DIAL[k].unit === 'm' ? ', in metres' : DIAL[k].unit ? ', in degrees' : ''}</dt><dd>{DIAL[k].about}{k === 'largest' && best && Math.abs(best - value.largest) > 0.04 && <> As the rest now stands, these towers carry up to {best.toFixed(2)} m well. <button {...trying(`A greatest bell of ${best.toFixed(2)} m`, { ...value, largest: best })}>Try it</button></>}</dd></div>)}</dl>}

      {IN_STEP[step].choices.map(key => { const c = CHOICES[key]; if (key === 'axis' && value.hanging === 'still') return null
        return <div className="choice" key={key} role="group" aria-label={c.label}>
          <h3>{c.label}</h3>{guided && <p>{c.why}</p>}
          {c.options.map(o => <Card key={o.value} of={key} option={o} on={value[key] === o.value} guided={guided} advised={guided && start[key] === o.value} worse={worst(now, later, towers, patchOf(key, o.value, later))} steps={key === 'tuning' ? TUNINGS[o.value as keyof typeof TUNINGS] : undefined} act={trying(o.name, { ...value, ...patchOf(key, o.value, value) })}>
            {sounds && (key === 'tuning' || key === 'rib' || key === 'hanging') && o.value !== 'own' && <Listen id={key + o.value} d={{ ...value, ...patchOf(key, o.value, value) }} how={key === 'hanging' ? 'peal' : 'each'}>Listen</Listen>}
          </Card>)}
        </div> })}

      {step === 'bells' && <table className="ring"><caption>The ring</caption><thead><tr><th>Note</th><th>Width, m</th><th>Weight</th><th>Tower</th>{sounds && <th />}</tr></thead><tbody>{ring.map((b, i) => <tr key={i}>
        <td>{b.note}</td>
        <td><Field><NumberInput value={Math.round(b.diameter * 100) / 100} step={0.01} onValueCommit={v => { if (v === null || Math.abs(v - b.diameter) < 0.006) return; const w = ring.map(x => Math.round(x.diameter * 100) / 100); w[i] = clampBelfry('largest', v); choose({ ...value, tuning: 'own', own: w.sort((x, y) => y - x) }) }}><FieldLabel className="unseen">{`Width of bell ${i + 1}`}</FieldLabel><NumberInputGroup><NumberInputControl /></NumberInputGroup></NumberInput></Field></td>
        <td>{tonnes(b.mass)}</td><td>{b.tower === 'north' ? 'North' : 'South'}</td>{sounds && <td><Listen id={`bell${i}`} d={value} how="one" from={i}>Hear</Listen></td>}
      </tr>)}</tbody></table>}

      {measures.some(k => k !== 'count') && <details className="exact"><summary>Exact values, past the usual range if you like</summary>{measures.filter(k => k !== 'count').map(k => { const v = value[k], beyond = v < RANGE[k][0] || v > RANGE[k][1]
        return <Field key={k}><NumberInput value={v} step={RANGE[k][2]} onValueCommit={x => { if (x !== null && x !== v) choose({ ...value, [k]: clampBelfry(k, x) }) }}><FieldLabel>{DIAL[k].label}</FieldLabel><NumberInputGroup><NumberInputControl /></NumberInputGroup><span className="unit">{DIAL[k].unit === 'm' ? `m, ${(v / PIED).toFixed(1)} pieds` : DIAL[k].unit}{beyond && <em>beyond the usual</em>}</span></NumberInput></Field> })}</details>}

      {fine.length > 0 && <details className="sound"><summary>{trouble.length ? `${fine.length} other checks are sound` : `All ${fine.length} checks are sound`}</summary>{fine.map(c => <p key={c.part}><b><i data-status="stands" />{c.label}</b> {c.why}</p>)}</details>}

      <details className="meanings"><summary>When the bells ring, and what they mean</summary>
        {USES.map(u => <blockquote key={u.title}><b>{u.title}</b><span>{u.text}</span><q>{u.quote}</q><cite>{u.source}{u.bells > value.count ? `. This asks for ${u.bells === 2 ? 'two bells' : 'several bells'}.` : ''}</cite></blockquote>)}
        {SYMBOLS.filter(s => s.part === 'bells' || s.part === 'bronze').map(s => <blockquote key={s.title}><b>{s.title}</b><span>{s.text}</span>{s.quote && <q>{s.quote}</q>}<cite>{s.source}</cite></blockquote>)}
      </details>
      <p className="limits">A guide for design, worked out from published bell and tower rules. A real tower needs an engineer.</p>
    </section>
  )
}

/** The worst that a choice would do to the belfry, if it would make matters worse than they are. */
function worst(now: BelfryAnalysis, d: BelfryDesign, towers: Tower[], p: Partial<BelfryDesign>) {
  const a = analyseBelfry({ ...d, ...p }, towers), c = a.checks.filter(c => RANK[c.status] < RANK[now.checks.find(o => o.part === c.part)?.status ?? 'stands']).sort((x, y) => RANK[x.status] - RANK[y.status])[0]
  return c ? { status: c.status, text: `${c.label}: ${c.status === 'fails' ? 'would fail' : 'at risk'}` } : null
}

function startText(d: BelfryDesign, towers: Tower[]) {
  const g = castOf(d.largest, d.rib), how = d.hanging === 'swing' ? 'swinging' : d.hanging === 'balanced' ? 'balanced to swing gently' : 'hanging still'
  return `${d.count === 1 ? 'One bell' : `${d.count} bells`} ${how}, the greatest ${g.diameter.toFixed(2)} m wide (${g.note}, ${tonnes(g.mass)}), in an oak frame that stands free of the walls. It is about the largest ${d.count === 1 ? 'bell' : 'ring'} that ${towers.length > 1 ? 'these towers carry' : 'this tower carries'} with room to spare.`
}

function Count({ n }: { n: number }) {
  const cols = n > 4 ? 4 : n, rows = Math.ceil(n / cols), s = n === 1 ? 24 : 13
  return <svg className="glyph" viewBox="0 0 60 40" aria-hidden>{Array.from({ length: n }, (_, i) => { const x = 30 + ((i % cols) - (cols - 1) / 2) * 14, y = 20 + (Math.floor(i / cols) - (rows - 1) / 2) * 16; return <path key={i} className="bronze" d={`M${x - s * 0.5} ${y + s * 0.4}Q${x - s * 0.32} ${y + s * 0.2} ${x - s * 0.3} ${y - s * 0.15}Q${x - s * 0.28} ${y - s * 0.42} ${x} ${y - s * 0.42}Q${x + s * 0.28} ${y - s * 0.42} ${x + s * 0.3} ${y - s * 0.15}Q${x + s * 0.32} ${y + s * 0.2} ${x + s * 0.5} ${y + s * 0.4}Z`} /> })}</svg>
}

function Card({ of, option: o, on, guided, advised, worse, steps, act, children }: { of: ChoiceKey; option: (typeof CHOICES)[ChoiceKey]['options'][number]; on: boolean; guided: boolean; advised: boolean; worse: { status: 'stands' | 'risk' | 'fails'; text: string } | null; steps?: number[]; act: React.ComponentProps<'button'>; children?: React.ReactNode }) {
  return <div className="card">
    <button className="option" aria-pressed={on} {...act}><Glyph of={of} value={o.value} steps={steps} /><span>
      <b>{o.name}{advised && !on && <mark>Suggested</mark>}</b>{guided && <small>{o.text}</small>}{o.apart && <small className="apart">{o.apart}</small>}
      {!on && worse && <small className="warn"><i data-status={worse.status} />{worse.text}</small>}
    </span></button>{children}
  </div>
}
