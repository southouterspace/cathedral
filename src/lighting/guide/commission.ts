import { isOutside, LIGHTING_DEFAULT, SCHEMES, type LightingDesign } from '../design'

export interface Wish { first: 'both' | 'hidden' | 'lanterns'; hung: 'lantern' | 'crown' | 'candles'; warm: '2400' | '2700' | '3000'; vault: 'shadow' | 'soft' | 'bright'; outside: 'dark' | 'doors' | 'whole'; near: LightingDesign['zone'] }
export const WISH: Wish = { first: 'both', hung: 'lantern', warm: '3000', vault: 'soft', outside: 'whole', near: 'E3' }
const VAULT = { shadow: 0.35, soft: 1, bright: 1.5 }, FEW = new Set(['portals', 'path', 'spires', 'belfry'])
/** Turns six plain answers into a whole scheme, with its groups and all its scenes. */
export function commission(w: Wish): LightingDesign {
  const x = (SCHEMES.find(s => s.id === w.first) ?? SCHEMES[0]).make(), K = Number(w.warm)
  const groups = x.groups.map(q => {
    const hung = q.station === 'lanterns' || q.station === 'aisleLanterns'
    return { ...q, ...(hung && w.first !== 'hidden' ? { fixture: w.hung } : {}), kelvin: q.station === 'belfry' ? Math.min(2200, K) : hung ? Math.min(2700, K) : K, on: isOutside(q.station) ? w.outside === 'whole' || (w.outside === 'doors' && FEW.has(q.station)) : q.station === 'vault' || q.station === 'crossing' ? w.vault !== 'shadow' || w.first !== 'lanterns' : q.on }
  })
  const k = VAULT[w.vault], HIGH = ['vault', 'crossing', 'apse', 'aisles']
  return { ...x, groups, zone: w.near, scenes: x.scenes.map(s => ({ ...s, levels: Object.fromEntries(Object.entries(s.levels).map(([g, v]) => [g, HIGH.includes(g) ? Math.min(1, Math.round(v * k * 100) / 100) : v])) })) }
}
export const startScene = LIGHTING_DEFAULT.scene
