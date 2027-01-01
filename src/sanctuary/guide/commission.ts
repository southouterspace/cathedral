import type { BayDesign } from '../../model/params'
import { SCHEMES, type SanctuaryDesign, type Scheme } from '../design'

/** What somebody who is no liturgist can say about the altar they want. */
export interface Wish { age: 'gothic' | 'trent' | 'missal'; body: 'saints' | 'cloth' | 'columns'; honour: 'curtains' | 'canopy' | 'picture' | 'light'; kept: SanctuaryDesign['sacrament']; colour: SanctuaryDesign['colour']; people: 'far' | 'altar' | 'rail' }
export const WISH: Wish = { age: 'gothic', body: 'saints', honour: 'curtains', kept: 'hung', colour: 'white', people: 'far' }

/** Turns the answers into every measure of a sanctuary. */
export function commission(w: Wish, church: BayDesign): { design: SanctuaryDesign; church: Scheme['church'] } {
  const base = SCHEMES.find(s => s.id === (w.age === 'gothic' ? 'period' : w.age))!, s: SanctuaryDesign = { ...base.design, colour: w.colour, sacrament: w.kept, people: w.people === 'altar' ? 'yes' : 'no', rail: w.people === 'rail' ? 'stone' : 'none' }, { altarCandles } = base.church
  Object.assign(s, w.body === 'columns' ? { form: 'columns', front: 'bare', relics: 'seen', slab: 0.18 } : w.body === 'cloth' ? { form: 'block', front: 'cloth' } : { form: 'arches', front: 'bare' })
  Object.assign(s, w.honour === 'curtains' ? { over: 'curtains', behind: 'none' } : w.honour === 'canopy' ? { over: 'ciborium', overHigh: 5.4, behind: 'none', wide: Math.min(s.wide, 2.6), beside: 0.9 } : w.honour === 'picture' ? { over: 'none', behind: 'winged', backHigh: 2.8 } : { over: 'none', behind: 'none' })
  // A picture that stands where the cross and the pyx would be asks for a smaller cross, and another place for the pyx would be asked by the check.
  if (w.honour === 'picture') Object.assign(s, { cross: 'altar', crossHigh: 0.8, relics: s.relics === 'raised' ? 'sealed' : s.relics })
  else if (w.age === 'trent') Object.assign(s, { crossHigh: 1.2 })
  s.towerHigh = Math.min(s.towerHigh, Math.max(4, church.naveSpan * 0.75)); s.lamps = 1
  return { design: s, church: { altarSteps: 3, altarCandles } }
}
