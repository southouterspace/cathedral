import { flag } from '../flags'
import { FINISHES, FINISH_NAMES } from '../model/finishes'
import type { BayDesign } from '../model/params'
import { CROSSES, CRUCIFIED } from '../model/crucified'
import type { Part } from '../build/pieces'

export type Section = 'bay' | 'within' | 'pier' | 'arcade' | 'triforium' | 'window' | 'vault' | 'flyer' | 'buttress' | 'ground' | 'light' | 'plan' | 'west' | 'towers' | 'belfry' | 'organ' | 'heights' | 'chapels' | 'rose' | 'crossing' | 'carving' | 'saints' | 'mosaic' | 'furnish' | 'land' | 'masonry' | 'seating' | 'sanctuary' | 'lighting' | 'waves' | 'labyrinth' | 'dome'
export type Control =
  | { key: keyof BayDesign; label: string; kind: 'length'; range: [number, number, number]; /** Later than High Gothic at any size but 0. */ later?: true }
  | { key: keyof BayDesign; label: string; kind: 'number'; range: [number, number, number]; unit?: string; typed?: boolean; /** No builder's custom sets its range. */ free?: boolean }
  | { key: keyof BayDesign; label: string; kind: 'count'; range: [number, number]; free?: boolean; later?: true }
  | { key: keyof BayDesign; label: string; kind: 'choice'; options: { value: string; label: string }[] }

const yes = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]
const stones = [{ value: 'limestone', label: 'Limestone' }, { value: 'sandstone', label: 'Sandstone' }, { value: 'brick', label: 'Brick' }, { value: 'granite', label: 'Granite' }, { value: 'marble', label: 'White marble' }, { value: 'oak', label: 'Oak' }]

/** What may stand unseen inside a part. The face is stone or wood either way. */
const cores = [{ value: 'solid', label: 'Solid, as the period built' }, { value: 'concrete', label: 'Precast concrete and bars' }, { value: 'steel', label: 'Steel' }, { value: 'tendons', label: 'Stone held by tendons' }], cast = cores.filter(c => c.value !== 'steel')

/** Slider spans follow what High Gothic builders did, c. 1190 to 1350. Typed values may go past them. */
export interface SectionDef { id: Section; name: string; note: string; group: string; church?: boolean; controls: Control[] }
export const SECTIONS: SectionDef[] = [
  {
    id: 'plan', group: 'The whole', church: true, name: 'Plan', note: 'The cross on the ground, counted in bays from the crossing outwards.', controls: [
      { key: 'naveBays', label: 'Nave bays', kind: 'count', range: [3, 12] }, { key: 'choirBays', label: 'Choir bays', kind: 'count', range: [1, 7] },
      { key: 'transeptBays', label: 'Transept bays', kind: 'count', range: [0, 5] }, { key: 'apseSides', label: 'Sides of the apse', kind: 'count', range: [5, 11] },
      { key: 'chapelDepth', label: 'Chapel depth', kind: 'number', range: [0, 2, 0.05] },
    ],
  },
  {
    id: 'bay', group: 'The whole', name: 'Height and spans', note: 'The figure that rules every height, and the spans it is drawn from.', controls: [
      { key: 'scheme', label: 'Ruled by', kind: 'choice', options: [{ value: 'quadratum', label: 'The square' }, { value: 'triangulum', label: 'The triangle' }, { value: 'free', label: 'My own height' }] },
      { key: 'naveSpan', label: 'Nave span', kind: 'length', range: [30, 54, 0.5] }, { key: 'aisleSpan', label: 'Aisle span', kind: 'length', range: [14, 30, 0.5] },
      { key: 'bayLength', label: 'Bay length', kind: 'length', range: [14, 32, 0.5] }, { key: 'vaultHeight', label: 'Vault height', kind: 'length', range: [60, 150, 1] },
      { key: 'arcadeShare', label: 'Arcade share', kind: 'number', range: [0.28, 0.5, 0.01] }, { key: 'triforiumShare', label: 'Triforium share', kind: 'number', range: [0.06, 0.2, 0.01] },
      // Moving these moves the storeys too, so they are dragged in the drawing or typed, not dialled.
      { key: 'figureLow', label: 'Lower line', kind: 'number', range: [0.15, 0.4, 0.01], typed: true }, { key: 'figureMid', label: 'Middle line', kind: 'number', range: [0.33, 0.67, 0.01], typed: true },
      { key: 'figureHigh', label: 'Upper line', kind: 'number', range: [0.6, 0.85, 0.01], typed: true },
    ],
  },
  {
    id: 'within', group: 'The whole', name: 'Within the stone', note: 'Building science out of sight. Every face stays stone or wood; only the heart of each part changes.', controls: [
      { key: 'roofFrame', label: 'Roof frame', kind: 'choice', options: [{ value: 'oak', label: 'Oak' }, { value: 'glulam', label: 'Laminated timber, tied' }, { value: 'steel', label: 'Steel, tied' }] },
      { key: 'foundation', label: 'Foundations', kind: 'choice', options: [{ value: 'footings', label: 'Stone footings' }, { value: 'piles', label: 'Piles under a slab' }, { value: 'isolated', label: 'Piles and bearings' }] },
      { key: 'facing', label: 'Stone round a core', kind: 'length', range: [0.2, 1.5, 0.05] }, { key: 'rebar', label: 'Steel in the concrete', kind: 'number', range: [0.5, 4, 0.25], unit: '%' },
      { key: 'squeeze', label: 'Squeeze of the tendons', kind: 'number', range: [0.5, 4, 0.25], unit: 'MPa' }, { key: 'hiddenSteel', label: 'Hidden steel', kind: 'choice', options: [{ value: 'ordinary', label: 'Ordinary' }, { value: 'stainless', label: 'Stainless' }] },
      { key: 'roofGuard', label: 'Roof space', kind: 'choice', options: [{ value: 'none', label: 'Open from end to end' }, { value: 'divided', label: 'Fire walls and mist' }] }, { key: 'moveJoints', label: 'Joints for movement', kind: 'choice', options: [{ value: 'none', label: 'None' }, { value: 'hidden', label: 'Hidden' }] },
      { key: 'quake', label: 'Earthquake to bear', kind: 'number', range: [0, 50, 5], unit: '% g' }, { key: 'fireFor', label: 'Fire to bear', kind: 'number', range: [0, 240, 30], unit: 'min' }, { key: 'lasts', label: 'Years to last', kind: 'number', range: [0, 1000, 50] },
    ],
  },
  {
    id: 'pier', group: 'Inside', name: 'Piers', note: 'The core and the shafts that rise from it.', controls: [
      { key: 'pierDiameter', label: 'Core diameter', kind: 'length', range: [3, 8, 0.1] }, { key: 'pierTop', label: 'Width at the top', kind: 'number', range: [50, 130, 1], unit: '% of the foot', free: true },
      { key: 'flutesFoot', label: 'Flutes at the foot', kind: 'count', range: [0, 32], free: true }, { key: 'flutesTop', label: 'Flutes at the top', kind: 'count', range: [0, 32], free: true }, { key: 'fluteDepth', label: 'Flute depth', kind: 'number', range: [0.1, 1, 0.05], free: true }, { key: 'pierShafts', label: 'Shafts', kind: 'count', range: [0, 16] },
      { key: 'shaftDiameter', label: 'Shaft diameter', kind: 'length', range: [0.5, 2, 0.05] }, { key: 'pierStone', label: 'Material', kind: 'choice', options: stones }, { key: 'pierCore', label: 'Inside', kind: 'choice', options: cores },
    ],
  },
  {
    id: 'arcade', group: 'Inside', name: 'Arcade and wall', note: 'The great arches and the wall above them.', controls: [
      { key: 'arcadeRise', label: 'Arch sharpness', kind: 'number', range: [1, 2.4, 0.01] }, { key: 'mouldings', label: 'Orders', kind: 'count', range: [1, 4] },
      { key: 'wallThickness', label: 'Wall thickness', kind: 'length', range: [2.5, 8, 0.1] },
    ],
  },
  {
    id: 'triforium', group: 'Inside', name: 'Triforium', note: 'The gallery between arcade and windows.', controls: [
      { key: 'triforiumArches', label: 'Arches', kind: 'count', range: [1, 8] }, { key: 'triforiumRise', label: 'Arch sharpness', kind: 'number', range: [1, 2.4, 0.01] },
    ],
  },
  {
    id: 'window', group: 'Inside', name: 'Windows', note: 'Tracery and glass, in the clerestory and the aisle.', controls: [
      { key: 'lights', label: 'Lights', kind: 'count', range: [1, 8] }, { key: 'foils', label: 'Foils', kind: 'count', range: [3, 12] },
      { key: 'windowWidth', label: 'Width of bay', kind: 'number', range: [0.35, 0.92, 0.01] }, { key: 'windowRise', label: 'Arch sharpness', kind: 'number', range: [1, 2.4, 0.01] },
      { key: 'tracery', label: 'Bar weight', kind: 'number', range: [0.2, 1.4, 0.01] },
      { key: 'glass', label: 'Glass', kind: 'choice', options: [{ value: 'cobalt', label: 'Cobalt and ruby' }, { value: 'ruby', label: 'Ruby and gold' }, { value: 'grisaille', label: 'Grisaille' }] },
    ],
  },
  {
    id: 'vault', group: 'Inside', name: 'High vault', note: 'Four webs on crossed ribs.', controls: [
      { key: 'vaultRise', label: 'Arch sharpness', kind: 'number', range: [1, 1.9, 0.01] }, { key: 'webThickness', label: 'Web thickness', kind: 'length', range: [0.4, 1.8, 0.05] },
      { key: 'ribDepth', label: 'Rib depth', kind: 'length', range: [0.6, 2.2, 0.05] },
      { key: 'vaultStone', label: 'Material', kind: 'choice', options: [...stones.slice(0, 3), { value: 'tufa', label: 'Tufa' }] }, { key: 'vaultCore', label: 'Inside', kind: 'choice', options: cast },
    ],
  },
  {
    id: 'flyer', group: 'Outside', name: 'Flying buttresses', note: 'The arches that carry the push across the aisle.', controls: [
      { key: 'flyerTiers', label: 'Tiers', kind: 'count', range: [0, 3] }, { key: 'flyerDepth', label: 'Depth', kind: 'length', range: [1.5, 6, 0.1] },
      { key: 'flyerWidth', label: 'Width', kind: 'length', range: [1.5, 6, 0.1] }, { key: 'flyerSlope', label: 'Slope', kind: 'number', range: [20, 55, 1], unit: '°' },
      { key: 'flyerReach', label: 'Height on the wall', kind: 'number', range: [0.3, 1, 0.01] },
      { key: 'flyerCore', label: 'Inside', kind: 'choice', options: [...cast, { value: 'ornament', label: 'Ornament, carries nothing' }] },
    ],
  },
  {
    id: 'buttress', group: 'Outside', name: 'Buttresses', note: 'The mass that turns the push into the ground.', controls: [
      { key: 'buttressDepth', label: 'Depth', kind: 'length', range: [6, 26, 0.5] }, { key: 'buttressWidth', label: 'Width', kind: 'length', range: [3, 10, 0.1] },
      { key: 'pinnacleHeight', label: 'Pinnacle', kind: 'length', range: [0, 36, 0.5] }, { key: 'buttressStone', label: 'Material', kind: 'choice', options: stones }, { key: 'buttressCore', label: 'Inside', kind: 'choice', options: cast },
    ],
  },
  {
    id: 'waves', group: 'Outside', name: 'Waved walls', note: 'Outer walls of the aisles that swell between their buttresses, by one measure at the foot and another at the top.', controls: [
      { key: 'waveFoot', label: 'Wave at the foot', kind: 'length', range: [-2, 4, 0.1], later: true }, { key: 'waveTop', label: 'Wave at the top', kind: 'length', range: [-2, 4, 0.1], later: true },
      { key: 'waveCount', label: 'Waves at the foot', kind: 'count', range: [1, 4], later: true }, { key: 'waveCountTop', label: 'Waves at the top', kind: 'count', range: [1, 4], later: true },
      { key: 'waveSlideFoot', label: 'Slide of the foot', kind: 'number', range: [-100, 100, 1], unit: '%', free: true }, { key: 'waveSlideTop', label: 'Slide of the top', kind: 'number', range: [-100, 100, 1], unit: '%', free: true },
      { key: 'waveBreadth', label: 'Breadth of crests', kind: 'number', range: [-100, 100, 1], unit: '%', free: true }, { key: 'waveBoth', label: 'Out and in by turns', kind: 'number', range: [0, 100, 1], unit: '%', free: true },
      { key: 'waveRest', label: 'Straight at buttresses', kind: 'length', range: [0, 6, 0.1], later: true }, { key: 'waveBow', label: 'Bow of the uprights', kind: 'length', range: [-2, 2, 0.1], later: true },
      { key: 'waveCore', label: 'Inside', kind: 'choice', options: cast.filter(c => c.value !== 'concrete') },
    ],
  },
  {
    id: 'west', group: 'Outside', church: true, name: 'Portals and kings', note: 'The doors of the west front and the arms, and the row of kings above.', controls: [
      { key: 'portalDepth', label: 'Portal depth', kind: 'length', range: [2, 18, 0.5] }, { key: 'portalOrders', label: 'Orders', kind: 'count', range: [2, 8] },
      { key: 'portalGable', label: 'Gable height', kind: 'number', range: [0, 1.8, 0.05] }, { key: 'kings', label: 'Kings in the gallery', kind: 'count', range: [0, 28] },
    ],
  },
  {
    id: 'rose', group: 'Outside', church: true, name: 'Rose windows', note: 'The great wheels in the west and in both arms.', controls: [
      { key: 'roseSize', label: 'Size', kind: 'number', range: [0.4, 1, 0.01] }, { key: 'rosePetals', label: 'Petals', kind: 'count', range: [6, 24] }, { key: 'roseRings', label: 'Rings', kind: 'count', range: [0, 2] },
    ],
  },
  {
    id: 'towers', group: 'Outside', church: true, name: 'Towers and spires', note: 'The pair in the west, from the ground to the cross.', controls: [
      { key: 'towerHeight', label: 'Tower height', kind: 'length', range: [120, 270, 1] }, { key: 'towerWall', label: 'Tower wall thickness', kind: 'length', range: [2.5, 9, 0.1] }, { key: 'belfryLights', label: 'Belfry openings', kind: 'count', range: [1, 4] },
      { key: 'spireHeight', label: 'Spire height', kind: 'length', range: [0, 260, 1] }, { key: 'towerCore', label: 'Inside', kind: 'choice', options: cores },
    ],
  },
  { id: 'heights', group: 'Outside', church: true, name: 'Ways up', note: 'Stairs hidden in the stone, and every way they lead to: along the walls, over the vaults and up the towers.', controls: [] },
  { id: 'belfry', group: 'Outside', church: true, name: 'Belfry', note: 'The bells, the oak frame they hang in, and the louvres.', controls: [] },
  {
    id: 'crossing', group: 'Outside', church: true, name: 'Crossing and flèche', note: 'Four great piers, and a needle of oak and lead over the roofs.', controls: [
      { key: 'crossingPier', label: 'Pier size', kind: 'number', range: [1, 2.2, 0.05] }, { key: 'flecheHeight', label: 'Flèche height', kind: 'length', range: [0, 180, 1] },
    ],
  },
  {
    id: 'dome', group: 'Outside', church: true, name: 'Dome', note: 'A dome over the crossing, from the four great arches to the lantern, in place of the vault and the flèche.', controls: [
      { key: 'dome', label: 'Dome over the crossing', kind: 'choice', options: yes },
      { key: 'domePlan', label: 'Plan', kind: 'choice', options: [{ value: 'round', label: 'Round' }, { value: 'eight', label: 'Eight sides' }, { value: 'twelve', label: 'Twelve sides' }, { value: 'sixteen', label: 'Sixteen sides' }] },
      { key: 'domeRise', label: 'Curve inside', kind: 'number', range: [0.5, 2.2, 0.01], free: true }, { key: 'domeShell', label: 'Shell thickness', kind: 'length', range: [0.8, 6, 0.1] },
      { key: 'domeInside', label: 'Inner face', kind: 'choice', options: [{ value: 'smooth', label: 'Smooth' }, { value: 'ribs', label: 'Ribs' }, { value: 'gores', label: 'Hollow gores' }, { value: 'coffers', label: 'Coffers' }, { value: 'star', label: 'Star of arches' }] },
      { key: 'domeRibs', label: 'Ribs, gores or coffers', kind: 'count', range: [4, 40], free: true }, { key: 'domeRibDepth', label: 'Depth of the relief', kind: 'length', range: [0.2, 3, 0.05] }, { key: 'domeEye', label: 'Eye at the top', kind: 'length', range: [0, 14, 0.5] },
      { key: 'domeShells', label: 'Shells', kind: 'choice', options: [{ value: 'one', label: 'One' }, { value: 'two', label: 'Two, one over the other' }] }, { key: 'domeOuterRise', label: 'Curve outside', kind: 'number', range: [0.7, 3, 0.01], free: true }, { key: 'domeSwell', label: 'Swell of the bulb', kind: 'number', range: [0, 40, 1], unit: '%', free: true },
      { key: 'domeCover', label: 'Covering', kind: 'choice', options: [{ value: 'lead', label: 'Lead' }, { value: 'tile', label: 'Red tile' }, { value: 'stone', label: 'Stone' }] }, { key: 'domeOuterRibs', label: 'Ribs outside', kind: 'count', range: [0, 32], free: true },
      { key: 'domeDrum', label: 'Drum height', kind: 'length', range: [4, 60, 0.5] }, { key: 'domeWall', label: 'Drum thickness', kind: 'length', range: [2, 8, 0.1] }, { key: 'domeOrder', label: 'Between the windows', kind: 'choice', options: [{ value: 'plain', label: 'Plain wall' }, { value: 'shafts', label: 'Shafts' }, { value: 'columns', label: 'Pairs of columns' }, { value: 'pilasters', label: 'Pilasters' }] },
      { key: 'domeWindows', label: 'Windows', kind: 'count', range: [0, 40], free: true }, { key: 'domeWindowShape', label: 'Shape of the windows', kind: 'choice', options: [{ value: 'arched', label: 'Arched' }, { value: 'round', label: 'Round' }] }, { key: 'domeWindowWidth', label: 'Window width', kind: 'number', range: [0.2, 0.9, 0.01] },
      { key: 'domeWindowRise', label: 'Window arch', kind: 'number', range: [1, 2.4, 0.01] }, { key: 'domeWindowLights', label: 'Lights in a window', kind: 'count', range: [1, 3] },
      { key: 'domeArches', label: 'Arches under the drum', kind: 'count', range: [0, 48], free: true }, { key: 'domeTiers', label: 'Rows of them', kind: 'count', range: [1, 4], free: true },
      { key: 'domeLantern', label: 'Lantern height', kind: 'length', range: [0, 60, 0.5] }, { key: 'domePinnacles', label: 'Corner spirelets', kind: 'length', range: [0, 50, 0.5] },
      { key: 'domeChain', label: 'Chain round its foot', kind: 'choice', options: [{ value: 'none', label: 'None' }, { value: 'oak', label: 'Oak' }, { value: 'iron', label: 'Iron' }, { value: 'steel', label: 'Stainless steel' }] },
    ],
  },
  {
    id: 'carving', group: 'The carver', name: 'Leaves and mouldings', note: 'What the chisel does wherever a shaft, a rib or a string runs.', controls: [
      { key: 'capitalSize', label: 'Capital height', kind: 'number', range: [0.5, 1.8, 0.05] }, { key: 'leafRows', label: 'Rows of leaves', kind: 'count', range: [0, 4] }, { key: 'leafCount', label: 'Leaves in a row', kind: 'count', range: [6, 28] },
      { key: 'leafCurl', label: 'Curl of the leaf', kind: 'number', range: [0, 2, 0.05] }, { key: 'baseSize', label: 'Base height', kind: 'number', range: [0.4, 2, 0.05] }, { key: 'ringSize', label: 'Shaft rings', kind: 'number', range: [0, 2, 0.05] },
      { key: 'stringSize', label: 'String courses', kind: 'number', range: [0, 2, 0.05] }, { key: 'ribShape', label: 'Rib profile', kind: 'choice', options: [{ value: 'roll', label: 'Roll' }, { value: 'keel', label: 'Keel' }, { value: 'chamfer', label: 'Chamfer' }] },
      { key: 'barRoll', label: 'Tracery roll', kind: 'number', range: [0, 2, 0.05] }, { key: 'crockets', label: 'Crockets', kind: 'number', range: [0, 2, 0.05] },
    ],
  },
  { id: 'masonry', group: 'The carver', name: 'Stonework', note: 'How every stone is cut, laid and jointed.', controls: [] },
  { id: 'lighting', group: 'The carver', church: true, name: 'Lighting', note: 'Lights for the vaults, the people, the altar and the night.', controls: [] },
  { id: 'organ', group: 'The carver', church: true, name: 'Organ', note: 'Its case, its stops, its wind and its voice.', controls: [] },
  {
    id: 'saints', group: 'The carver', church: true, name: 'Saints', note: 'Statues in the portals, beside the Cross and over the chapel altars. Click one in the building to choose who stands there.', controls: [
      { key: 'statueStone', label: 'Portals', kind: 'choice', options: FINISHES.map(f => ({ value: f, label: FINISH_NAMES[f] })) }, { key: 'statueInside', label: 'Within', kind: 'choice', options: FINISHES.map(f => ({ value: f, label: FINISH_NAMES[f] })) },
      { key: 'statueAge', label: 'Weathering', kind: 'number', range: [0, 1, 0.05] },
    ],
  },
  { id: 'mosaic', group: 'The carver', name: 'Mosaic', note: 'Gold and glass on the vaults, walls and floors.', controls: [] },
  { id: 'sanctuary', group: 'The carver', church: true, name: 'Altar and sanctuary', note: 'The altar, what stands over it and round it, and where the Blessed Sacrament is kept.', controls: [] },
  { id: 'seating', group: 'The carver', church: true, name: 'Seating', note: 'Where the people, the singers and the clergy sit, and how many the church holds.', controls: [] },
  { id: 'chapels', group: 'The carver', church: true, name: 'Chapels and niches', note: 'Saints on the walls, the basin and the cupboard beside each altar, and tombs.', controls: [] },
  {
    id: 'furnish', group: 'The carver', church: true, name: 'Furnishing', note: 'What the liturgy needs, set where the thirteenth century set it.', controls: [
      { key: 'choirScreen', label: 'Choir screen', kind: 'choice', options: [{ value: 'rood', label: 'Rood beam' }, { value: 'screen', label: 'Stone screen' }, { value: 'open', label: 'Open' }] },
      { key: 'corpus', label: 'Figure of Christ', kind: 'choice', options: CRUCIFIED.map(c => ({ value: c.id, label: c.short })) }, { key: 'cross', label: 'The Cross', kind: 'choice', options: CROSSES.map(c => ({ value: c.id, label: c.short })) },
      { key: 'altarSteps', label: 'Altar steps', kind: 'count', range: [1, 7] }, { key: 'altarCandles', label: 'Altar candles', kind: 'count', range: [2, 7] }, { key: 'stalls', label: 'Choir stalls', kind: 'choice', options: yes },
      { key: 'corona', label: 'Lights of the corona', kind: 'count', range: [0, 48] }, { key: 'floorPattern', label: 'Floor', kind: 'choice', options: [{ value: 'plain', label: 'Plain flags' }, { value: 'chequer', label: 'Chequer' }, { value: 'cosmati', label: 'Cosmati rounds' }] },
      { key: 'labyrinth', label: 'Labyrinth', kind: 'choice', options: yes }, { key: 'crosses', label: 'Consecration crosses', kind: 'choice', options: yes },
    ],
  },
  { id: 'labyrinth', group: 'The carver', church: true, name: 'Labyrinth', note: 'One way in the floor of the nave, turning back again and again until it comes to the middle.', controls: [] },
  { id: 'land', group: 'The place', church: true, name: 'Shape of the land', note: 'How the ground lies, and the tools that shape it.', controls: [] },
  {
    id: 'ground', group: 'The place', name: 'Ground and wind', note: 'What it stands on and what blows against it.', controls: [
      { key: 'soil', label: 'Soil', kind: 'choice', options: [{ value: 'rock', label: 'Rock' }, { value: 'gravel', label: 'Dense gravel' }, { value: 'sand', label: 'Sand' }, { value: 'clay', label: 'Clay' }] },
      { key: 'footingSpread', label: 'Footing spread', kind: 'number', range: [1, 3, 0.05] }, { key: 'wind', label: 'Storm wind', kind: 'number', range: [40, 200, 5], unit: 'km/h' },
    ],
  },
  { id: 'light', group: 'The place', name: 'Sun and season', note: 'The church is oriented, with its altar to the east.', controls: [] },
]

export const sectionOf: Record<Part, Section> = { pier: 'pier', arcade: 'arcade', triforium: 'triforium', window: 'window', wall: 'arcade', vault: 'vault', flyer: 'flyer', buttress: 'buttress', roof: 'bay', floor: 'ground', aisle: 'bay', tower: 'towers', portal: 'west', rose: 'rose', crossing: 'crossing', chapel: 'plan', fitting: 'furnish', spire: 'towers', figure: 'west', stair: 'heights', crypt: 'chapels', seat: 'seating', altar: 'sanctuary', dome: 'dome' }
export const partOf: Partial<Record<Section, Part>> = { heights: 'stair', chapels: 'chapel', waves: 'aisle', seating: 'seat', sanctuary: 'altar', pier: 'pier', arcade: 'arcade', triforium: 'triforium', window: 'window', vault: 'vault', flyer: 'flyer', buttress: 'buttress', ground: 'floor', west: 'portal', rose: 'rose', towers: 'tower', belfry: 'tower', crossing: 'crossing', dome: 'dome', furnish: 'fitting' }

const SHOWS: Partial<Record<Section, { parts: Part[]; keys: (keyof BayDesign)[] }>> = {
  bay: { parts: [], keys: ['naveSpan', 'aisleSpan', 'vaultHeight'] }, pier: { parts: ['pier'], keys: [] }, arcade: { parts: ['arcade', 'wall'], keys: [] }, triforium: { parts: ['triforium'], keys: ['triforiumArches'] },
  window: { parts: ['window'], keys: ['lights', 'foils'] }, vault: { parts: ['vault'], keys: ['vaultRise'] }, flyer: { parts: ['flyer'], keys: ['flyerTiers'] }, buttress: { parts: ['buttress'], keys: ['buttressDepth'] }, ground: { parts: ['floor'], keys: ['footingSpread'] },
  plan: { parts: ['chapel'], keys: ['naveBays', 'choirBays', 'transeptBays', 'apseSides'] }, west: { parts: ['portal', 'figure'], keys: [] }, rose: { parts: ['rose'], keys: [] }, towers: { parts: ['tower', 'spire'], keys: [] }, belfry: { parts: ['tower'], keys: [] },
  crossing: { parts: ['crossing'], keys: ['flecheHeight'] }, dome: { parts: ['dome'], keys: ['dome'] }, carving: { parts: [], keys: ['leafRows', 'stringSize', 'ribShape'] }, chapels: { parts: ['chapel', 'crypt'], keys: [] }, seating: { parts: ['seat'], keys: [] }, sanctuary: { parts: ['altar'], keys: [] }, furnish: { parts: ['fitting'], keys: [] }, labyrinth: { parts: ['fitting'], keys: [] }, saints: { parts: [], keys: [] },
}
/** What a name in the parts list stands for in the building. */
export const showsSection = (id: Section) => SHOWS[id] ?? null
/** Choices that shape one kind of part and nothing else light up that part. */
const LIT: Partial<Record<keyof BayDesign, Part[]>> = {
  portalDepth: ['portal'], portalOrders: ['portal'], portalGable: ['portal'], kings: ['figure'], roseSize: ['rose'], rosePetals: ['rose'], roseRings: ['rose'], roseWest: ['rose'], roseArms: ['rose'], towerHeight: ['tower'], towerWall: ['tower'], belfryLights: ['tower'], spireHeight: ['spire'], crossingPier: ['crossing'], chapelDepth: ['chapel'],
  statueStone: ['figure'], statueInside: ['figure'], statueAge: ['figure'],
  choirScreen: ['fitting'], corpus: ['fitting', 'altar'], cross: ['fitting', 'altar'], altarSteps: ['fitting', 'altar'], altarCandles: ['fitting', 'altar'], stalls: ['fitting'], labyrinth: ['fitting'], maze: ['fitting'], crosses: ['fitting'], corona: ['fitting'], floorPattern: ['fitting', 'floor'],
}
const INSIDE: Partial<Record<keyof BayDesign, Part[]>> = { pierCore: ['pier', 'wall', 'crossing'], vaultCore: ['vault'], flyerCore: ['flyer'], buttressCore: ['buttress'], towerCore: ['tower', 'spire'], waveCore: ['aisle'], roofFrame: ['roof'], foundation: ['floor'], facing: ['pier', 'wall', 'buttress'], rebar: ['pier', 'wall', 'buttress'], squeeze: ['pier', 'wall', 'buttress'], hiddenSteel: ['pier', 'wall', 'vault', 'buttress', 'tower'], roofGuard: ['roof'], moveJoints: ['pier', 'wall'], quake: ['floor'], fireFor: ['roof'], lasts: ['pier', 'wall', 'vault', 'buttress'] }
/** What a control changes. A material lights up everything built of it. */
export const showsControl = (key: keyof BayDesign): { parts: Part[]; keys: (keyof BayDesign)[] } =>
  key.startsWith('dome') ? { parts: ['dome'], keys: [key] } : INSIDE[key] ? { parts: INSIDE[key]!, keys: key === 'foundation' ? ['footingSpread'] : [] } : key === 'pierStone' ? { parts: ['pier', 'arcade', 'triforium', 'window', 'wall', 'aisle'], keys: [] } : key === 'buttressStone' ? { parts: ['buttress', 'flyer'], keys: [] } : key === 'vaultStone' ? { parts: ['vault'], keys: [] } : key === 'scheme' ? { parts: [], keys: ['vaultHeight', 'naveSpan', 'aisleSpan'] } : LIT[key] ? { parts: LIT[key]!, keys: [] } : { parts: [], keys: [key] }

/** How far the sliders run once a core or a steel frame does the work, in pieds. */
const FURTHER: [when: (d: BayDesign) => boolean, Partial<Record<keyof BayDesign, number>>][] = [
  [d => d.pierCore !== 'solid', { naveSpan: 100, aisleSpan: 46, bayLength: 44, vaultHeight: 300 }], [d => d.towerCore !== 'solid', { towerHeight: 460, spireHeight: 400 }], [d => d.roofFrame !== 'oak', { flecheHeight: 260 }],
]
const further = (c: Control, d: BayDesign): Control => { const to = FURTHER.find(([when, most]) => most[c.key] && when(d))?.[1][c.key]; return to && (c.kind === 'length') ? { ...c, range: [c.range[0], to, c.range[2]] } : c }
/** What the period itself built, whatever the slider now allows. */
export const periodOf = (key: keyof BayDesign) => { const c = SECTIONS.flatMap(s => s.controls).find(c => c.key === key); return c && 'range' in c ? c.range : null }

/** What shapes a column between its foot and its top. */
const COLUMN: (keyof BayDesign)[] = ['pierTop', 'flutesFoot', 'flutesTop', 'fluteDepth']
/** Choices of a dome that do nothing as the others stand are put away. */
const DOME: Partial<Record<keyof BayDesign, (d: BayDesign) => boolean>> = {
  domeRibs: d => d.domeInside !== 'smooth', domeRibDepth: d => d.domeInside !== 'smooth', domeOuterRise: d => d.domeShells === 'two', domeSwell: d => d.domeShells === 'two', domeTiers: d => d.domeArches >= 1,
  domeWindowShape: d => d.domeWindows >= 1, domeWindowWidth: d => d.domeWindows >= 1, domeWindowRise: d => d.domeWindows >= 1 && d.domeWindowShape === 'arched', domeWindowLights: d => d.domeWindows >= 1 && d.domeWindowShape === 'arched',
}
const domed = (c: Control, d: BayDesign) => !c.key.startsWith('dome') || c.key === 'dome' || (d.dome === 'yes' && (DOME[c.key]?.(d) ?? true))
/** The vault height is only the player's to set when no figure rules it. */
export const sectionFor = (id: Section, d: BayDesign): SectionDef => {
  const s = SECTIONS.find(x => x.id === id)!
  return { ...s, controls: s.controls.map(c => further(c, d)).map(c => (c.key === 'domeChain' && c.kind === 'choice' && !flag('modern') && d.domeChain !== 'steel' ? { ...c, options: c.options.filter(o => o.value !== 'steel') } : c.key === 'flecheHeight' && c.kind === 'length' && d.dome === 'yes' ? { ...c, label: 'Flèche height, when no dome' } : c)).filter(c => domed(c, d) && (!INSIDE[c.key] || flag('modern')) && (!COLUMN.includes(c.key) || flag('columns')) && (c.key !== 'fluteDepth' || d.flutesFoot >= 1 || d.flutesTop >= 1) && (c.key !== 'labyrinth' || !flag('labyrinth')) && ((c.key !== 'corpus' && c.key !== 'cross') || flag('crucifix')) && (c.key !== 'vaultHeight' || d.scheme === 'free') && ((c.key !== 'rosePetals' && c.key !== 'roseRings') || !d.roseWest || !d.roseArms) && ((c.key !== 'figureLow' && c.key !== 'figureHigh') || d.scheme !== 'triangulum')) }
}
