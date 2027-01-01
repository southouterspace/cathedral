import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/react/dialog'
import { useEffect, useRef, useState } from 'react'
import { openChart, surveyFile, type Chart } from './file'
import type { Real } from './real'
import { shadeChart, shadeWorld } from './relief'
import { cutOut, look, mercator, take, unmercator, type Found } from './survey'

/** Sites known for how a great church stands on them. Each spot was looked up, and marks the church that stands there. */
const PLACES: { name: string; lat: number; lon: number }[] = [
  { name: 'Chartres', lat: 48.4478, lon: 1.4878 }, { name: 'Laon', lat: 49.5644, lon: 3.6251 }, { name: 'Bourges', lat: 47.0822, lon: 2.3992 }, { name: 'Vézelay', lat: 47.4664, lon: 3.7486 }, { name: 'Le Puy-en-Velay', lat: 45.0456, lon: 3.8847 },
  { name: 'Durham', lat: 54.7732, lon: -1.5762 }, { name: 'Lincoln', lat: 53.2344, lon: -0.5361 }, { name: 'Assisi', lat: 43.0749, lon: 12.6056 }, { name: 'Toledo', lat: 39.8571, lon: -4.0236 }, { name: 'Washington', lat: 38.9306, lon: -77.0708 },
]
const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const sorry = (e: unknown) => { console.error(e); return e instanceof Error && !/fetch|abort|timeout|signal/i.test(e.message) ? `${e.message}.` : 'The heights could not be fetched. Check the connection and try again.' }

/** The file last opened, kept while the page is open so that the church can be moved or turned on it. */
let chart: { c: Chart; e: number; n: number } | null = null
const fromChart = (turn: number): Real => {
  const { c, e, n } = chart!, s = surveyFile(c, e, n), cut = cutOut(s, turn); if (!cut) throw new Error('The file has no height at that spot')
  const w = c.where?.(e, n); return { name: c.name, ...(w ? { lat: w[0], lon: w[1] } : {}), turn, ...cut, credit: s.credit, grain: s.grain }
}

/** Where the church stands on the earth, and the map on which to choose it. */
export function RealPlace({ value, open, onOpen, onChange }: { value?: Real; open: boolean; onOpen: (o: boolean) => void; onChange: (r: Real, what?: string) => void }) {
  const [turn, setTurn] = useState(value?.turn ?? 90), [note, setNote] = useState(''), due = useRef(0)
  useEffect(() => { setTurn(value?.turn ?? 90) }, [value?.turn])
  const stays = !value || (value.lat !== undefined && !value.credit.includes('your own file')) || (!!chart && value.name === chart.c.name)
  const point = (t: number) => {
    setTurn(t); if (!value) return
    const mine = ++due.current
    setTimeout(() => { if (mine !== due.current) return; void (async () => { try { const r = value.credit.includes('your own file') ? fromChart(t) : await take({ name: value.name, lat: value.lat!, lon: value.lon!, turn: t }); if (mine === due.current) { setNote(''); onChange(r, 'turn') } } catch (e) { setNote(sorry(e)); setTurn(value.turn) } })() }, 160)
  }
  return <>
    {value && <div className="turn real">
      <b>{value.name}</b>
      <p className="fact">{value.lat !== undefined ? `${Math.abs(value.lat).toFixed(4)}° ${value.lat < 0 ? 'S' : 'N'}, ${Math.abs(value.lon!).toFixed(4)}° ${value.lon! < 0 ? 'W' : 'E'}. ` : ''}The crossing stands on ground {value.base.toFixed(0)} m above the sea. {value.grain >= 15 ? `Heights were measured about ${value.grain} m apart here, so the ground is smoother than it is, and roofs and trees may have raised it.` : `Heights were measured about ${value.grain < 1.5 ? 1 : Math.round(value.grain)} m apart.`}</p>
      <label className="bearing"><span>The altar points {WORDS[Math.round(turn / 45) % 8]}, {turn.toFixed(0)}°</span><input type="range" min={0} max={359} step={1} value={turn} disabled={!stays} onChange={e => point(Number(e.target.value))} /></label>
      {!stays && <p className="fact">Open the file again to turn or move the church.</p>}
      <button onClick={() => onOpen(true)}>Choose another spot</button>
      {note && <p className="missing" role="status">{note}</p>}
      <p className="credit">{value.credit}</p>
    </div>}
    <Dialog open={open} onOpenChange={onOpen}><DialogBackdrop /><DialogContent className="places">{open && <Seek value={value} turn={turn} onTake={r => { onChange(r); onOpen(false) }} />}</DialogContent></Dialog>
  </>
}

interface Spot { name: string; lat: number; lon: number }
function Seek({ value, turn, onTake }: { value?: Real; turn: number; onTake: (r: Real) => void }) {
  const own = !!value?.credit.includes('your own file') && !!chart && chart.c.name === value.name
  const [words, setWords] = useState(''), [found, setFound] = useState<Found[] | null>(null), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [file, setFile] = useState<Chart | null>(own ? chart!.c : null)
  const [spot, setSpot] = useState<Spot>(value?.lat !== undefined && !own ? { name: value.name, lat: value.lat, lon: value.lon! } : PLACES[0]), [at, setAt] = useState<[number, number]>(own ? [chart!.e, chart!.n] : [0, 0]), pick = useRef<HTMLInputElement>(null)
  const go = (s: Spot) => { setFile(null); setFound(null); setNote(''); setSpot(s) }
  const search = async () => { if (!words.trim() || busy) return; setBusy(true); setNote(''); try { const l = await look(words); if (l.length === 1) go({ ...l[0], name: l[0].name.split(',')[0] }); else { setFound(l); if (!l.length) setNote('Nothing by that name was found.') } } catch (e) { console.error(e); setNote('The search could not be reached. You can type a latitude and longitude instead, such as 48.4478, 1.4878.') } finally { setBusy(false) } }
  const load = async (f?: File) => { if (!f) return; setBusy(true); setNote(''); try { const c = await openChart(f); setFile(c); setAt([0, 0]) } catch (e) { setNote(sorry(e)) } finally { setBusy(false) } }
  const build = async () => { setBusy(true); setNote(''); try { if (file) { const old = chart; chart = { c: file, e: at[0], n: at[1] }; try { onTake(fromChart(turn)) } catch (e) { chart = old; throw e } } else onTake(await take({ ...spot, turn })) } catch (e) { setNote(sorry(e)); setBusy(false) } }
  return <>
    <DialogTitle>Build on real ground</DialogTitle>
    <DialogDescription>Find a place, then press on the map where the crossing should stand. Drag to move and scroll to go closer.</DialogDescription>
    <form className="seek" onSubmit={e => { e.preventDefault(); void search() }}><input aria-label="Place, or latitude and longitude" placeholder="Town, address, or 48.4478, 1.4878" value={words} onChange={e => setWords(e.target.value)} /><button disabled={busy || !words.trim()}>Find</button><button type="button" disabled={busy} onClick={() => pick.current?.click()}>Open a GIS file</button><input ref={pick} type="file" accept=".tif,.tiff,.asc,.grd,.txt" hidden onChange={e => { void load(e.target.files?.[0]); e.target.value = '' }} /></form>
    {found && found.length > 0 ? <ul className="found">{found.map(f => <li key={f.name + f.lat}><button onClick={() => go({ ...f, name: f.name.split(',')[0] })}>{f.name}</button></li>)}</ul> : <div className="begin">{PLACES.map(p => <button key={p.name} aria-pressed={!file && p.name === spot.name} onClick={() => go(p)}>{p.name}</button>)}</div>}
    {file ? <FileMap key={file.name} c={file} at={at} turn={turn} onSpot={setAt} /> : <WorldMap spot={spot} turn={turn} onSpot={(lat, lon) => setSpot(s => ({ name: s.name.startsWith('Near ') || /^-?\d/.test(s.name) ? s.name : `Near ${s.name}`, lat, lon }))} />}
    <div className="foot"><span>{file ? `${file.name}, heights ${file.grain.toFixed(file.grain < 10 ? 1 : 0)} m apart` : `${spot.name}, ${spot.lat.toFixed(4)}, ${spot.lon.toFixed(4)}`}</span><DialogClose>Cancel</DialogClose><button className="primary" disabled={busy} onClick={() => void build()}>{busy ? 'Fetching' : 'Build here'}</button></div>
    {note && <p className="missing" role="status">{note}</p>}
    <p className="credit">{file ? 'Your file is read here in the browser and is not sent anywhere.' : <>Relief: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles</a> from <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">many surveys</a>. Map and search: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors. The words you search for are sent to OpenStreetMap.</>}</p>
  </>
}

/** Dragging, pressing and scrolling, the same on both maps. */
function useHands(move: (dx: number, dy: number) => void, press: (x: number, y: number) => void, zoom: (by: number, x: number, y: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null), act = useRef({ move, press, zoom }), from = useRef<{ x: number; y: number; far: number } | null>(null); useEffect(() => { act.current = { move, press, zoom } })
  useEffect(() => { const el = ref.current!, f = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); act.current.zoom(-e.deltaY / 240, e.clientX - r.left, e.clientY - r.top) }; el.addEventListener('wheel', f, { passive: false }); return () => el.removeEventListener('wheel', f) }, [])
  const on = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => { if (e.button || !e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY, far: 0 } },
    onPointerMove: (e: React.PointerEvent) => { const f = from.current; if (!f || !e.isPrimary) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.far += Math.hypot(dx, dy); f.x = e.clientX; f.y = e.clientY; if (f.far > 4) move(dx, dy) },
    onPointerUp: (e: React.PointerEvent<HTMLCanvasElement>) => { const f = from.current; from.current = null; if (f && f.far <= 4) { const r = e.currentTarget.getBoundingClientRect(); press(e.clientX - r.left, e.clientY - r.top) } },
    onPointerCancel: () => { from.current = null },
  }
  return [ref, on] as const
}
const W = 640, H = 380
/** The church as a small cross, its head towards the altar, at its true size once the map is close enough. */
function mark(g: CanvasRenderingContext2D, x: number, y: number, turn: number, metre: number) {
  const k = Math.max(0.16, metre), long = 130 * k, wide = 32 * k, arm = 66 * k; g.save(); g.translate(x, y); g.rotate((turn * Math.PI) / 180); g.fillStyle = '#e0bd76'; g.strokeStyle = '#1b1712'; g.lineWidth = 1.5
  g.beginPath(); g.moveTo(-wide / 2, -long * 0.38); g.lineTo(wide / 2, -long * 0.38); g.lineTo(wide / 2, -wide / 2); g.lineTo(arm / 2, -wide / 2); g.lineTo(arm / 2, wide / 2); g.lineTo(wide / 2, wide / 2); g.lineTo(wide / 2, long * 0.62); g.lineTo(-wide / 2, long * 0.62); g.lineTo(-wide / 2, wide / 2); g.lineTo(-arm / 2, wide / 2); g.lineTo(-arm / 2, -wide / 2); g.lineTo(-wide / 2, -wide / 2); g.closePath(); g.fill(); g.stroke(); g.restore()
}
const ready = (c: HTMLCanvasElement) => { const d = Math.min(2, devicePixelRatio || 1); if (c.width !== W * d) { c.width = W * d; c.height = H * d } const g = c.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); return g }
const fit = (c: HTMLCanvasElement | null) => (c ? W / c.getBoundingClientRect().width || 1 : 1)

function WorldMap({ spot, turn, onSpot }: { spot: Spot; turn: number; onSpot: (lat: number, lon: number) => void }) {
  const [eye, setEye] = useState({ lat: spot.lat, lon: spot.lon, z: 14 }), mine = useRef('')
  useEffect(() => { if (mine.current !== `${spot.lat} ${spot.lon}`) setEye(e => ({ ...e, lat: spot.lat, lon: spot.lon })) }, [spot.lat, spot.lon])
  const shift = (dx: number, dy: number) => setEye(e => { const [x, y] = mercator(e.lat, e.lon, e.z), [lat, lon] = unmercator(x + dx, y + dy, e.z); return { ...e, lat: Math.max(-84, Math.min(84, lat)), lon: ((lon + 540) % 360) - 180 } })
  const closer = (by: number, px = W / 2, py = H / 2) => setEye(e => { const z = Math.max(3, Math.min(17, e.z + by)), [x, y] = mercator(e.lat, e.lon, e.z), [a, b] = unmercator(x + px - W / 2, y + py - H / 2, e.z), [u, v] = mercator(a, b, z), [lat, lon] = unmercator(u - px + W / 2, v - py + H / 2, z); return { z, lat: Math.max(-84, Math.min(84, lat)), lon } })
  const [ref, on] = useHands((dx, dy) => { const k = fit(ref.current); shift(-dx * k, -dy * k) }, (px, py) => { const k = fit(ref.current), [x, y] = mercator(eye.lat, eye.lon, eye.z), [lat, lon] = unmercator(x + px * k - W / 2, y + py * k - H / 2, eye.z); mine.current = `${lat} ${lon}`; onSpot(lat, lon) }, (by, x, y) => { const k = fit(ref.current); closer(by, x * k, y * k) })
  useEffect(() => {
    let gone = false; const g = ready(ref.current!), draw = () => { if (gone) return; shadeWorld(g, W, H, eye, draw); const [x, y] = mercator(eye.lat, eye.lon, eye.z), [u, v] = mercator(spot.lat, spot.lon, eye.z); mark(g, u - x + W / 2, v - y + H / 2, turn, (256 * 2 ** eye.z) / (40075017 * Math.cos((spot.lat * Math.PI) / 180))) }
    draw(); return () => { gone = true }
  }, [eye, spot, turn, ref])
  return <div className="map"><canvas ref={ref} {...on} aria-label="Map of the place" /><div className="near"><button aria-label="Closer" onClick={() => closer(1)}>+</button><button aria-label="Further" onClick={() => closer(-1)}>−</button></div></div>
}

function FileMap({ c, at, turn, onSpot }: { c: Chart; at: [number, number]; turn: number; onSpot: (p: [number, number]) => void }) {
  const [eye, setEye] = useState({ e: 0, n: 0, k: Math.min(W / (2 * c.half[0]), H / (2 * c.half[1])) * 0.95 }), closer = (by: number, px = W / 2, py = H / 2) => setEye(q => { const k = Math.min(8, Math.max(0.0005, q.k * 2 ** by)), e = q.e + (px - W / 2) / q.k, n = q.n - (py - H / 2) / q.k; return { k, e: e - (px - W / 2) / k, n: n + (py - H / 2) / k } })
  const [ref, on] = useHands((dx, dy) => { const f = fit(ref.current); setEye(q => ({ ...q, e: q.e - (dx * f) / q.k, n: q.n + (dy * f) / q.k })) }, (px, py) => { const f = fit(ref.current); onSpot([eye.e + (px * f - W / 2) / eye.k, eye.n - (py * f - H / 2) / eye.k]) }, (by, x, y) => { const f = fit(ref.current); closer(by, x * f, y * f) })
  useEffect(() => { const g = ready(ref.current!); shadeChart(g, W, H, c, eye); mark(g, (at[0] - eye.e) * eye.k + W / 2, H / 2 - (at[1] - eye.n) * eye.k, turn, eye.k) }, [c, eye, at, turn, ref])
  return <div className="map"><canvas ref={ref} {...on} aria-label="Map of your file" /><div className="near"><button aria-label="Closer" onClick={() => closer(1)}>+</button><button aria-label="Further" onClick={() => closer(-1)}>−</button></div></div>
}
