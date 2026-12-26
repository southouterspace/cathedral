import { Field, FieldLabel } from '@ui-sdk/react/field'
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { Switch } from '@ui-sdk/react/switch'
import { DialRoot } from 'dialkit'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Part } from '../build/pieces'
import { MODERN, MODERN_DEFAULT, MODERN_PRESETS, MODERN_SECTIONS, type Marvel, type ModernAnalysis, type ModernDesign, type ModernPart, type ModernSection, type Wish, type Works } from '../modern'
import { boundModern } from '../modern/read'
import type { PartId } from '../structure/analyse'
import type { Viewer } from '../view/viewer'
import { Hand, latest } from '../work/client'
import { Dials, SunDials } from './Dials'
import type { SkyTime } from '../view/sun'

const LIGHT = { id: 'light' as const, name: 'Light', note: 'Where the church stands, and the hour.', controls: [] }
const SECTIONS = [...MODERN_SECTIONS, LIGHT]
export type ModernPlace = ModernSection | 'light'
const PART: Partial<Record<ModernPlace, Part>> = { column: 'pier', vault: 'vault', arch: 'arcade', tower: 'tower', glass: 'window', ground: 'floor' }
const OF: Partial<Record<Part, ModernPlace>> = { pier: 'column', crossing: 'tower', vault: 'vault', arcade: 'arch', tower: 'tower', spire: 'tower', window: 'glass', flyer: 'church', wall: 'church', floor: 'ground' }
const WHERE: Record<ModernPart, ModernPlace> = { column: 'column', branch: 'column', vault: 'vault', arch: 'arch', glass: 'glass', tower: 'tower', crossing: 'tower', sway: 'forces', motion: 'tower', ground: 'ground', ornament: 'church' }
/** What brings a church down. Swaying too far, a broken pane or a fallen pinnacle does not. */
const BEARS: Partial<Record<ModernPart, PartId>> = { column: 'pier', branch: 'pier', vault: 'vault', arch: 'vault', tower: 'tower', crossing: 'crossing', ground: 'ground' }
const WORD = { stands: 'Stands', risk: 'At risk', fails: 'Fails' } as const
const margin = (s: number) => (s > 9.9 ? 'over 10' : s.toFixed(1))
const shown = (v: unknown) => (typeof v === 'string' ? MODERN[v as keyof typeof MODERN]?.name ?? v : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v))

export type Modern = ReturnType<typeof useModern>
/** The modern church: its design, what the engineers say of it, and what is being asked of them. */
export function useModern(on: boolean, start: ModernDesign | undefined, viewer: { current: Viewer | null }, ready: boolean, say: (s: string) => void, model: () => void) {
  const [design, set] = useState(start ?? MODERN_DEFAULT), [touched, setTouched] = useState(!!start), [section, setSection] = useState<ModernPlace>('church'), [revision, setRevision] = useState(0)
  const [strain, setStrain] = useState<{ analysis: ModernAnalysis; works: Works; of: ModernDesign } | null>(null), [busy, setBusy] = useState<'fix' | 'dream' | null>(null)
  const [mended, setMended] = useState<{ before: ModernDesign; made: Marvel } | null>(null), [tested, setTested] = useState<{ fell: boolean } | null>(null)
  const hand = useRef<Hand | null>(null), ask = useRef<((d: ModernDesign) => void) | null>(null), now = useRef(design)
  useEffect(() => { now.current = design }, [design])
  useEffect(() => {
    if (!on) return
    const h = new Hand(); hand.current = h
    ask.current = latest((d: ModernDesign) => h.run('strain', d), (r, of) => setStrain({ ...r, of }))
    return () => { h.end(); hand.current = null; ask.current = null }
  }, [on])
  useEffect(() => { if (on) ask.current?.(design) }, [on, design])
  const analysis = strain?.analysis
  useEffect(() => { if (on && ready && analysis) viewer.current?.setAnalysis(analysis) }, [on, ready, analysis, viewer])
  useEffect(() => { if (on && ready) viewer.current?.select(PART[section] ?? null) }, [on, ready, section, viewer])
  const change = useCallback((p: Partial<ModernDesign>) => { set(d => ({ ...d, ...p })); setTouched(true); setTested(null) }, [])
  const replace = useCallback((p: Partial<ModernDesign>) => { change(p); setRevision(r => r + 1) }, [change])
  /** Work for the engineers can take some seconds, and is dropped if the design has moved on. */
  const engineers = async (what: 'fix' | 'dream', job: (h: Hand) => Promise<Marvel>) => {
    if (!hand.current || busy) return
    // A separate hand, so that the figures of the present design are never kept waiting.
    const before = design, h = new Hand(); setBusy(what)
    try { const made = await job(h); if (now.current !== before) return say('The design changed meanwhile, so the answer was put aside.'); viewer.current?.reset(); replace(made.design); setMended({ before, made }) } catch (e) { console.error(e); say('The engineers found no answer.') } finally { h.end(); setBusy(null) }
  }
  const fix = () => engineers('fix', h => h.run('marvel', design))
  const steel = design.structure === 'hall' ? design.archMaterial === 'steelS460' : design.columnMaterial === 'steelS460'
  const wish = () => { const w: Wish = { structure: design.structure, span: design.naveSpan, height: design.height, tower: design.structure === 'forest' ? design.towerHeight : 0, steel }; return engineers('dream', h => h.run('dream', w, { ornament: design.ornament, soil: design.soil, wind: design.wind, quake: design.quake, isolated: design.isolated })) }
  const cause = analysis?.checks.filter(c => c.status === 'fails' && BEARS[c.part]).sort((a, b) => a.safety - b.safety)[0]
  const test = () => { if (!analysis || strain?.of !== design) return say('Still working out the forces.'); setTested({ fell: !!cause }); if (cause) { model(); void viewer.current?.collapse(BEARS[cause.part]!) } }
  const rebuild = () => { viewer.current?.reset(); setTested(null) }
  return { design, saved: touched ? design : undefined, change, replace, section, setSection, revision, strain, analysis, busy, fix, wish, steel, mended: mended && mended.made.design && JSON.stringify(mended.made.design) === JSON.stringify(design) ? mended : null, forget: () => setMended(null), test, tested, rebuild, cause, pick: (p: Part) => { const s = OF[p]; if (s) setSection(s) } }
}

export function ModernParts({ m, onHome }: { m: Modern; onHome: () => void }) {
  const at = MODERN_PRESETS.find(p => JSON.stringify(p.design) === JSON.stringify(m.design))
  const fits = (s: (typeof SECTIONS)[number]) => !s.controls.length || s.controls.some(c => !c.only || c.only === m.design.structure)
  return <>
    <Field>
      <FieldLabel>Start from</FieldLabel>
      <Select items={MODERN_PRESETS.map(p => ({ value: p.id, label: p.name }))} value={at?.id ?? null} onValueChange={id => { const p = MODERN_PRESETS.find(x => x.id === id); if (p) { m.replace(p.design); onHome() } }}>
        <SelectTrigger><SelectValue placeholder="Your own design" /><span aria-hidden>▾</span></SelectTrigger>
        <SelectContent className="churches">{MODERN_PRESETS.map(p => <SelectItem key={p.id} value={p.id}><img src={`/churches/modern-${p.id}.jpg`} alt="" width={86} height={70} loading="lazy" /><b>{p.name}</b><small>{p.note}</small></SelectItem>)}</SelectContent>
      </Select>
    </Field>
    <nav aria-label="Parts">{SECTIONS.filter(fits).map(s => {
      const worst = m.analysis?.checks.filter(c => WHERE[c.part] === s.id).reduce<ModernAnalysis['worst'] | undefined>((a, c) => (!a || c.safety < a.safety ? c : a), undefined)
      return <button key={s.id} aria-current={s.id === m.section} onClick={() => m.setSection(s.id)}><span>{s.name}</span>{worst && <i data-status={worst.status}>{margin(worst.safety)}</i>}</button>
    })}</nav>
  </>
}

export function ModernSide({ m, time, onTime }: { m: Modern; time: SkyTime; onTime: (t: SkyTime) => void }) {
  const whole = SECTIONS.find(s => s.id === m.section)!, d = m.design, controls = whole.controls.filter(c => !c.only || c.only === d.structure), def = { ...whole, controls }
  const typed = controls.filter(c => c.kind === 'length' || c.kind === 'number' || c.kind === 'count')
  const checks = m.analysis?.checks.filter(c => WHERE[c.part] === m.section) ?? []
  return <>
    <div className="lead"><h2>{def.name}</h2><p>{def.note}</p></div>
    {m.section === 'light' ? <SunDials key="light" time={time} onTime={onTime} /> : <Dials key={`${m.section}-${d.structure}-${m.revision}`} section={def} design={d} onChange={m.change} />}
    <DialRoot mode="inline" theme="dark" productionEnabled />
    {controls.map(c => c.kind === 'switch' && <label className="onoff" key={c.key}><Switch checked={d[c.key] as boolean} onCheckedChange={v => m.replace({ [c.key]: v })} />{c.label}</label>)}
    {m.section === 'church' && <div className="wish"><button className="primary" disabled={!!m.busy} onClick={m.wish}>{m.busy === 'dream' ? 'Working it out' : 'Engineer it from this span and height'}</button>
      <p className="fact">Every column, branch, shell and pile is sized anew, in {m.steel ? 'steel' : 'concrete and stone'}, until the whole church stands. It can take a quarter of a minute.</p></div>}
    {checks.length > 0 && <ul className="checks">{checks.map(c => <li key={c.label}><b>{c.label}<i data-status={c.status}>{margin(c.safety)}</i></b><p>{c.why}{c.status !== 'stands' && ` ${c.fix}`}</p></li>)}</ul>}
    {typed.length > 0 && <details className="exact"><summary>Exact values, past the sliders if you like</summary>{typed.map(c => {
      const v = d[c.key] as number
      return <Field key={c.key}><NumberInput value={v} step={c.kind === 'count' ? 1 : 0.01} onValueCommit={n => { if (n !== null && n !== v) m.replace({ [c.key]: boundModern(c.key, n) }) }}>
        <FieldLabel>{c.label}</FieldLabel><NumberInputGroup><NumberInputControl /></NumberInputGroup>
        <span className="unit">{c.kind === 'length' ? 'm' : 'unit' in c ? c.unit ?? '' : ''}</span>
      </NumberInput></Field>
    })}</details>}
    {m.section === 'church' && m.strain && <Making w={m.strain.works} />}
  </>
}

/** How it is made and raised. This is where modern means pay: many pieces from few moulds, lifted in place. */
function Making({ w }: { w: Works }) {
  const n = (v: number) => Math.round(v).toLocaleString('en'), years = (weeks: number) => (weeks < 1.5 ? 'one week' : weeks < 90 ? `${Math.round(weeks)} weeks` : `${(weeks / 52).toFixed(1)} years`)
  return <section className="making">
    <h3>How it is made</h3>
    <p>{n(w.pieces)} finished pieces come by lorry and are lifted into place by {w.cranes} cranes: {years(w.weeks)} for the church{w.towerWeeks >= 1 && `, ${years(w.towerWeeks)} for the tower`}. {w.ornamentWeeks >= 1 && `Ornament takes ${years(w.ornamentWeeks)} of that. `}{w.moulds > 0 && `The precast yard needs ${n(w.moulds)} moulds and uses each about ${n(w.reuse)} times.`}</p>
    <table><tbody>{w.batches.map(b => <tr key={b.name}><th>{b.name}<small>{b.made}</small></th><td>{n(b.count)}<small>{n(b.shapes)} {b.shapes === 1 ? 'shape' : 'shapes'}</small></td><td>{n(b.tonnes)} t</td></tr>)}</tbody></table>
    <p className="fact">This counts the lifting alone. Design, foundations, fitting out and the work of artists come on top.</p>
  </section>
}

export function ModernFoot({ m }: { m: Modern }) {
  const a = m.analysis
  if (!a) return <footer className="verdict"><div><b>Working out the forces</b></div></footer>
  const w = a.worst, fixer = a.status !== 'stands' && <button className="primary" onClick={m.fix} disabled={!!m.busy}>{m.busy === 'fix' ? 'Working' : 'Fix it'}</button>
  const names = (k: keyof ModernDesign) => MODERN_SECTIONS.flatMap(s => s.controls).find(c => c.key === k)?.label.toLowerCase() ?? k
  return <footer className="verdict" data-status={m.tested?.fell ? 'fails' : a.status}>
    {m.tested ? <>
      <div><b>{m.tested.fell ? `It fell. ${m.cause?.label ?? w.label} gave way first.` : a.status === 'stands' ? 'It stands.' : a.status === 'risk' ? 'It stands, but only just.' : `It stands, but not well. ${w.label}: margin ${margin(w.safety)}`}</b><p>{m.tested.fell ? `${m.cause?.why ?? w.why} ${m.cause?.fix ?? w.fix}` : a.status === 'stands' ? `Its own weight, the storm of fifty years and the ground’s worst shaking leave every part a margin of at least ${margin(a.safety)}.` : `${w.why} ${w.fix}`}</p></div>
      <div className="row">{fixer}<button onClick={m.rebuild}>{m.tested.fell ? 'Rebuild' : 'Close'}</button></div>
    </> : m.mended ? <>
      <div><b><i data-status={a.status} />{m.mended.made.sound ? `Engineered. Every part stands, with a margin of ${margin(a.safety)}` : `As near as it goes. ${w.label}: margin ${margin(a.safety)}`}</b><p>{m.mended.made.changed.length ? `${m.mended.made.changed.slice(0, 5).map(k => `${names(k)} ${shown(m.mended!.before[k])} to ${shown(m.mended!.made.design[k])}`).join(', ')}${m.mended.made.changed.length > 5 ? `, and ${m.mended.made.changed.length - 5} more` : ''}.` : 'Nothing had to change.'}</p></div>
      <div className="row"><button onClick={() => m.replace(m.mended!.before)}>Undo</button><button onClick={m.forget}>Keep</button></div>
    </> : <>
      <div><b><i data-status={a.status} />{WORD[a.status]}. {w.label}: margin {margin(a.safety)}</b><p>{a.status === 'stands' ? 'A margin of 1 is the edge of what it can bear. Above 1.5 counts as safe here.' : `${w.why} ${w.fix}`}</p></div>
      <div className="row">{fixer}<button onClick={() => m.setSection(WHERE[w.part])}>Show part</button></div>
    </>}
  </footer>
}
