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
/** A waved wall with every choice of its curve set, so that nothing is left over from the one before. */
const wave = (p: Partial<BayDesign>): Partial<BayDesign> => ({ waveFoot: 0, waveTop: 0, waveCount: 1, waveCountTop: 1, waveSlideFoot: 0, waveSlideTop: 0, waveBreadth: 0, waveBoth: 0, waveRest: 1.5, waveBow: 0, ...p })
/** A dome with every choice made, for the same reason. */
const dome = (p: Partial<BayDesign>): Partial<BayDesign> => ({
  dome: 'yes', domePlan: 'round', domeArches: 16, domeTiers: 1, domeDrum: 16, domeWall: 4, domeWindows: 16, domeWindowShape: 'arched', domeWindowWidth: 0.5, domeWindowRise: 1, domeWindowLights: 1, domeOrder: 'plain',
  domeRise: 1, domeInside: 'smooth', domeRibs: 8, domeRibDepth: 0.5, domeShell: 2, domeShells: 'one', domeOuterRise: 1.1, domeSwell: 0, domeCover: 'lead', domeOuterRibs: 0, domeEye: 0, domeLantern: 0, domePinnacles: 0, domeChain: 'iron', ...p,
})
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
  dome: [
    { name: 'No dome', note: 'The vault of the crossing and the flèche over it, as at Amiens.', patch: { dome: 'no' } },
    { name: 'Lantern tower', note: 'Eight sides, tall windows and a ribbed shell, after the tower of Coutances. The one High Gothic shape among these.', patch: dome({ domePlan: 'eight', domeArches: 16, domeTiers: 2, domeDrum: 34, domeWindowRise: 1.8, domeWindowWidth: 0.62, domeOrder: 'shafts', domeRise: 1.3, domeInside: 'ribs', domeRibDepth: 1, domeShells: 'two', domeOuterRise: 1.5, domeOuterRibs: 8, domePinnacles: 34 }) },
    { name: 'Crown of light', note: 'A low shell on a ring of forty windows, between forty ribs, after Hagia Sophia in Constantinople. Out of period: sixth century.', patch: dome({ domeArches: 0, domeDrum: 12, domeWindows: 40, domeWindowWidth: 0.6, domeRise: 0.9, domeInside: 'ribs', domeRibs: 40, domeRibDepth: 0.4, domeShell: 2.2, domeWall: 3 }) },
    { name: 'Pointed cloister', note: 'Eight sides, two shells, red tile and white ribs, after Brunelleschi’s dome in Florence. Out of period: begun in 1420.', patch: dome({ domePlan: 'eight', domeArches: 0, domeDrum: 18, domeWindows: 8, domeWindowShape: 'round', domeWindowWidth: 0.5, domeOrder: 'pilasters', domeRise: 1.48, domeShells: 'two', domeOuterRise: 1.5, domeCover: 'tile', domeOuterRibs: 8, domeEye: 5, domeLantern: 24 }) },
    { name: 'Umbrella', note: 'Twelve hollow gores with a round window under each, after the Pazzi Chapel in Florence. Out of period: fifteenth century.', patch: dome({ domeArches: 12, domeDrum: 10, domeWindows: 12, domeWindowShape: 'round', domeWindowWidth: 0.55, domeInside: 'gores', domeRibs: 12, domeRibDepth: 0.8, domeCover: 'tile', domeEye: 4, domeLantern: 12 }) },
    { name: 'Great drum', note: 'Sixteen windows between paired columns, sixteen ribs and a tall lantern, after Saint Peter’s in Rome. Out of period: sixteenth century.', patch: dome({ domeArches: 16, domeDrum: 26, domeWindowWidth: 0.42, domeOrder: 'columns', domeRise: 1.2, domeInside: 'ribs', domeRibs: 16, domeRibDepth: 0.6, domeShells: 'two', domeOuterRise: 1.35, domeOuterRibs: 16, domeEye: 5, domeLantern: 26 }) },
    { name: 'Star of arches', note: 'Eight arches cross each other and leave a star of light, after Guarini’s San Lorenzo in Turin. Out of period: seventeenth century.', patch: dome({ domePlan: 'eight', domeDrum: 24, domeWindows: 8, domeWindowWidth: 0.55, domeRise: 1.1, domeInside: 'star', domeRibDepth: 1.2, domeEye: 7, domeLantern: 26, domeOrder: 'pilasters' }) },
    { name: 'Bulb', note: 'An outer shell of timber and lead that swells past its drum and runs up to a point, as on churches of Russia and Bavaria. Outside the building tradition of this church.', patch: dome({ domeArches: 16, domeDrum: 30, domeWindows: 8, domeWindowWidth: 0.35, domeShells: 'two', domeOuterRise: 2.4, domeSwell: 22 }) },
  ],
  waves: [
    { name: 'Straight', note: 'A flat wall, as the period built.', patch: wave({}) },
    { name: 'Serpentine', note: 'The same wave from foot to top, as in the crinkle-crankle garden walls of Suffolk. Later than High Gothic.', patch: wave({ waveFoot: 2, waveTop: 2 }) },
    { name: 'Waved head', note: 'Straight on the ground and waved at the top, as at Atlántida in Uruguay, 1960. Each swell is a conoid.', patch: wave({ waveTop: 2 }) },
    { name: 'Waved foot', note: 'Waved on the ground and straight under the eaves.', patch: wave({ waveFoot: 2 }) },
    { name: 'Out and in', note: 'The wall swells out, then in, and crosses its own line between.', patch: wave({ waveFoot: 1.5, waveTop: 1.5, waveBoth: 100 }) },
    { name: 'One into two', note: 'One broad swell on the ground parts into two under the eaves.', patch: wave({ waveFoot: 2, waveTop: 1.5, waveCountTop: 2 }) },
    { name: 'Swept', note: 'The crest leans along the wall as it rises, towards the crossing on the ground and away from it above.', patch: wave({ waveFoot: 1.5, waveTop: 1.5, waveSlideFoot: -70, waveSlideTop: 70 }) },
    { name: 'Ribbed', note: 'Three narrow crests with flat wall between them.', patch: wave({ waveFoot: 1, waveTop: 1, waveCount: 3, waveCountTop: 3, waveBreadth: -60 }) },
  ],
  flyer: [
    { name: 'None', note: 'The wall and its buttress must hold the vault by themselves.', patch: { flyerTiers: 0 } },
    { name: 'One', note: 'A single arch, set where the vault pushes.', patch: { flyerTiers: 1 } },
    { name: 'Two', note: 'Two arches, one above the other, as along the nave of Reims.', patch: { flyerTiers: 2 } },
    { name: 'Three', note: 'Two for the vault, and a light one high up against the wind on the roof.', patch: { flyerTiers: 3 } },
  ],
}

export const chosen = (m: Model, d: BayDesign) => Object.entries(m.patch).every(([k, v]) => (typeof v === 'string' ? d[k as keyof BayDesign] === v : Math.abs(Number(d[k as keyof BayDesign]) - Number(v)) < 0.011))
