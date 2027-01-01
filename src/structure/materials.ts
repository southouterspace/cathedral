import type { Soil } from '../model/params'

/** density kg/m³; strength: long-term crushing strength of the built masonry (not of a small cube), MPa. */
export const MATERIALS = {
  limestone: { name: 'Limestone', density: 2300, strength: 10, tone: '#e9dfc8' },
  sandstone: { name: 'Sandstone', density: 2250, strength: 9, tone: '#c39a78' },
  brick: { name: 'Brick', density: 1800, strength: 4, tone: '#a4553c' },
  tufa: { name: 'Tufa', density: 1500, strength: 3, tone: '#cbbd9a' },
  granite: { name: 'Granite', density: 2650, strength: 16, tone: '#b3afa9' },
  marble: { name: 'White marble', density: 2700, strength: 10, tone: '#ece6de' },
  oak: { name: 'Oak', density: 700, strength: 9, tone: '#7a5a3a' },
} as const
export type MaterialId = keyof typeof MATERIALS

/** Ultimate bearing capacity, kPa. */
export const SOILS: Record<Soil, { name: string; bearing: number }> = {
  rock: { name: 'Rock', bearing: 4000 },
  gravel: { name: 'Dense gravel', bearing: 1200 },
  sand: { name: 'Sand', bearing: 700 },
  clay: { name: 'Clay', bearing: 350 },
}
