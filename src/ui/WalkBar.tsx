import { useEffect, useRef, useState } from 'react'
import type { Music, Playing, Ring, Sound } from '../sound'
import { iconById } from '../view/icons'
import type { Reading } from '../view/procession'
import type { Viewer } from '../view/viewer'
import type { SkyTime } from '../view/sun'

const MUSIC: { id: Music; name: string }[] = [{ id: 'bells', name: 'Bells' }, { id: 'organ', name: 'Organ' }, { id: 'chant', name: 'Chant' }]
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

/** The picture itself, as clear as if one stood on a ladder. Nothing is shown for a scene that is not drawn yet. */
function Medallion({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null), icon = iconById(id)
  useEffect(() => { const c = ref.current, g = c?.getContext('2d'); if (!g || !icon) return; g.clearRect(0, 0, 320, 320); g.save(); g.translate(160, 160); icon.paint(g, 156); g.restore() }, [icon])
  return icon ? <canvas ref={ref} width={320} height={320} role="img" aria-label={icon.title} /> : null
}

/** Everything a walker may want, kept to one quiet strip that leaves with the pointer. */
export function WalkBar({ viewer, time, onTime, light, locked, ring }: { viewer: Viewer; /** The bells that hang in the towers, once a belfry is designed. */ ring?: Ring; time: SkyTime; onTime: (t: SkyTime) => void; light: number; locked: boolean }) {
  const sound = useRef<Sound | null>(null), [on, setOn] = useState<Record<Music, boolean>>({ bells: false, organ: false, chant: false })
  const [playing, setPlaying] = useState<Playing | null>(null), [read, setRead] = useState<{ r: Reading; more?: number } | null>(null), [led, setLed] = useState<'way' | 'tale' | null>(null), [failed, setFailed] = useState(false)
  useEffect(() => {
    viewer.onRead = (r, more) => setRead(r && { r, more }); viewer.onLed = setLed
    viewer.onStep = () => sound.current?.footstep(); viewer.onPlace = p => sound.current?.setPlace(p)
    viewer.onSpace = s => sound.current?.setSpace(s)
    return () => { viewer.onRead = viewer.onLed = viewer.onStep = viewer.onPlace = viewer.onSpace = undefined; viewer.lead(null); sound.current?.dispose(); sound.current = null }
  }, [viewer])
  useEffect(() => { if (ring) sound.current?.setBells(ring) }, [ring])
  /** Sound may only begin from a click, and its code is fetched then. */
  const wake = async () => {
    if (sound.current) return sound.current
    const { Sound } = await import('../sound'), s = (sound.current = new Sound())
    s.onPlaying = setPlaying; const room = viewer.space(); if (room) s.setSpace(room); s.setPlace(viewer.stand()); if (ring) s.setBells(ring)
    await s.start(); return s
  }
  const play = async (m: Music, want: boolean) => { setOn(o => ({ ...o, [m]: want })); try { (await wake()).play(m, want, 0.8) } catch (e) { console.error(e); setFailed(true); setOn(o => ({ ...o, [m]: false })) } }
  const lead = (how: 'way' | 'tale') => { viewer.lead(how); void (how === 'way' ? play('bells', true).then(() => play('organ', true)) : Promise.resolve()).then(() => play('chant', true)) }
  const r = read?.r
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
        : <><button className="primary" onClick={() => lead('way')}>Lead me in</button><button onClick={() => lead('tale')}>Tell me the story</button></>}
      <div className="music" role="group" aria-label="Sound">{MUSIC.map(m => <button key={m.id} aria-pressed={on[m.id]} onClick={() => void play(m.id, !on[m.id])}>{m.name}</button>)}</div>
      <label>Sun at <b>{clock(time.hour)}</b><input type="range" min={4} max={21} step={0.25} value={time.hour} onChange={e => onTime({ ...time, hour: Number(e.target.value) })} /></label>
      <button onClick={() => viewer.home()}>Back to the door</button>
    </div>
    {!locked && !led && !r && <p className="hint">Click to look around. W A S D to walk, Shift to hurry, Esc to let go.</p>}
    <p className="now" role="status">{failed ? 'This browser would not play the sound.' : playing ? `${playing.title}. ${playing.about}` : light < 1 ? `Gathering light, ${Math.round(light * 100)}%` : ''}</p>
  </>
}
