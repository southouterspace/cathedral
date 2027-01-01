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
import { Button, Chips, Dials, DialSheet, Disclosure, Facts, Heading, IconButton, Notice, NumberField, OptionCard, Panel, quiet, Quote, Row, Segmented, Status, SwitchRow, type Dial } from '../ui/kit'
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
const DIAL: Record<WholeMeasure, { label: string; unit: string; about: string }> = {
  height: { label: 'Height of the towers', unit: 'm', about: 'From the ground to the walk. Higher carries the sound farther and catches more wind.' },
  wall: { label: 'Wall thickness', unit: 'm', about: 'Thicker walls hold the swing and the storm, and leave the bells less room.' },
  buttress: { label: 'Buttresses', unit: '', about: 'How far they stand out at the corners. 1 is usual and 0 leaves them off. Stout ones narrow the openings.' },
  cornerTall: { label: 'Height of the corners', unit: '', about: '' },
  parapetHigh: { label: 'Height of the parapet', unit: 'm', about: '' },
  openings: { label: 'Openings side by side', unit: '', about: '' },
  rows: { label: 'Rows of openings', unit: '', about: '' },
  openWide: { label: 'Width they take', unit: '', about: 'Share of the face. Wider lets out more sound and leaves less stone.' },
  openTall: { label: 'Height they take', unit: '', about: 'Share of each storey.' },
  sharp: { label: 'Point of the arch', unit: '', about: '1 is a round arch. 1.7 is drawn from the far side of the opening, and more than that is a lancet.' },
  lights: { label: 'Lights in each', unit: '', about: 'Stone bars divide the opening. 1 leaves it whole.' },
  foils: { label: 'Lobes in the circle', unit: '', about: '' },
  bars: { label: 'Thickness of the bars', unit: 'm', about: 'Slim bars let out more sound.' },
  rolls: { label: 'Rolls of moulding', unit: '', about: 'Each catches a line of light round the arch.' },
  hoodTall: { label: 'Height over the arch', unit: '', about: '' },
  spire: { label: 'Height above the walk', unit: 'm', about: 'Of whatever stands on top. A taller spire is heavier and catches more of the storm.' },
  spireShare: { label: 'Share of that height', unit: '', about: 'For this tower alone. At Chartres the two spires are of different heights.' },
  spireWide: { label: 'Width of the foot', unit: '', about: 'Against the most the tower has room for. A wide foot stands firmest.' },
  lantern: { label: 'Storey with eight sides', unit: '', about: 'Share of the height given to a storey under the spire. At Freiburg it is open and about as tall as it is fine.' },
  lucarnes: { label: 'Rows of gabled windows', unit: '', about: '' },
  tall: { label: 'Height of the bells', unit: '', about: 'Against the usual for their shape. Taller weighs more and needs more room to swing.' },
  rules: { label: 'Raised rings', unit: '', about: '' },
  brace: { label: 'Thickness of the braces', unit: '', about: 'Against the main timbers. They take the swing, so this tells on the joints first.' },
  post: { label: 'Thickness of the posts', unit: '', about: '' },
  headroom: { label: 'Room over the bells', unit: 'm', about: 'Left in every storey of the frame, for ropes and for the hands that grease the axles.' },
  board: { label: 'Depth of the boards', unit: 'm', about: 'Deeper boards overlap more, and stop more rain.' },
  boardThick: { label: 'Thickness of the boards', unit: 'm', about: '' },
  recess: { label: 'Set back', unit: 'm', about: 'Behind the stone bars, or behind the face of the wall where there are none.' },
  count: { label: 'Number of bells', unit: '', about: '' },
  largest: { label: 'Greatest bell', unit: 'm', about: 'Across the mouth. Twice as wide sounds an octave lower and weighs about eight times as much.' },
  swing: { label: 'Swing to each side', unit: '°', about: 'Wider is louder and livelier, and pulls harder. A great bell usually swings less than a small one.' },
  timber: { label: 'Timber thickness', unit: 'm', about: 'Thicker oak bows less and keeps its joints longer.' },
  clearance: { label: 'Room to the walls', unit: 'm', about: 'The frame must be free to give. If it touches, it knocks.' },
  seat: { label: 'Height in the tower', unit: '', about: 'From 0 at the floor of the bell chamber. Higher carries farther, and rocks the tower more.' },
  slope: { label: 'Slope of the boards', unit: '°', about: 'Steeper keeps out more rain, and more of the sound in.' },
  gap: { label: 'Space between boards', unit: 'm', about: 'Wider lets out more sound, and at last the rain in. 0 leaves the openings bare.' },
}
const WORD = { stands: 'Sound', risk: 'At risk', fails: 'Fails' } as const, RANK = { stands: 2, risk: 1, fails: 0 }
const tonnes = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`)
const Guide = lazy(() => import('./BellGuide').then(m => ({ default: m.BellGuide })))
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

/** An explanation with a line for each choice, for the (i) of the quiet look. In the other look the lines stand on the choices themselves. */
const told = (why: string, list: readonly (readonly [string, string | undefined])[]) => (quiet ? <><p>{why}</p><dl>{list.map(([n, t]) => t && <div key={n}><dt>{n}</dt><dd>{t}</dd></div>)}</dl></> : why)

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
  const [step, setStep] = useState<StepId>('tower'), [on, setOn] = useState<Hold>('both'), [asked, setGuided] = useState(asGiven), guided = quiet || asked, [learning, learn] = useState(false), [turn, setTurn] = useState(0)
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
  /** Called as a function and not mounted, or each render would take the button away from under the pointer. */
  const heard = (id: string, d: Whole, how: How, label: string, from?: number) => <Button key={id} icon={ringing === id ? 'stop' : 'play'} aria-pressed={ringing === id} onClick={() => hear(id, d, how, from)}>{label}</Button>
  const play = (id: string, d: Whole, how: How, label: string, from?: number) => <IconButton icon={ringing === id ? 'stop' : 'play'} label={label} aria-pressed={ringing === id} onClick={() => hear(id, d, how, from)} />

  const measures = IN_STEP[step].measures.filter(k => matters(k, hand, on))
  const def = STEPS.find(s => s.id === step)!, trouble = now.checks.filter(c => c.status !== 'stands').sort((a, b) => a.safety - b.safety), fine = now.checks.filter(c => c.status === 'stands')
  const cures = useMemo(() => { const w = weigh(later); return new Map(w.checks.filter(c => c.status !== 'stands').map(c => [c.part, c.part.startsWith('church ') ? steady(later, c.part.slice(7), judge) : mend(later, w.towers, c as BelfryCheck, w.a)])) }, [later, weigh, judge])
  const great = ring[0], suggested = !same(start, value)
  const guidance = (on: boolean) => { setGuided(on); try { localStorage.setItem('cathedral.belfry.guidance', on ? 'on' : 'off') } catch { /* A private window keeps nothing. */ } }
  const go = (s: StepId) => { drop(); setStep(s) }

  const said = (text?: string) => (!quiet && guided ? text : undefined)
  if (!towers.length) return <Panel name="belfry" title="Belfry"><p>There is no tower to hang bells in. Raise a tower first.</p></Panel>
  const unit = (k: WholeMeasure) => (DIAL[k].unit === 'm' ? ', in metres' : DIAL[k].unit ? ', in degrees' : ''), sizes = measures.filter(k => DIAL[k].about)
  const dials: Dial[] = measures.map(k => { const range = rangeOf(k); return { key: k, label: DIAL[k].label, range, kind: range[2] === 1 && range[1] <= 12 ? 'count' : 'number' } }), exact = measures.filter(k => rangeOf(k)[2] !== 1 || k === 'swing' || k === 'slope')
  const spires = towers.filter(t => t.spire).map(t => t.top + t.spire), symbols = SYMBOLS.filter(s => (stony ? ['towers', 'spire', 'pinnacle', 'cock'] : ['bells', 'bronze']).includes(s.part))
  const quotes = <>{!stony && USES.map(u => <Quote key={u.title} title={u.title} text={u.text} quote={u.quote} source={<>{u.source}{u.bells > value.count ? `. This asks for ${u.bells === 2 ? 'two bells' : 'several bells'}.` : ''}</>} />)}{symbols.map(s => <Quote key={s.title} title={s.title} text={s.text} quote={s.quote} source={s.source} />)}</>
  const LIMITS = 'A guide for design, worked out from published bell and tower rules. A real tower needs an engineer.'
  return (
    <Panel name="belfry" title="Belfry" about={quiet ? <><p>{def.intro}</p><p>{LIMITS}</p></> : undefined} meaning={quiet ? quotes : <Disclosure label={stony ? 'What the towers mean' : 'When the bells ring, and what they mean'}>{quotes}</Disclosure>}
      tools={<>{!quiet && <SwitchRow label="Guidance" checked={asked} onChange={guidance} />}<IconButton icon="undo" label="Undo" onClick={undo} disabled={!past.length} /></>}>
      <Button className="learn" onClick={() => { drop(); learn(true) }}>Make the bells carry</Button>
      {learning && <Suspense><Guide value={value} know={know} hear={sounds ? (id, w, how, far) => hear(id, w, how, 0, far) : undefined} ringing={ringing} halt={() => stop.current?.()} onChange={choose} undo={past.length ? undo : undefined} onClose={() => { stop.current?.(); learn(false) }} onSee={onSee && (() => { learn(false); onSee('towers') })} /></Suspense>}

      <figure className="view" data-trying={!!tried} data-tall={stony}>
        {stony ? <Elevation design={shown} now={tried ? value : undefined} towers={then.towers} were={tried ? towers : undefined} label="Both towers from the west, the north one on the left" />
          : <Section design={shown} now={tried ? value : undefined} room={room} towers={then.towers} label={`The bell chambers cut down the middle, with ${shown.count === 1 ? 'one bell' : `${shown.count} bells`}`} />}
        <figcaption aria-live="polite">
          {tried ? <><b>{tried.name}</b>{change.length ? <ul>{change.slice(0, 3).map(c => <li key={c.text} data-good={c.good}>{c.text}</li>)}</ul> : <p>No change to weight or strength.</p>}</>
            : <Facts items={[stony ? ['To the walk', `${value.height.toFixed(0)} m`] : great && ['Greatest bell', `${great.note}, ${great.diameter.toFixed(2)} m`], stony ? spires.length > 0 && ['To the top', `${Math.max(...spires).toFixed(0)} m`] : ['Bronze', tonnes(now.bronze)], ['Heard by day', km(now.carry.calls)], ['On a still evening', km(now.carry.reaches)]]} />}
        </figcaption>
      </figure>
      <div className="acts">
        {sounds && !stony && <>{heard('one', value, 'one', 'Greatest')}{value.count > 1 && heard('each', value, 'each', 'In turn')}{heard('peal', value, 'peal', value.count > 1 ? 'Together' : 'Swinging')}</>}
        {onSee && <Button icon="eye" onClick={() => onSee(stony || step === 'louvres' ? 'towers' : 'bells')}>{stony || step === 'louvres' ? 'See the towers' : 'Go in'}</Button>}
      </div>

      {trouble.map(c => <Notice key={c.part} state={c.status} title={`${c.label}: ${WORD[c.status].toLowerCase()}`} actions={cures.get(c.part)?.length ? cures.get(c.part)!.map(r => <Button key={r.say} {...trying(r.say, { ...value, ...r.patch })}>{r.say}</Button>) : undefined}>{c.why}{cures.get(c.part)?.length ? '' : ` ${c.fix}`}</Notice>)}

      <Segmented label="What to design" value={group.id} options={GROUPS.map(g => ({ value: g.id, label: g.name }))} onChange={v => { const g = GROUPS.find(g => g.id === v); if (g && g !== group) go(g.steps[0]) }} />
      <Chips label={`Parts of the ${group.name.toLowerCase()}`} value={step} options={group.steps.map(s => ({ value: s, label: STEPS.find(x => x.id === s)!.name }))} onChange={go} />
      {!quiet && guided && <p className="intro">{def.intro}</p>}

      {guided && !stony && suggested && <Row label="A good place to start" hint={startText(start, towers)}><div className="acts"><Button {...trying('The suggested bells and frame', start)}>Use the suggested bells</Button>{sounds && heard('start', start, 'peal', 'Listen')}</div></Row>}
      {stony && towers.length > 1 && <Row label="Towers to change" hint={guided ? 'Height, walls and the number of openings belong to both towers. All else may differ.' : undefined}><Segmented<Hold> label="Towers to change" value={on} options={[{ value: 'both', label: 'Both' }, { value: 'north', label: 'North' }, { value: 'south', label: 'South' }]} onChange={k => { drop(); setOn(k); setTurn(t => t + 1) }} />
        {!alike(value) && <div className="acts"><Button {...trying('Both towers alike', { ...value, north: {} })}>Make them alike</Button></div>}</Row>}

      {step === 'tower' && <div className="choice" role="group" aria-label="Towers to start from"><Heading hint={guided ? told('Each sets the openings, corners and top at once. Everything can be changed after.', MODELS.map(m => [m.name, m.text])) : undefined}>Start from a real one</Heading>
        {MODELS.map(m => <OptionCard key={m.name} title={m.name} note={said(m.text)} {...trying(m.name, reshape(value, on === 'both' ? 'both' : on, on === 'both' ? modelPatch(m, wide) : oneOf(value, modelPatch(m, wide))))} />)}</div>}
      {step === 'louvres' && <Louvres design={shown} tower={towers[0]} />}
      {step === 'bells' && <div className="choice" role="group" aria-label="How many bells"><Heading hint={quiet ? told('What the church needs to say sets the number of bells.', ROLES.map(r => [r.name, r.text])) : undefined}>How many bells</Heading>{ROLES.map(r => { const d = { ...value, count: r.count, ...(own ? { own: castRing({ ...value, count: r.count }).map(b => b.diameter) } : {}) }; return <OptionCard key={r.count} picture={<Count n={r.count} />} title={r.name} note={said(r.text)} aria-pressed={value.count === r.count} {...trying(r.name, d)} /> })}</div>}
      {step === 'each' && <><BellByBell value={value} towers={towers} guided={guided} onChange={choose} onLook={look} /><Heading>On every bell</Heading></>}

      {quiet && sizes.length > 0 && <Heading hint={<dl>{sizes.map(k => <div key={k}><dt>{DIAL[k].label}{unit(k)}</dt><dd>{DIAL[k].about}</dd></div>)}</dl>}>Sizes</Heading>}
      <Dials key={`${step}-${turn}-${on}-${measures.join()}`} section={{ id: `belfry-${step}`, name: 'Belfry', controls: dials }} design={hand} onChange={(p: Partial<Whole>) => { const q = Object.fromEntries(Object.entries(p).filter(([k, v]) => Math.abs((v as number) - (hand[k as WholeMeasure])) > 1e-9)); if (Object.keys(q).length) slide(q) }} />
      <DialSheet />
      {step === 'bells' && best && Math.abs(best - value.largest) > 0.04 && <Button {...trying(`A greatest bell of ${best.toFixed(2)} m`, { ...value, largest: best })}>Largest these towers carry well: {best.toFixed(2)} m</Button>}
      {!quiet && guided && <dl className="about">{sizes.map(k => <div key={k}><dt>{DIAL[k].label}{unit(k)}</dt><dd>{DIAL[k].about}</dd></div>)}</dl>}

      {IN_STEP[step].choices.map(key => { const c = CHOICES[key], at = hand as unknown as Record<string, string>; if ((key === 'axis' && value.hanging === 'still') || (key === 'arris' && (hand.top === 'flat' || hand.top === 'pyramid')) || (key === 'edge' && value.gap < 0.02) || (key === 'covering' && value.gap < 0.02)) return null
        return <div className="choice" key={key} role="group" aria-label={c.label}>
          <Heading hint={guided ? told(c.why, c.options.map(o => [o.name, [o.text, o.apart].filter(Boolean).join(' ')])) : undefined}>{c.label}</Heading>
          {c.options.map(o => { const chosenNow = at[key] === o.value, d = chosen(value, on, key, o.value, wide), worse = worst(now, weigh(chosen(later, on, key, o.value, wide))), advised = guided && !stony && ['tuning', 'hanging', 'axis', 'frame', 'bracing'].includes(key) && (start as unknown as Record<string, string>)[key] === o.value
            return <OptionCard key={o.value} picture={<Glyph of={key} value={o.value} steps={key === 'tuning' ? TUNINGS[o.value as keyof typeof TUNINGS] : undefined} />} title={o.name} note={quiet ? undefined : <>{guided && o.text} {o.apart && <em>{o.apart}</em>}</>} badge={advised && !chosenNow ? 'Suggested' : undefined} warn={!chosenNow && worse ? { state: worse.status, text: worse.text } : null} aria-pressed={chosenNow} {...trying(o.name, d)}
              tool={sounds && (key === 'tuning' || key === 'rib' || key === 'hanging') && o.value !== 'own' ? play(key + o.value, d, key === 'hanging' ? 'peal' : 'each', `Hear ${o.name.toLowerCase()}`) : undefined} /> })}
        </div> })}

      {step === 'bells' && <table className="ring"><caption>The ring</caption><thead><tr><th>Note</th><th>Width, m</th><th>Weight</th><th>Tower</th>{sounds && <th />}</tr></thead><tbody>{cast.map((b, i) => { const hung = ring.findIndex(x => x.index === i); return <tr key={i}>
        <td>{b.name ? `${b.name}, ${b.note}` : b.note}</td>
        <td><NumberField bare label={`Width of bell ${i + 1}`} value={Math.round(b.diameter * 100) / 100} onCommit={v => { const w = cast.map(x => Math.round(x.diameter * 100) / 100); w[i] = clampBelfry('largest', v); choose({ ...value, ...resize(value, w) }) }} /></td>
        <td>{tonnes(b.mass)}</td><td>{ring[hung]?.tower === 'north' ? 'North' : 'South'}</td>{sounds && <td>{play(`bell${i}`, value, 'one', `Hear bell ${i + 1}`, hung)}</td>}
      </tr> })}</tbody></table>}

      {measures.some(k => rangeOf(k)[2] !== 1) && <Disclosure className="exact" label="Exact values" hint={quiet ? 'Values may go past the usual range.' : undefined}>{exact.map(k => { const v = hand[k], [a, b, s] = rangeOf(k)
        return <NumberField key={k} label={DIAL[k].label} value={Math.round(v * 1000) / 1000} step={s} unit={DIAL[k].unit === 'm' ? `m, ${(v / PIED).toFixed(1)} pieds` : DIAL[k].unit} beyond={v < a - 1e-6 || v > b + 1e-6 ? `Usually ${a} to ${b}` : undefined} onCommit={x => choose(reshape(value, on, { [k]: clampWhole(k, x) }))} /> })}</Disclosure>}
      {fine.length > 0 && <Disclosure className="sound" label="Checks that are sound" count={fine.length}>{fine.map(c => <p key={c.part}><b><Status state="stands" />{c.label}</b> {c.why}</p>)}</Disclosure>}
      {!quiet && <p className="limits">{LIMITS}</p>}
    </Panel>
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
