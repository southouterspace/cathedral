import { useDialKit } from 'dialkit'
import { useEffect, useRef } from 'react'
import { PIED } from '../model/params'
import type { SkyTime } from '../view/sun'
import { PLACES } from '../view/sun'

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
