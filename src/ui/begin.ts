import type { BayDesign } from '../model/params'
import type { Section } from './controls'

/** A shape the masons used, offered as a picture. `patch` touches only the controls of its own part. */
export interface Model { name: string; note: string; patch: Partial<BayDesign>; /** Offered only while this is switched on. */ flag?: 'columns' }

const ARCHES = [
  ['Round', 'Half a circle. It pushes hardest and needs the most mass beside it.', 1],
  ['Pointed fifth', 'Each side drawn with four fifths of the width.', 1.48],
  ['Equilateral', 'Each side drawn with the whole width, from the foot of the other.', 1.73],
  ['Lancet', 'Drawn from outside the opening. It climbs most and pushes least.', 2.2],
] as const
const arches = (key: 'arcadeRise' | 'triforiumRise' | 'vaultRise', top = 9): Model[] => ARCHES.filter(a => a[2] <= top).map(([name, note, v]) => ({ name, note, patch: { [key]: v } }))

/** Notes name a church only where the shape there was looked up: see begin.sources.md. */
export const MODELS: Partial<Record<Section, Model[]>> = {
  pier: [
    { name: 'Single column', note: 'A plain round column, as around the ambulatory of Reims.', patch: { pierShafts: 0, pierTop: 100, flutesFoot: 0, flutesTop: 0 } },
    { name: 'Four shafts', note: 'A core with a shaft on each face, as at Chartres and Amiens. The French name is pilier cantonné.', patch: { pierShafts: 4 } },
    { name: 'Eight shafts', note: 'A great core with eight slim shafts, as at Bourges.', patch: { pierShafts: 8 } },
    { name: 'Clustered', note: 'So many shafts that the core all but disappears.', patch: { pierShafts: 16 } },
    { name: 'Fluted', note: 'Twenty flutes and a narrower top. Greek and Roman work, not Gothic.', patch: { pierShafts: 0, pierTop: 84, flutesFoot: 20, flutesTop: 20 }, flag: 'columns' },
    { name: 'Changing', note: 'Eight broad flutes at the foot run out as sixteen narrow ones begin.', patch: { pierShafts: 0, pierTop: 80, flutesFoot: 8, flutesTop: 16 }, flag: 'columns' },
  ],
  arcade: arches('arcadeRise'),
  triforium: [
    { name: 'Pair', note: 'Two wide arches to a bay.', patch: { triforiumArches: 2 } },
    { name: 'Three', note: 'Three arches, in step with a window of three lights.', patch: { triforiumArches: 3 } },
    { name: 'Four', note: 'Four narrower arches, in step with a window of two lights.', patch: { triforiumArches: 4 } },
    { name: 'Six', note: 'A close screen, best under a window of many lights.', patch: { triforiumArches: 6 } },
  ],
  window: [
    { name: 'Single lancet', note: 'One tall light to a bay, as in the aisles of Chartres.', patch: { lights: 1, tracery: 0.75 } },
    { name: 'Pair and rose', note: 'Two lancets under a round window, with heavy stone between, as in the clerestory of Chartres.', patch: { lights: 2, foils: 8, tracery: 1.25 } },
    { name: 'First bar tracery', note: 'The same pair and circle in slender bars, so that the glass runs on between them. Reims did this first.', patch: { lights: 2, foils: 6, tracery: 0.6 } },
    { name: 'Four lights', note: 'The pair halved once more, with a small rose over each half and a great one above.', patch: { lights: 4, foils: 6, tracery: 0.5 } },
  ],
  vault: arches('vaultRise', 1.8),
  waves: [
    { name: 'Straight', note: 'A flat wall, as the period built.', patch: { waveFoot: 0, waveTop: 0, waveCount: 1 } },
    { name: 'Serpentine', note: 'The same wave from foot to top, as in the crinkle-crankle garden walls of Suffolk. Later than High Gothic.', patch: { waveFoot: 2, waveTop: 2, waveCount: 1 } },
    { name: 'Waved head', note: 'Straight on the ground and waved at the top, as at Atlántida in Uruguay, 1960. Each swell is a conoid.', patch: { waveFoot: 0, waveTop: 2, waveCount: 1 } },
    { name: 'Waved foot', note: 'Waved on the ground and straight under the eaves.', patch: { waveFoot: 2, waveTop: 0, waveCount: 1 } },
  ],
  flyer: [
    { name: 'None', note: 'The wall and its buttress must hold the vault by themselves.', patch: { flyerTiers: 0 } },
    { name: 'One', note: 'A single arch, set where the vault pushes.', patch: { flyerTiers: 1 } },
    { name: 'Two', note: 'Two arches, one above the other, as along the nave of Reims.', patch: { flyerTiers: 2 } },
    { name: 'Three', note: 'Two for the vault, and a light one high up against the wind on the roof.', patch: { flyerTiers: 3 } },
  ],
}

export const chosen = (m: Model, d: BayDesign) => Object.entries(m.patch).every(([k, v]) => Math.abs(Number(d[k as keyof BayDesign]) - Number(v)) < 0.011)
