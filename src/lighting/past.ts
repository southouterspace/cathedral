import type { LightingDesign } from './design'

/** What the lighting was before each change, for Undo. It outlives the panel, and another church clears it. */
export const past: LightingDesign[] = []
export function keepPast(was: LightingDesign, now: LightingDesign) { if (past[past.length - 1] !== was) past.push(was); if (past.length > 60) past.shift(); return now }
export const forget = () => { past.length = 0 }
