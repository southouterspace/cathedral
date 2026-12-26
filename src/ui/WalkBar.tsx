import { useEffect, useRef, useState } from 'react'
import { symbolsOf } from '../model/symbols'
import type { Music, Playing, Sound } from '../sound'
import type { Viewer } from '../view/viewer'
import type { SkyTime } from '../view/sun'

const MUSIC: { id: Music; name: string }[] = [{ id: 'bells', name: 'Bells' }, { id: 'organ', name: 'Organ' }, { id: 'chant', name: 'Chant' }]
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

/** Everything a walker may want, kept to one quiet strip that leaves with the pointer. */
export function WalkBar({ viewer, time, onTime, light, locked }: { viewer: Viewer; time: SkyTime; onTime: (t: SkyTime) => void; light: number; locked: boolean }) {
  const sound = useRef<Sound | null>(null), [on, setOn] = useState<Record<Music, boolean>>({ bells: false, organ: false, chant: false })
  const [playing, setPlaying] = useState<Playing | null>(null), [stop, setStop] = useState<{ part: Parameters<typeof symbolsOf>[0]; title?: string } | null>(null), [led, setLed] = useState(false), [failed, setFailed] = useState(false)
  useEffect(() => {
    viewer.onStation = s => setStop(s); viewer.onLed = setLed
    viewer.onStep = () => sound.current?.footstep(); viewer.onPlace = p => sound.current?.setPlace(p)
    viewer.onSpace = s => sound.current?.setSpace(s)
    return () => { viewer.onStation = viewer.onLed = viewer.onStep = viewer.onPlace = viewer.onSpace = undefined; viewer.lead(false); sound.current?.dispose(); sound.current = null }
  }, [viewer])
  /** Sound may only begin from a click, and its code is fetched then. */
  const wake = async () => {
    if (sound.current) return sound.current
    const { Sound } = await import('../sound'), s = (sound.current = new Sound())
    s.onPlaying = setPlaying; const room = viewer.space(); if (room) s.setSpace(room); s.setPlace(viewer.stand())
    await s.start(); return s
  }
  const play = async (m: Music, want: boolean) => { setOn(o => ({ ...o, [m]: want })); try { (await wake()).play(m, want, 0.8) } catch (e) { console.error(e); setFailed(true); setOn(o => ({ ...o, [m]: false })) } }
  const lead = () => { const go = !led; viewer.lead(go); if (go) { void play('bells', true).then(() => play('organ', true)).then(() => play('chant', true)) } }
  const s = stop && symbolsOf(stop.part).find(x => !stop.title || x.title === stop.title)
  return <>
    {s && <figure className="caption" key={s.title}><figcaption>{s.title}</figcaption><p>{s.text}</p>{s.quote && <q>{s.quote}</q>}<cite>{s.silent ? 'Searched: ' : ''}{s.source}</cite></figure>}
    <div className="walkbar" data-quiet={locked || led}>
      <button className="primary" onClick={lead}>{led ? 'Walk by myself' : 'Lead me in'}</button>
      <div className="music" role="group" aria-label="Sound">{MUSIC.map(m => <button key={m.id} aria-pressed={on[m.id]} onClick={() => void play(m.id, !on[m.id])}>{m.name}</button>)}</div>
      <label>Sun at <b>{clock(time.hour)}</b><input type="range" min={4} max={21} step={0.25} value={time.hour} onChange={e => onTime({ ...time, hour: Number(e.target.value) })} /></label>
      <button onClick={() => viewer.home()}>Back to the door</button>
    </div>
    {!locked && !led && !s && <p className="hint">Click to look around. W A S D to walk, Shift to hurry, Esc to let go.</p>}
    <p className="now" role="status">{failed ? 'This browser would not play the sound.' : playing ? `${playing.title}. ${playing.about}` : light < 1 ? `Gathering light, ${Math.round(light * 100)}%` : ''}</p>
  </>
}
