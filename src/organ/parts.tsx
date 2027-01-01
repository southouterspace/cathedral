import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { useEffect, useRef, useState } from 'react'

export const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B']
export const noteName = (k: number) => `${NOTES[k % 12]}${Math.floor(k / 12) - 1}`
export const tonnes = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`)

export function Pick<T extends string>({ value, options, label, onPick }: { value: T; options: { value: T; label: string }[]; label: string; onPick: (v: T) => void }) {
  return <Select items={options} value={value} onValueChange={v => v && onPick(v as T)}><SelectTrigger aria-label={label}><SelectValue /><span aria-hidden>▾</span></SelectTrigger><SelectContent>{options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>
}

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

/** A number to type. It is taken when the field is left or Enter is pressed. */
export function Num({ value, label, step = 1, digits = 1, min, max, onSet, unit }: { value: number; label: string; step?: number; digits?: number; min?: number; max?: number; unit?: string; onSet: (v: number) => void }) {
  const show = (v: number) => String(Number(v.toFixed(digits))), [text, setText] = useState<string | null>(null)
  const take = (v: number) => { if (Number.isFinite(v)) onSet(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v))) }
  return <span className="num"><input aria-label={label} inputMode="decimal" value={text ?? show(value)} onFocus={e => { setText(show(value)); e.target.select() }} onChange={e => setText(e.target.value)}
    onBlur={() => { const v = parseFloat((text ?? '').replace(',', '.').replace('−', '-')); if (text !== null && text !== show(value)) take(v); setText(null) }}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { e.stopPropagation(); setText(show(value)); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const v = Number((value + (e.key === 'ArrowUp' ? step : -step)).toFixed(4)); take(v); setText(show(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v)))) } }} />{unit && <small>{unit}</small>}</span>
}
/** Gives a file to the browser to keep. */
export function save(name: string, what: string | Blob, type = 'text/plain') { const a = document.createElement('a'), url = URL.createObjectURL(typeof what === 'string' ? new Blob([what], { type: `${type};charset=utf-8` }) : what); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000) }
