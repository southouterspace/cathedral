import { useEffect, useRef } from 'react'
import { NumberField, Pick } from '../ui/kit'

export const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B']
export const noteName = (k: number) => `${NOTES[k % 12]}${Math.floor(k / 12) - 1}`
export const tonnes = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`)

/** A key, chosen by its name. */
export const KeyPick = ({ label, value, keys, onPick }: { label: string; value: number; keys: number[]; onPick: (k: number) => void }) => <Pick label={label} value={String(value)} options={keys.map(k => ({ value: String(k), label: noteName(k) }))} onChange={v => onPick(Number(v))} />

/** Four octaves to play, by hand or from the letters of the computer. */
export function Keys({ from, to, lit, press, lift, whole }: { /** Shows every key, where there is room. */ whole?: boolean; from: number; to: number; lit: Set<number>; press: (k: number) => void; lift: (k: number) => void }) {
  const held = useRef(new Map<string, number>()), a = Math.max(from - (from % 12), Math.min(48, to - 36)), low = whole ? from : to - a > 38 ? Math.max(from, 48) : from, high = whole ? to : Math.min(to, low + 36)
  const whites = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter(k => ![1, 3, 6, 8, 10].includes(k % 12)), w = 100 / whites.length
  const put = (id: string, k: number | null) => { const was = held.current.get(id); if (was === k) return; if (was !== undefined) { lift(was); held.current.delete(id) } if (k !== null) { press(k); held.current.set(id, k) } }
  const drop = useRef(lift); useEffect(() => { drop.current = lift }); useEffect(() => { const h = held.current; return () => { for (const k of h.values()) drop.current(k) } }, [])
  const under = (e: React.PointerEvent) => { const t = document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-key'); return t ? Number(t) : null }
  const LETTERS = 'awsedftgyhujkolp', c = Math.min(high, Math.max(low, 60))
  return <div className="keys" role="group" tabIndex={0} aria-label="Keyboard. The letters A to P play from middle C."
    onKeyDown={e => { const i = LETTERS.indexOf(e.key.toLowerCase()); if (i < 0 || e.repeat || e.metaKey || e.ctrlKey || c + i > high) return; e.preventDefault(); put(e.key.toLowerCase(), c + i) }} onKeyUp={e => put(e.key.toLowerCase(), null)} onBlur={() => { for (const id of [...held.current.keys()]) put(id, null) }}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); put(`p${e.pointerId}`, under(e)) }} onPointerMove={e => { if (held.current.has(`p${e.pointerId}`)) { const k = under(e); if (k !== null) put(`p${e.pointerId}`, k) } }} onPointerUp={e => put(`p${e.pointerId}`, null)} onPointerCancel={e => put(`p${e.pointerId}`, null)}>
    {whites.map((k, i) => <i key={k} data-key={k} data-lit={lit.has(k)} style={{ left: `${i * w}%`, width: `${w}%` }}>{k % 12 === 0 ? `C${k / 12 - 1}` : ''}</i>)}
    {whites.map((k, i) => (k + 1 <= high && [1, 3, 6, 8, 10].includes((k + 1) % 12) ? <i key={k + 1} className="sharp" data-key={k + 1} data-lit={lit.has(k + 1)} style={{ left: `${(i + 1) * w - w * 0.31}%`, width: `${w * 0.62}%` }} /> : null))}
  </div>
}

/** A number to type, in a table or a line of words. */
export function Num({ value, label, step = 1, digits = 1, min, max, onSet, unit }: { value: number; label: string; step?: number; digits?: number; min?: number; max?: number; unit?: string; onSet: (v: number) => void }) {
  return <span className="num"><NumberField bare label={label} value={Number(value.toFixed(digits))} step={step} min={min} max={max} onCommit={onSet} />{unit && <small>{unit}</small>}</span>
}
/** Gives a file to the browser to keep. */
export function save(name: string, what: string | Blob, type = 'text/plain') { const a = document.createElement('a'), url = URL.createObjectURL(typeof what === 'string' ? new Blob([what], { type: `${type};charset=utf-8` }) : what); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000) }
