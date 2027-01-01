import { recommend } from '../belfry/guide'
import { BELFRY_DEFAULT, type BelfryDesign } from '../belfry/design'
import { belfryTowers } from '../build/front'
import { CHAPELS_DEFAULT, type ChapelsDesign } from '../chapels/design'
import type { Placement } from '../mosaic/library'
import { DEFAULT, type BayDesign } from '../model/params'
import { SEATING_DEFAULT, type SeatingDesign } from '../seating/design'
import { withStage } from '../structure/church'

/** What is designed, in the same parts that a saved file holds. */
export interface Work { design: BayDesign; belfry: BelfryDesign; chapels: ChapelsDesign; mosaic: Placement[]; seating: SeatingDesign }
/** The stone as it is built: with its bell stage, and with what stands in and under its chapels, and the seats. */
export const built = (w: Work): BayDesign => ({ ...withStage(w.design, w.belfry), chapels: w.chapels, seating: w.seating })
export const towersOf = (w: Work) => belfryTowers(withStage(w.design, w.belfry))
export const begin = (design: BayDesign = DEFAULT): Work => ({ design, chapels: CHAPELS_DEFAULT, seating: SEATING_DEFAULT, belfry: recommend(BELFRY_DEFAULT, belfryTowers(design)), mosaic: [] })
