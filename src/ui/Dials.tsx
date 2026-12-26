import { useDialKit, type DialConfig } from 'dialkit'
import { useEffect, useRef } from 'react'
import { PIED } from '../model/params'
import type { SkyTime } from '../view/sun'
import { PLACES } from '../view/sun'

interface Dial { key: string; label: string; kind: string; range?: readonly number[]; options?: { value: string; label: string }[]; typed?: boolean }

/** DialKit writes its labels from the names of the values. */
const name = (label: string) => label.split(' ').map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join('')

/** One DialKit panel for the selected part. It is remounted whenever a value changes from outside it. */
export function Dials<D extends object>({ section: whole, design: of, onChange }: { section: { id: string; name: string; controls: readonly Dial[] }; design: D; onChange: (p: Partial<D>) => void }) {
  // A switch has no place in the kit and is drawn by whoever shows the panel.
  const section = { ...whole, controls: whole.controls.filter(c => !c.typed && c.kind !== 'switch') }, design = of as Record<string, unknown>
  const config: DialConfig = {}
  for (const c of section.controls) {
    const v = design[c.key], range = c.range ?? [0, 1, 0.01]
    if (c.kind === 'choice') config[name(c.label)] = { type: 'select', options: c.options!, default: v as string }
    else if (c.kind === 'count') config[name(c.label)] = { type: 'stepper', default: v as number, min: Math.min(range[0], v as number), max: Math.max(range[1], v as number) }
    // A value typed past the period's range widens the slider so that it can still be dragged.
    else config[name(c.label)] = [v as number, Math.min(range[0], v as number), Math.max(range[1], v as number), range[2]]
  }
  const values = useDialKit(section.name, config, { id: `part-${section.id}` }) as Record<string, number | string>
  const seen = useRef(design)
  useEffect(() => { seen.current = design }, [design])
  const packed = JSON.stringify(values)
  const first = useRef(packed)
  useEffect(() => {
    if (packed === first.current) return
    const next: Record<string, unknown> = {}
    for (const c of section.controls) { const v = values[name(c.label)]; if (v !== undefined && v !== seen.current[c.key]) next[c.key] = v }
    if (Object.keys(next).length) onChange(next as Partial<D>)
  }, [packed]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function SunDials({ time, bays, onTime, onBays }: { time: SkyTime; bays?: number; onTime: (t: SkyTime) => void; onBays?: (n: number) => void }) {
  const v = useDialKit('Sun and season', {
    place: { type: 'select', options: PLACES.map(p => ({ value: p.id, label: p.name })), default: time.place },
    month: { type: 'select', options: MONTHS.map((label, i) => ({ value: String(i + 1), label })), default: String(time.month) },
    day: { type: 'stepper', default: time.day, min: 1, max: 31 },
    sundialHour: [time.hour, 0, 24, 0.25],
    ...(bays ? { baysShown: { type: 'select' as const, options: ['1', '3', '5', '7'], default: String(bays) } } : {}),
  }, { id: 'part-light' })
  const packed = JSON.stringify(v), first = useRef(packed)
  useEffect(() => {
    if (packed === first.current) return
    first.current = ''
    onTime({ place: v.place as SkyTime['place'], month: Number(v.month), day: Math.min(Number(v.day), new Date(2023, Number(v.month), 0).getDate()), hour: Number(v.sundialHour) }); if ('baysShown' in v) onBays?.(Number(v.baysShown))
  }, [packed]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export const metres = (pieds: number) => `${(pieds * PIED).toFixed(2)} m`
