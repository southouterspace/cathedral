import { useCallback, useMemo, useRef, useState } from 'react'
import type { LandDesign } from './design'

const KEEP = 60, PAUSE = 900
/** The land with its past, so that every stroke can be taken back. One pull of a slider counts as one change. */
export function useLand(first: LandDesign) {
  const [s, set] = useState({ past: [] as LandDesign[], now: first, next: [] as LandDesign[] }), [revision, setRevision] = useState(0), last = useRef({ what: '', at: 0 })
  const change = useCallback((p: Partial<LandDesign>, what = '') => {
    const t = performance.now(), same = !!what && last.current.what === what && t - last.current.at < PAUSE; last.current = { what, at: t }
    set(({ past, now, next }) => { const land = { ...now, ...p }; return (Object.keys(land) as (keyof LandDesign)[]).every(k => land[k] === now[k]) ? { past, now, next } : { past: same ? past : [...past.slice(1 - KEEP), now], now: land, next: [] } })
  }, [])
  const undo = useCallback(() => { last.current.what = ''; set(x => (x.past.length ? { past: x.past.slice(0, -1), now: x.past.at(-1)!, next: [x.now, ...x.next] } : x)); setRevision(r => r + 1) }, [])
  const redo = useCallback(() => { last.current.what = ''; set(x => (x.next.length ? { past: [...x.past, x.now], now: x.next[0], next: x.next.slice(1) } : x)); setRevision(r => r + 1) }, [])
  return useMemo(() => ({ land: s.now, change, undo: s.past.length ? undo : undefined, redo: s.next.length ? redo : undefined, revision }), [s, change, undo, redo, revision])
}
