import { DialRoot, useDialKit, type DialConfig } from 'dialkit'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { Switch } from '@ui-sdk/react/switch'
import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { PIED } from '../model/params'
import { SYMBOLS } from '../model/symbols'
import type { Check } from '../structure/analyse'
import { analyseBelfry, type BelfryAnalysis, type BelfryCheck } from './analyse'
import './belfry.css'
import { carry, type Carry } from './carry'
import { BellByBell, resize } from './BellByBell'
import { clampBelfry, type BelfryDesign, type Tower } from './design'
import { Elevation, Glyph, Louvres, Section } from './Drawing'
import { CHOICES, difference, GROUPS, largestFor, mend, recommend, ROLES, STEPS, type ChoiceKey, type StepId, type Told } from './guide'
import { canRing, listen, type BellSound, type How } from './listen'
import { castOf, castRing, ringOf, TUNINGS } from './ring'
import type { Stage } from './stage'
import { km } from './lessons'
import { USES } from './uses'
import { alike, clampWhole, held, MODELS, modelPatch, rangeOf, reshape, steady, topPatch, type Hold, type Whole, type WholeMeasure } from './whole'

const IN_STEP: Record<StepId, { choices: ChoiceKey[]; measures: WholeMeasure[] }> = {
  tower: { choices: ['corners', 'parapet', 'gargoyles'], measures: ['height', 'wall', 'buttress', 'cornerTall', 'parapetHigh'] },
  openings: { choices: ['hood', 'cusps', 'shafts'], measures: ['openings', 'rows', 'openWide', 'openTall', 'sharp', 'lights', 'foils', 'bars', 'rolls', 'hoodTall'] },
  top: { choices: ['top', 'arris', 'finial'], measures: ['spire', 'spireShare', 'spireWide', 'lantern', 'lucarnes'] },
  bells: { choices: ['tuning', 'shape', 'rib', 'place'], measures: ['count', 'largest', 'tall'] },
  each: { choices: ['badge', 'loops'], measures: ['rules'] },
  hanging: { choices: ['hanging', 'axis'], measures: ['swing'] },
  frame: { choices: ['frame', 'bracing', 'joints'], measures: ['timber', 'brace', 'post', 'clearance', 'headroom', 'seat'] },
  louvres: { choices: ['covering', 'edge'], measures: ['slope', 'gap', 'board', 'boardThick', 'recess'] },
}
/** DialKit writes each label from its name. */
const DIAL: Record<WholeMeasure, { name: string; label: string; unit: string; about: string }> = {
  height: { name: 'heightOfTheTowers', label: 'Height of the towers', unit: 'm', about: 'From the ground to the walk. Higher carries the sound farther and catches more wind.' },
  wall: { name: 'wallThickness', label: 'Wall thickness', unit: 'm', about: 'Thicker walls hold the swing and the storm, and leave the bells less room.' },
  buttress: { name: 'buttresses', label: 'Buttresses', unit: '', about: 'How far they stand out at the corners. 1 is usual and 0 leaves them off. Stout ones narrow the openings.' },
  cornerTall: { name: 'heightOfTheCorners', label: 'Height of the corners', unit: '', about: '' },
  parapetHigh: { name: 'heightOfTheParapet', label: 'Height of the parapet', unit: 'm', about: '' },
  openings: { name: 'openingsSideBySide', label: 'Openings side by side', unit: '', about: '' },
  rows: { name: 'rowsOfOpenings', label: 'Rows of openings', unit: '', about: '' },
  openWide: { name: 'widthTheyTake', label: 'Width they take', unit: '', about: 'Share of the face. Wider lets out more sound and leaves less stone.' },
  openTall: { name: 'heightTheyTake', label: 'Height they take', unit: '', about: 'Share of each storey.' },
  sharp: { name: 'pointOfTheArch', label: 'Point of the arch', unit: '', about: '1 is a round arch. 1.7 is drawn from the far side of the opening, and more than that is a lancet.' },
  lights: { name: 'lightsInEach', label: 'Lights in each', unit: '', about: 'Stone bars divide the opening. 1 leaves it whole.' },
  foils: { name: 'lobesInTheCircle', label: 'Lobes in the circle', unit: '', about: '' },
  bars: { name: 'thicknessOfTheBars', label: 'Thickness of the bars', unit: 'm', about: 'Slim bars let out more sound.' },
  rolls: { name: 'rollsOfMoulding', label: 'Rolls of moulding', unit: '', about: 'Each catches a line of light round the arch.' },
  hoodTall: { name: 'heightOverTheArch', label: 'Height over the arch', unit: '', about: '' },
  spire: { name: 'heightAboveTheWalk', label: 'Height above the walk', unit: 'm', about: 'Of whatever stands on top. A taller spire is heavier and catches more of the storm.' },
  spireShare: { name: 'shareOfThatHeight', label: 'Share of that height', unit: '', about: 'For this tower alone. At Chartres the two spires are of different heights.' },
  spireWide: { name: 'widthOfTheFoot', label: 'Width of the foot', unit: '', about: 'Against the most the tower has room for. A wide foot stands firmest.' },
  lantern: { name: 'eightSidedStorey', label: 'Eight-sided storey', unit: '', about: 'Share of the height given to a storey under the spire. At Freiburg it is open and about as tall as it is fine.' },
  lucarnes: { name: 'rowsOfGabledWindows', label: 'Rows of gabled windows', unit: '', about: '' },
  tall: { name: 'heightOfTheBells', label: 'Height of the bells', unit: '', about: 'Against the usual for their shape. Taller weighs more and needs more room to swing.' },
  rules: { name: 'raisedRings', label: 'Raised rings', unit: '', about: '' },
  brace: { name: 'thicknessOfTheBraces', label: 'Thickness of the braces', unit: '', about: 'Against the main timbers. They take the swing, so this tells on the joints first.' },
  post: { name: 'thicknessOfThePosts', label: 'Thickness of the posts', unit: '', about: '' },
  headroom: { name: 'roomOverTheBells', label: 'Room over the bells', unit: 'm', about: 'Left in every storey of the frame, for ropes and for the hands that grease the axles.' },
  board: { name: 'depthOfTheBoards', label: 'Depth of the boards', unit: 'm', about: 'Deeper boards overlap more, and stop more rain.' },
  boardThick: { name: 'thicknessOfTheBoards', label: 'Thickness of the boards', unit: 'm', about: '' },
  recess: { name: 'setBack', label: 'Set back', unit: 'm', about: 'Behind the stone bars, or behind the face of the wall where there are none.' },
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
const Guide = lazy(() => import('./Guide').then(m => ({ default: m.Guide })))
const STONE: StepId[] = ['tower', 'openings', 'top']
const same = (a: Whole, b: Whole) => (Object.keys(a) as (keyof Whole)[]).every(k => (k === 'own' ? a.tuning !== 'own' || String(a.own) === String(b.own) : typeof a[k] === 'object' ? JSON.stringify(a[k]) === JSON.stringify(b[k]) : a[k] === b[k]))
/** What a choice changes, for the towers in hand. */
function chosen(w: Whole, on: Hold, key: ChoiceKey, value: string, wide: number): Whole {
  if (key === 'top') return reshape(w, on, topPatch(w, on, value as Stage['top'], wide))
  return reshape(w, on, (key === 'tuning' && value === 'own' ? { tuning: 'own', own: castRing(w).map(b => Math.round(b.diameter * 100) / 100) } : { [key]: value }) as Partial<Whole>)
}
interface Weighed { carry: Carry; towers: Tower[]; a: BelfryAnalysis; checks: Told[]; bronze: number; loads: BelfryAnalysis['loads']; open: number; status: Told['status']; worst: Told }
/** Which measures matter for what is chosen now. */
const matters = (k: WholeMeasure, v: Whole, on: Hold): boolean => {
  const eight = v.top === 'stone' || v.top === 'openwork' || v.top === 'lead'
  if (k === 'swing') return v.hanging !== 'still' && v.hanging !== 'full'
  if (k === 'clearance') return v.frame !== 'walls'
  if (k === 'largest') return v.tuning !== 'own'
  if (k === 'hoodTall') return v.hood === 'gable' || v.hood === 'ogee'
  if (k === 'foils') return v.lights > 1
  if (k === 'bars') return v.lights > 1 || v.cusps === 'yes'
  if (k === 'cornerTall') return v.corners !== 'none'
  if (k === 'parapetHigh') return v.parapet !== 'none'
  if (k === 'spireShare') return on !== 'both' && v.top !== 'flat'
  if (k === 'spire') return v.top !== 'flat'
  if (k === 'spireWide' || k === 'lantern') return eight
  if (k === 'lucarnes') return v.top === 'stone' || v.top === 'lead' || v.top === 'pyramid'
  if (k === 'board' || k === 'boardThick' || k === 'recess' || k === 'slope') return v.gap >= 0.02
  return true
}
const asGiven = () => { try { return localStorage.getItem('cathedral.belfry.guidance') !== 'off' } catch { return true } }

function Sliders({ step, value, measures, onChange }: { step: StepId; value: Whole; measures: WholeMeasure[]; onChange: (p: Partial<Whole>) => void }) {
  const config: DialConfig = {}
  for (const k of measures) { const [a, b, s] = rangeOf(k), v = value[k]; config[DIAL[k].name] = s === 1 && b <= 12 ? { type: 'stepper', default: v, min: a, max: b } : [v, Math.min(a, v), Math.max(b, v), s] }
  const got = useDialKit('Belfry', config, { id: `belfry-${step}` }) as Record<string, number>, packed = JSON.stringify(got), first = useRef(packed), seen = useRef(value)
  useEffect(() => { seen.current = value }, [value])
  useEffect(() => {
    if (packed === first.current) return
    const p: Partial<Whole> = {}; for (const k of measures) { const v = got[DIAL[k].name]; if (typeof v === 'number' && Math.abs(v - seen.current[k]) > 1e-9) p[k] = v }
    if (Object.keys(p).length) onChange(p)
  }, [packed]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export interface BelfryPanelProps {
  value: Whole
  /** The towers as a design would have them. */
  towersFor: (w: Whole) => Tower[]
  /** How the stone of the towers and their spires stands up to it. */
  judge: (w: Whole) => Check[]
  onChange: (w: Whole) => void
  /** The belfry being pointed at but not yet chosen, or null. */
  onPreview?: (w: Whole | null) => void
  /** Brings the eye to the towers, or in among the bells. */
  onSee?: (where: 'towers' | 'bells') => void
  /** The bells have begun to ring, or have stopped. */
  onRing?: (on: boolean) => void
  sound?: BellSound | null
}

/** Everything about the belfry in one place: a drawing that shows a choice before it is made, plain advice, and the sound. */
export function BelfryPanel({ value, towersFor, judge, onChange, onPreview, onSee, onRing, sound }: BelfryPanelProps) {
  const [step, setStep] = useState<StepId>('tower'), [on, setOn] = useState<Hold>('both'), [guided, setGuided] = useState(asGiven), [learning, learn] = useState(false), [turn, setTurn] = useState(0)
  const [tried, setTried] = useState<{ name: string; design: Whole } | null>(null), [past, setPast] = useState<Whole[]>([]), [ringing, setRinging] = useState('')
  const stop = useRef<(() => void) | null>(null), tell = useRef(onPreview), rung = useRef(onRing); useEffect(() => { tell.current = onPreview; rung.current = onRing }, [onPreview, onRing])
  useEffect(() => () => { stop.current?.(); tell.current?.(null) }, [])
  const group = GROUPS.find(g => g.steps.includes(step))!, stony = STONE.includes(step)

  // What has been worked out once is kept, because pointing at a choice asks for the same answers again and again.
  const weigh = useMemo(() => {
    const kept = new Map<string, Weighed>()
    return (w: Whole): Weighed => {
      const k = JSON.stringify(w), had = kept.get(k); if (had) return had
      const towers = towersFor(w), a = analyseBelfry(w, towers), checks: Told[] = [...a.checks, ...judge(w).map(c => ({ ...c, part: `church ${c.part}` }))], worst = checks.reduce((p, c) => (RANK[c.status] < RANK[p.status] || (c.status === p.status && c.safety < p.safety) ? c : p), checks[0] ?? a.worst)
      const out = { towers, a, checks, carry: carry(w, towers), bronze: a.bronze, loads: a.loads, open: a.open, worst, status: worst?.status ?? 'stands' }; if (kept.size > 120) kept.delete(kept.keys().next().value!); kept.set(k, out); return out
    }
  }, [towersFor, judge])
  const know = useCallback((w: Whole) => weigh(w), [weigh]), now = useMemo(() => weigh(value), [value, weigh]), later = useDeferredValue(value), towers = now.towers
  const shown = tried?.design ?? value, then = useMemo(() => (tried ? weigh(tried.design) : now), [tried, weigh, now]), change = useMemo(() => (tried ? difference(now, then) : []), [tried, now, then])
  const { count, tuning, rib, covering } = later, tower = towers.find(t => t.id === (on === 'north' ? 'north' : 'south')) ?? towers[0], wide = tower ? tower.inside + 2 * tower.wall : 8
  const start = useMemo((): Whole => ({ ...later, ...recommend({ ...later, own: [] }, weigh(later).towers) }), [count, tuning, rib, covering, towers]) // eslint-disable-line react-hooks/exhaustive-deps
  const best = useMemo(() => (step === 'bells' && tuning !== 'own' ? largestFor(later, weigh(later).towers) : null), [later, weigh, step, tuning])
  const ring = useMemo(() => ringOf(value, towers), [value, towers]), own = value.tuning === 'own', room = useMemo(() => [value, start], [value, start]), cast = useMemo(() => castRing(value), [value])
  const hand = held(value, on)

  const look = (name: string, design: Whole | null) => { const t = design && !same(design, value) ? { name, design } : null; setTried(t); onPreview?.(t?.design ?? null) }
  const drop = () => look('', null)
  /** A choice made outside the sliders, which must then be redrawn. */
  const choose = (d: Whole) => { drop(); if (same(d, value)) return; setPast(p => [...p.slice(-29), value]); onChange(d); setTurn(t => t + 1) }
  const undo = () => { const d = past.at(-1); if (!d) return; drop(); setPast(p => p.slice(0, -1)); onChange(d); setTurn(t => t + 1) }
  /** What pointing at something, or reaching it with the keyboard, shows before it is chosen. */
  const trying = (name: string, d: Whole) => ({ onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') look(name, d) }, onPointerLeave: drop, onFocus: (e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) look(name, d) }, onBlur: drop, onClick: () => choose(d) })
  // A slide of the hand is one step back, however many values it passes through.
  const sliding = useRef(0), slide = (p: Partial<Whole>) => { drop(); const t = performance.now(); if (t - sliding.current > 800) setPast(x => [...x.slice(-29), value]); sliding.current = t; onChange(reshape(value, on, p)) }
  const sounds = canRing(sound)
  const hear = (id: string, d: Whole, how: How, from = 0, far?: number) => {
    if (!canRing(sound)) return
    if (ringing === id) return stop.current?.()
    const w = weigh(d), bells = ringOf(d, w.towers); setRinging(id); stop.current = listen(sound, how === 'one' ? bells.slice(from, from + 1) : bells, how, w.open, () => setRinging(r => (r === id ? '' : r)), far)
  }
  useEffect(() => { rung.current?.(!!ringing) }, [ringing])
  const Listen = ({ id, d, how, from, children }: { id: string; d: Whole; how: How; from?: number; children: string }) => <button className="listen" aria-pressed={ringing === id} onClick={() => hear(id, d, how, from)}>{ringing === id ? 'Stop' : children}</button>

  const measures = IN_STEP[step].measures.filter(k => matters(k, hand, on))
  const def = STEPS.find(s => s.id === step)!, trouble = now.checks.filter(c => c.status !== 'stands').sort((a, b) => a.safety - b.safety), fine = now.checks.filter(c => c.status === 'stands')
  const cures = useMemo(() => { const w = weigh(later); return new Map(w.checks.filter(c => c.status !== 'stands').map(c => [c.part, c.part.startsWith('church ') ? steady(later, c.part.slice(7), judge) : mend(later, w.towers, c as BelfryCheck, w.a)])) }, [later, weigh, judge])
  const great = ring[0], suggested = !same(start, value)
  const guidance = (on: boolean) => { setGuided(on); try { localStorage.setItem('cathedral.belfry.guidance', on ? 'on' : 'off') } catch { /* A private window keeps nothing. */ } }
  const go = (s: StepId) => { drop(); setStep(s) }

  if (!towers.length) return <section className="belfry"><div className="lead"><h2>Belfry</h2><p>There is no tower to hang bells in. Raise a tower first.</p></div></section>
  return (
    <section className="belfry" data-guided={guided}>
      <div className="lead"><h2>Belfry</h2><label><Switch checked={guided} onCheckedChange={guidance} />Guidance</label></div>

      <button className="learn" onClick={() => { drop(); learn(true) }}><span><b>Make the bells carry</b><small>Heard to {km(now.carry.calls)} by day, {km(now.carry.reaches)} on a still evening</small></span><span aria-hidden>→</span></button>
      {learning && <Suspense><Guide value={value} know={know} hear={sounds ? (id, w, how, far) => hear(id, w, how, 0, far) : undefined} ringing={ringing} halt={() => stop.current?.()} onChange={choose} undo={past.length ? undo : undefined} onClose={() => { stop.current?.(); learn(false) }} onSee={onSee && (() => { learn(false); onSee('towers') })} /></Suspense>}

      <figure className="view" data-trying={!!tried} data-tall={stony}>
        {stony ? <Elevation design={shown} now={tried ? value : undefined} towers={then.towers} were={tried ? towers : undefined} label="Both towers from the west, the north one on the left" />
          : <Section design={shown} now={tried ? value : undefined} room={room} towers={then.towers} label={`The bell chambers cut down the middle, with ${shown.count === 1 ? 'one bell' : `${shown.count} bells`}`} />}
        <figcaption aria-live="polite">
          {tried ? <><b>{tried.name}</b>{change.length ? <ul>{change.slice(0, 3).map(c => <li key={c.text} data-good={c.good}>{c.text}</li>)}</ul> : <p>No change to weight or strength.</p>}</>
            : <><b><i data-status={now.status} />{now.status === 'stands' ? 'A sound belfry' : `${now.worst.label}: ${WORD[now.worst.status].toLowerCase()}`}</b><p>{stony ? `Towers ${value.height.toFixed(0)} m to the walk${towers.some(t => t.spire) ? `, ${Math.max(...towers.map(t => t.top + t.spire)).toFixed(0)} m to the top` : ''}.` : great && `Greatest bell ${great.note}, ${great.diameter.toFixed(2)} m, ${tonnes(great.mass)}. ${count === 1 ? '' : `${tonnes(now.bronze)} of bronze in all.`}`}</p></>}
        </figcaption>
      </figure>
      <div className="acts">
        {sounds && !stony && <><Listen id="one" d={value} how="one">Greatest bell</Listen>{value.count > 1 && <Listen id="each" d={value} how="each">Each in turn</Listen>}<Listen id="peal" d={value} how="peal">{value.count > 1 ? 'All together' : 'Swinging'}</Listen></>}
        {onSee && <button onClick={() => onSee(stony || step === 'louvres' ? 'towers' : 'bells')}>{stony || step === 'louvres' ? 'See the towers' : 'Go in to the bells'}</button>}
        <button className="undo" onClick={undo} disabled={!past.length}>Undo</button>
      </div>

      {trouble.map(c => <div className="check" key={c.part} data-status={c.status}>
        <b><i data-status={c.status} />{c.label}: {WORD[c.status].toLowerCase()}</b><p>{c.why}</p>
        {cures.get(c.part)?.length ? <div>{cures.get(c.part)!.map(r => <button key={r.say} {...trying(r.say, { ...value, ...r.patch })}>{r.say}</button>)}</div> : <p>{c.fix}</p>}
      </div>)}

      <SegmentedControl value={group.id} onValueChange={v => { const g = GROUPS.find(g => g.id === v); if (g && g !== group) go(g.steps[0]) }} aria-label="What to design"><SegmentedControlIndicator />{GROUPS.map(g => <SegmentedControlItem key={g.id} value={g.id}>{g.name}</SegmentedControlItem>)}</SegmentedControl>
      <div className="steps" role="group" aria-label={`Parts of the ${group.name.toLowerCase()}`}>{group.steps.map(s => <button key={s} aria-pressed={s === step} onClick={() => go(s)}>{STEPS.find(x => x.id === s)!.name}</button>)}</div>
      {guided && <p className="intro">{def.intro}</p>}

      {guided && !stony && suggested && <div className="start"><p><b>A good place to start.</b> {startText(start, towers)}</p><div><button className="primary" {...trying('The suggested bells and frame', start)}>Use this</button>{sounds && <Listen id="start" d={start} how="peal">Listen</Listen>}</div></div>}
      {stony && towers.length > 1 && <div className="hold" role="group" aria-label="Which towers to change"><span>Change</span>{([['both', 'Both towers'], ['north', 'North'], ['south', 'South']] as [Hold, string][]).map(([k, t]) => <button key={k} aria-pressed={on === k} onClick={() => { drop(); setOn(k); setTurn(t => t + 1) }}>{t}</button>)}
        {!alike(value) && <button {...trying('Both towers alike', { ...value, north: {} })}>Make them alike</button>}</div>}
      {stony && on !== 'both' && guided && <p>Height, walls and the number of openings belong to both towers. All else may differ.</p>}

      {step === 'tower' && <div className="choice" role="group" aria-label="Towers to start from"><h3>Start from a real one</h3>{guided && <p>Each sets the openings, corners and top at once. Everything can be changed after.</p>}
        {MODELS.map(m => <button key={m.name} className="option plain" {...trying(m.name, reshape(value, on === 'both' ? 'both' : on, on === 'both' ? modelPatch(m, wide) : oneOf(value, modelPatch(m, wide))))}><b>{m.name}</b>{guided && <small>{m.text}</small>}</button>)}</div>}
      {step === 'louvres' && <Louvres design={shown} tower={towers[0]} />}
      {step === 'bells' && <div className="roles" role="group" aria-label="How many bells">{ROLES.map(r => { const d = { ...value, count: r.count, ...(own ? { own: castRing({ ...value, count: r.count }).map(b => b.diameter) } : {}) }; return <button key={r.count} className="option" aria-pressed={value.count === r.count} {...trying(r.name, d)}><Count n={r.count} /><span><b>{r.name}</b>{guided && <small>{r.text}</small>}</span></button> })}</div>}
      {step === 'each' && <><BellByBell value={value} towers={towers} guided={guided} onChange={choose} onLook={look} /><h3 className="all">On every bell</h3></>}

      <Sliders key={`${step}-${turn}-${on}-${measures.join()}`} step={step} value={hand} measures={measures} onChange={slide} />
      <DialRoot mode="inline" theme="dark" productionEnabled />
      {guided && <dl className="about">{measures.filter(k => DIAL[k].about).map(k => <div key={k}><dt>{DIAL[k].label}{DIAL[k].unit === 'm' ? ', in metres' : DIAL[k].unit ? ', in degrees' : ''}</dt><dd>{DIAL[k].about}{k === 'largest' && best && Math.abs(best - value.largest) > 0.04 && <> As the rest now stands, these towers carry up to {best.toFixed(2)} m well. <button {...trying(`A greatest bell of ${best.toFixed(2)} m`, { ...value, largest: best })}>Try it</button></>}</dd></div>)}</dl>}

      {IN_STEP[step].choices.map(key => { const c = CHOICES[key], at = hand as unknown as Record<string, string>; if ((key === 'axis' && value.hanging === 'still') || (key === 'arris' && (hand.top === 'flat' || hand.top === 'pyramid')) || (key === 'edge' && value.gap < 0.02) || (key === 'covering' && value.gap < 0.02)) return null
        return <div className="choice" key={key} role="group" aria-label={c.label}>
          <h3>{c.label}</h3>{guided && <p>{c.why}</p>}
          {c.options.map(o => <Card key={o.value} of={key} option={o} on={at[key] === o.value} guided={guided} advised={guided && !stony && ['tuning', 'hanging', 'axis', 'frame', 'bracing'].includes(key) && (start as unknown as Record<string, string>)[key] === o.value} worse={worst(now, weigh(chosen(later, on, key, o.value, wide)))} steps={key === 'tuning' ? TUNINGS[o.value as keyof typeof TUNINGS] : undefined} act={trying(o.name, chosen(value, on, key, o.value, wide))}>
            {sounds && (key === 'tuning' || key === 'rib' || key === 'hanging') && o.value !== 'own' && <Listen id={key + o.value} d={chosen(value, on, key, o.value, wide)} how={key === 'hanging' ? 'peal' : 'each'}>Listen</Listen>}
          </Card>)}
        </div> })}

      {step === 'bells' && <table className="ring"><caption>The ring</caption><thead><tr><th>Note</th><th>Width, m</th><th>Weight</th><th>Tower</th>{sounds && <th />}</tr></thead><tbody>{cast.map((b, i) => { const hung = ring.findIndex(x => x.index === i); return <tr key={i}>
        <td>{b.name ? `${b.name}, ${b.note}` : b.note}</td>
        <td><Field><NumberInput value={Math.round(b.diameter * 100) / 100} step={0.01} onValueCommit={v => { if (v === null || Math.abs(v - b.diameter) < 0.006) return; const w = cast.map(x => Math.round(x.diameter * 100) / 100); w[i] = clampBelfry('largest', v); choose({ ...value, ...resize(value, w) }) }}><FieldLabel className="unseen">{`Width of bell ${i + 1}`}</FieldLabel><NumberInputGroup><NumberInputControl /></NumberInputGroup></NumberInput></Field></td>
        <td>{tonnes(b.mass)}</td><td>{ring[hung]?.tower === 'north' ? 'North' : 'South'}</td>{sounds && <td><Listen id={`bell${i}`} d={value} how="one" from={hung}>Hear</Listen></td>}
      </tr> })}</tbody></table>}

      {measures.some(k => rangeOf(k)[2] !== 1) && <details className="exact"><summary>Exact values, past the usual range if you like</summary>{measures.filter(k => rangeOf(k)[2] !== 1 || k === 'swing' || k === 'slope').map(k => { const v = hand[k], [a, b, s] = rangeOf(k), beyond = v < a - 1e-6 || v > b + 1e-6
        return <Field key={k}><NumberInput value={Math.round(v * 1000) / 1000} step={s} onValueCommit={x => { if (x !== null && Math.abs(x - v) > 6e-4) choose(reshape(value, on, { [k]: clampWhole(k, x) })) }}><FieldLabel>{DIAL[k].label}</FieldLabel><NumberInputGroup><NumberInputControl /></NumberInputGroup><span className="unit">{DIAL[k].unit === 'm' ? `m, ${(v / PIED).toFixed(1)} pieds` : DIAL[k].unit}{beyond && <em>beyond the usual</em>}</span></NumberInput></Field> })}</details>}

      {fine.length > 0 && <details className="sound"><summary>{trouble.length ? `${fine.length} other checks are sound` : `All ${fine.length} checks are sound`}</summary>{fine.map(c => <p key={c.part}><b><i data-status="stands" />{c.label}</b> {c.why}</p>)}</details>}

      <details className="meanings"><summary>{stony ? 'What the towers mean' : 'When the bells ring, and what they mean'}</summary>
        {!stony && USES.map(u => <blockquote key={u.title}><b>{u.title}</b><span>{u.text}</span><q>{u.quote}</q><cite>{u.source}{u.bells > value.count ? `. This asks for ${u.bells === 2 ? 'two bells' : 'several bells'}.` : ''}</cite></blockquote>)}
        {SYMBOLS.filter(s => (stony ? ['towers', 'spire', 'pinnacle', 'cock'] : ['bells', 'bronze']).includes(s.part)).map(s => <blockquote key={s.title}><b>{s.title}</b><span>{s.text}</span>{s.quote && <q>{s.quote}</q>}<cite>{s.source}</cite></blockquote>)}
      </details>
      <p className="limits">A guide for design, worked out from published bell and tower rules. A real tower needs an engineer.</p>
    </section>
  )
}

/** A model for one tower alone takes its height as a share of what both have. */
function oneOf(w: Whole, p: Partial<Whole>): Partial<Whole> { const { spire = 0, openings: _, ...rest } = p; return { ...rest, ...(w.spire >= 2 && spire ? { spireShare: Math.round((spire / w.spire) * 100) / 100 } : w.spire < 2 && spire ? { spire, spireShare: 1 } : {}) } }

/** The worst that a choice would do to the belfry, if it would make matters worse than they are. */
function worst(now: Weighed, then: Weighed) {
  const c = then.checks.filter(c => RANK[c.status] < RANK[now.checks.find(o => o.part === c.part)?.status ?? 'stands']).sort((x, y) => RANK[x.status] - RANK[y.status])[0]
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
      <b>{o.name}{advised && !on && <mark>Suggested</mark>}</b>{guided && o.text && <small>{o.text}</small>}{o.apart && <small className="apart">{o.apart}</small>}
      {!on && worse && <small className="warn"><i data-status={worse.status} />{worse.text}</small>}
    </span></button>{children}
  </div>
}
