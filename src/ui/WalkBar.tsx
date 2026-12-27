import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/react/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { useEffect, useRef, useState } from 'react'
import type { OrganDesign } from '../organ/design'
import type { OrganPlayer } from '../organ/player'
import type { Music, Playing, Ring, Sound } from '../sound'
import { OCCASIONS, type Occasion } from '../sound/bells'
import { CREDITS } from '../sound/credits'
import { iconById } from '../view/icons'
import type { Reading } from '../view/procession'
import type { Led, Viewer } from '../view/viewer'
import { STOP_NAMES } from '../heights/ascent'
import { sunDirection, type SkyTime } from '../view/sun'

const MUSIC: { id: Music; name: string }[] = [{ id: 'bells', name: 'Bells' }, { id: 'organ', name: 'Organ' }, { id: 'chant', name: 'Chant' }]
const WHY = (Object.keys(OCCASIONS) as Occasion[]).map(value => ({ value, label: OCCASIONS[value].title }))
const clock = (h: number) => `${Math.floor(h % 24)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

/** The picture itself, as clear as if one stood on a ladder. Nothing is shown for a scene that is not drawn yet. */
function Medallion({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null), icon = iconById(id)
  useEffect(() => { const c = ref.current, g = c?.getContext('2d'); if (!g || !icon) return; g.clearRect(0, 0, 320, 320); g.save(); g.translate(160, 160); icon.paint(g, 156); g.restore() }, [icon])
  return icon ? <canvas ref={ref} width={320} height={320} role="img" aria-label={icon.title} /> : null
}

/** Whose playing, singing and ringing is heard. Their licences ask that they be named. */
function Recordings({ open, onOpen }: { open: boolean; onOpen: (o: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpen}>
    <DialogBackdrop />
    <DialogContent>
      <DialogTitle>Recordings</DialogTitle>
      <DialogDescription>Everything heard in the church was sung, played or rung by someone.</DialogDescription>
      <ul className="credits">{CREDITS.map(c => <li key={c.what + c.title + c.source}><small>{c.what}</small><b><a href={c.source} target="_blank" rel="noreferrer">{c.title}</a></b><span>{c.by}. <a href={c.terms} target="_blank" rel="noreferrer">{c.licence}</a></span><p>{c.changes}</p></li>)}</ul>
      <DialogClose>Close</DialogClose>
    </DialogContent>
  </Dialog>
}

/** Everything a walker may want, kept to one quiet strip that leaves with the pointer. */
export function WalkBar({ viewer, time, onTime, light, locked, ring, organ }: { /** The organ that stands in the church, if one was designed. */ organ?: OrganDesign | null; viewer: Viewer; /** The bells that hang in the towers, once a belfry is designed. */ ring?: Ring; time: SkyTime; onTime: (t: SkyTime) => void; light: number; locked: boolean }) {
  const sound = useRef<Sound | null>(null), [on, setOn] = useState<Record<Music, boolean>>({ bells: false, organ: false, chant: false })
  const [playing, setPlaying] = useState<Playing | null>(null), [read, setRead] = useState<{ r: Reading; more?: number } | null>(null), [led, setLed] = useState<Led | null>(null), [failed, setFailed] = useState(false), /* A new building may have other places to go to. */ [, setBuilt] = useState(0)
  useEffect(() => {
    viewer.onRead = (r, more) => setRead(r && { r, more }); viewer.onLed = setLed
    viewer.onStep = () => sound.current?.footstep(); viewer.onPlace = p => sound.current?.setPlace(p)
    viewer.onSpace = s => { sound.current?.setSpace(s); setBuilt(n => n + 1) }
    return () => { viewer.onRead = viewer.onLed = viewer.onStep = viewer.onPlace = viewer.onSpace = undefined; viewer.lead(null); organist.current?.dispose(); organist.current = null; sound.current?.dispose(); sound.current = null }
  }, [viewer])
  const organist = useRef<OrganPlayer | null>(null), instrument = useRef(organ); useEffect(() => { instrument.current = organ; if (organ) organist.current?.setOrgan(organ) }, [organ])
  const [why, setWhy] = useState<Occasion>('feast'), [credits, setCredits] = useState(false)
  useEffect(() => { if (ring) sound.current?.setBells(ring) }, [ring])
  useEffect(() => { sound.current?.setOccasion(why) }, [why])
  /** Sound may only begin from a click, and its code is fetched then. */
  const wake = async () => {
    if (sound.current) return sound.current
    const { Sound } = await import('../sound'), s = (sound.current = new Sound())
    s.onPlaying = setPlaying; const room = viewer.space(); if (room) s.setSpace(room); s.setPlace(viewer.stand()); if (ring) s.setBells(ring); s.setOccasion(why)
    if (instrument.current) { const m = await import('../organ/player'); if (sound.current !== s) return s; const p = (organist.current = new m.OrganPlayer(s, instrument.current)); s.setOrganist(m.organist(p, () => instrument.current!)) }
    await s.start(); return s
  }
  const play = async (m: Music, want: boolean) => { setOn(o => ({ ...o, [m]: want })); try { (await wake()).play(m, want, 0.8) } catch (e) { console.error(e); setFailed(true); setOn(o => ({ ...o, [m]: false })) } }
  const lead = (how: Led) => { viewer.lead(how); if (how === 'climb') return; void (how === 'way' ? play('bells', true).then(() => play('organ', true)) : Promise.resolve()).then(() => play('chant', true)) }
  const r = read?.r, high = viewer.heights()
  return <>
    {r && <figure className={r.scene ? 'caption scene' : 'caption'} key={r.title}>
      {r.scene && <Medallion id={r.scene} />}
      <div>{r.over && <small>{r.over}</small>}<figcaption>{r.title}</figcaption><p>{r.text}</p>{r.quote && <q>{r.quote}</q>}<cite>{r.silent ? 'Searched: ' : ''}{r.source}</cite>
        {r.then && <div className="then"><p>{r.then.text}</p>{r.then.quote && <q>{r.then.quote}</q>}<cite>{r.then.source}</cite></div>}
        {r.scholar && <div className="then"><p>{r.scholar.text}</p><cite><a href={r.scholar.link} target="_blank" rel="noreferrer">{r.scholar.source}</a></cite></div>}
        {(read?.more ?? 0) > 1 && <small>Press E for the next scene in this window</small>}</div>
    </figure>}
    <div className="walkbar" data-quiet={locked || !!led}>
      {led ? <><button onClick={() => viewer.skip(-1)} aria-label="Previous stop">‹</button><button className="primary" onClick={() => viewer.lead(null)}>Walk by myself</button><button onClick={() => viewer.skip(1)} aria-label="Next stop">›</button></>
        : <><button className="primary" onClick={() => lead('way')}>Lead me in</button><button onClick={() => lead('tale')}>Tell me the story</button>{high && <button onClick={() => lead('climb')}>Take me up</button>}</>}
      {high && !led && <Select items={high.stops.map((id, i) => ({ value: String(i), label: STOP_NAMES[id] }))} value={null} onValueChange={v => v !== null && viewer.climbTo(Number(v))}>
        <SelectTrigger aria-label="Go to a place above"><SelectValue placeholder="Go to" /> <span aria-hidden>▾</span></SelectTrigger>
        <SelectContent>{high.stops.map((id, i) => <SelectItem key={id} value={String(i)}>{STOP_NAMES[id]}</SelectItem>)}</SelectContent>
      </Select>}
      <div className="music" role="group" aria-label="Sound">{MUSIC.map(m => <button key={m.id} aria-pressed={on[m.id]} onClick={() => void play(m.id, !on[m.id])}>{m.name}</button>)}
        {on.bells && <Select items={WHY} value={why} onValueChange={v => v && setWhy(v as Occasion)}>
          <SelectTrigger aria-label="What the bells ring for"><SelectValue /><span aria-hidden>▾</span></SelectTrigger>
          <SelectContent>{WHY.map(({ value }) => <SelectItem key={value} value={value}><b>{OCCASIONS[value].title}</b><small>{OCCASIONS[value].about} {OCCASIONS[value].source}.</small></SelectItem>)}</SelectContent>
        </Select>}</div>
      <label>{sunDirection(time).y < -0.1 ? 'Moon at' : 'Sun at'} <b>{clock(time.hour)}</b><input type="range" min={0} max={24} step={0.25} value={time.hour} onChange={e => onTime({ ...time, hour: Number(e.target.value) })} /></label>
      <button onClick={() => viewer.home()}>Back to the door</button>
      <button onClick={() => setCredits(true)}>Recordings</button>
    </div>
    <Recordings open={credits} onOpen={setCredits} />
    {!locked && !led && !r && <p className="hint">Click to look around. W A S D to walk, Shift to hurry, Esc to let go.</p>}
    <p className="now" role="status">{failed ? 'This browser would not play the sound.' : playing ? <>{playing.title}. {playing.about}{playing.credit && <small>{playing.credit}</small>}</> : light < 1 ? `Gathering light, ${Math.round(light * 100)}%` : ''}</p>
  </>
}
