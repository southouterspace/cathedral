import type { MasonryDesign } from './design'

/** What the joints do for the strength of the work, against solid ashlar in fat lime with joints of 10 mm. See sources.md. */
export const LIME = { fat: 1, hydraulic: 1.2, pozzolan: 1.2 } as const
const thin = (mm: number) => (mm < 10 ? 1 + 0.2 * Math.min(1, (10 - mm) / 5) : Math.max(0.7, 1 - 0.015 * (mm - 10)))
/** Strength of a rubble heart in fat lime, MPa. */
export const HEART = 2

export interface Grade { factor: number; /** Share of the thickness that is cut stone. */ stone: number; joints: number; lime: number }
/** `strength` is that of the cut stone in MPa; `thick` is the thickness of the work, left out where every stone goes right through. */
export function gradeOf(m: MasonryDesign | undefined, strength: number, thick?: number, round = false): Grade {
  if (!m) return { factor: 1, stone: 1, joints: 1, lime: 1 }
  const joints = thin(m.joint), lime = LIME[m.lime], laid = joints * lime
  if (m.heart === 'solid' || !thick || thick <= 2 * m.bed + 0.1) return { factor: laid, stone: 1, joints, lime }
  // Egermann's rule for walls of three leaves: the faces give 0.7 of their strength, and the heart, held between them, 1.3.
  const stone = round ? 1 - (1 - (2 * m.bed) / thick) ** 2 : (2 * m.bed) / thick, heart = (HEART * lime) / strength
  return { factor: Math.min(laid, (stone * 0.7 * laid + (1 - stone) * 1.3 * heart) * (m.through === 'yes' ? 1.1 : 1)), stone, joints, lime }
}
/** The same material, as strong as it is when laid so. Without a choice of masonry it comes back untouched, and so does oak, which is lighter than any stone. */
export const graded = <M extends { strength: number; density: number }>(mat: M, m: MasonryDesign | undefined, thick?: number, round = false): M => (m && mat.density > 1000 ? { ...mat, strength: mat.strength * gradeOf(m, mat.strength, thick, round).factor } : mat)
