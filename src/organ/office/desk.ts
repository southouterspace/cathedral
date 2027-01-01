import type { Space } from '../../sound/echo'
import type { Division, DivisionId, OrganDesign } from '../design'
import type { Act } from '../engine'
import type { OrganLayout } from '../layout'
import type { Seat } from '../listen'
import type { Stop } from '../stops'

/** What every page of the drawing office works on, and what it may do. */
export interface Desk {
  o: OrganDesign; l: OrganLayout
  /** The stop and keyboard in hand, and the key being looked at. */
  d: Division; s: Stop; note: number
  pick: (division: DivisionId, stop: string) => void; /** Opens the scales of the stop in hand. */ shape: () => void; setNote: (n: number) => void
  /** Changes the organ, as one step that can be undone. `put` changes it within a step that `mark` began. */
  edit: (o: OrganDesign) => void; put: (o: OrganDesign) => void; mark: () => void
  /** Changes the stop in hand. */
  stop: (p: Partial<Stop>, settle?: boolean) => void
  /** Plays the stop in hand at every C, or whatever it is given. */
  sweep: () => void; perform: (acts: Act[]) => void
  space: Space; seat: Seat; setSeat: (s: Seat) => void; far: number
  /** Stops that are drawn at the console. */
  drawn: string[]
}
