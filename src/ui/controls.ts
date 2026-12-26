import type { BayDesign } from '../model/params'
import type { Part } from '../build/bay'

export type Section = 'bay' | 'pier' | 'arcade' | 'triforium' | 'window' | 'vault' | 'flyer' | 'buttress' | 'ground' | 'light'
export type Control =
  | { key: keyof BayDesign; label: string; kind: 'length'; range: [number, number, number] }
  | { key: keyof BayDesign; label: string; kind: 'number'; range: [number, number, number]; unit?: string; typed?: boolean }
  | { key: keyof BayDesign; label: string; kind: 'count'; range: [number, number] }
  | { key: keyof BayDesign; label: string; kind: 'choice'; options: { value: string; label: string }[] }

const stones = [{ value: 'limestone', label: 'Limestone' }, { value: 'sandstone', label: 'Sandstone' }, { value: 'brick', label: 'Brick' }, { value: 'oak', label: 'Oak' }]

/** Slider spans follow what High Gothic builders did, c. 1190 to 1350. Typed values may go past them. */
export const SECTIONS: { id: Section; name: string; note: string; controls: Control[] }[] = [
  {
    id: 'bay', name: 'Whole bay', note: 'The figure that rules every height, and the spans it is drawn from.', controls: [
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
    id: 'pier', name: 'Piers', note: 'The core and the shafts that rise from it.', controls: [
      { key: 'pierDiameter', label: 'Core diameter', kind: 'length', range: [3, 8, 0.1] }, { key: 'pierShafts', label: 'Shafts', kind: 'count', range: [0, 16] },
      { key: 'shaftDiameter', label: 'Shaft diameter', kind: 'length', range: [0.5, 2, 0.05] }, { key: 'pierStone', label: 'Material', kind: 'choice', options: stones },
    ],
  },
  {
    id: 'arcade', name: 'Arcade and wall', note: 'The great arches and the wall above them.', controls: [
      { key: 'arcadeRise', label: 'Arch sharpness', kind: 'number', range: [1, 2.4, 0.01] }, { key: 'mouldings', label: 'Orders', kind: 'count', range: [1, 4] },
      { key: 'wallThickness', label: 'Wall thickness', kind: 'length', range: [2.5, 8, 0.1] },
    ],
  },
  {
    id: 'triforium', name: 'Triforium', note: 'The gallery between arcade and windows.', controls: [
      { key: 'triforiumArches', label: 'Arches', kind: 'count', range: [1, 8] }, { key: 'triforiumRise', label: 'Arch sharpness', kind: 'number', range: [1, 2.4, 0.01] },
    ],
  },
  {
    id: 'window', name: 'Windows', note: 'Tracery and glass, in the clerestory and the aisle.', controls: [
      { key: 'lights', label: 'Lights', kind: 'count', range: [1, 8] }, { key: 'foils', label: 'Foils', kind: 'count', range: [3, 12] },
      { key: 'windowWidth', label: 'Width of bay', kind: 'number', range: [0.35, 0.92, 0.01] }, { key: 'windowRise', label: 'Arch sharpness', kind: 'number', range: [1, 2.4, 0.01] },
      { key: 'tracery', label: 'Bar weight', kind: 'number', range: [0.2, 1.4, 0.01] },
      { key: 'glass', label: 'Glass', kind: 'choice', options: [{ value: 'cobalt', label: 'Cobalt and ruby' }, { value: 'ruby', label: 'Ruby and gold' }, { value: 'grisaille', label: 'Grisaille' }] },
    ],
  },
  {
    id: 'vault', name: 'High vault', note: 'Four webs on crossed ribs.', controls: [
      { key: 'vaultRise', label: 'Arch sharpness', kind: 'number', range: [1, 1.9, 0.01] }, { key: 'webThickness', label: 'Web thickness', kind: 'length', range: [0.4, 1.8, 0.05] },
      { key: 'ribDepth', label: 'Rib depth', kind: 'length', range: [0.6, 2.2, 0.05] },
      { key: 'vaultStone', label: 'Material', kind: 'choice', options: [...stones.slice(0, 3), { value: 'tufa', label: 'Tufa' }] },
    ],
  },
  {
    id: 'flyer', name: 'Flying buttresses', note: 'The arches that carry the push across the aisle.', controls: [
      { key: 'flyerTiers', label: 'Tiers', kind: 'count', range: [0, 3] }, { key: 'flyerDepth', label: 'Depth', kind: 'length', range: [1.5, 6, 0.1] },
      { key: 'flyerWidth', label: 'Width', kind: 'length', range: [1.5, 6, 0.1] }, { key: 'flyerSlope', label: 'Slope', kind: 'number', range: [20, 55, 1], unit: '°' },
      { key: 'flyerReach', label: 'Height on the wall', kind: 'number', range: [0.3, 1, 0.01] },
    ],
  },
  {
    id: 'buttress', name: 'Buttresses', note: 'The mass that turns the push into the ground.', controls: [
      { key: 'buttressDepth', label: 'Depth', kind: 'length', range: [6, 26, 0.5] }, { key: 'buttressWidth', label: 'Width', kind: 'length', range: [3, 10, 0.1] },
      { key: 'pinnacleHeight', label: 'Pinnacle', kind: 'length', range: [0, 36, 0.5] }, { key: 'buttressStone', label: 'Material', kind: 'choice', options: stones },
    ],
  },
  {
    id: 'ground', name: 'Ground and wind', note: 'What it stands on and what blows against it.', controls: [
      { key: 'soil', label: 'Soil', kind: 'choice', options: [{ value: 'rock', label: 'Rock' }, { value: 'gravel', label: 'Dense gravel' }, { value: 'sand', label: 'Sand' }, { value: 'clay', label: 'Clay' }] },
      { key: 'footingSpread', label: 'Footing spread', kind: 'number', range: [1, 3, 0.05] }, { key: 'wind', label: 'Storm wind', kind: 'number', range: [40, 200, 5], unit: 'km/h' },
    ],
  },
  { id: 'light', name: 'Sun and season', note: 'The church is oriented, with its altar to the east.', controls: [] },
]

export const sectionOf: Record<Part, Section> = { pier: 'pier', arcade: 'arcade', triforium: 'triforium', window: 'window', wall: 'arcade', vault: 'vault', flyer: 'flyer', buttress: 'buttress', roof: 'bay', floor: 'ground', aisle: 'bay' }
export const partOf: Partial<Record<Section, Part>> = { pier: 'pier', arcade: 'arcade', triforium: 'triforium', window: 'window', vault: 'vault', flyer: 'flyer', buttress: 'buttress', ground: 'floor' }

const SHOWS: Partial<Record<Section, { parts: Part[]; keys: (keyof BayDesign)[] }>> = {
  bay: { parts: [], keys: ['naveSpan', 'aisleSpan', 'vaultHeight'] }, pier: { parts: ['pier'], keys: [] }, arcade: { parts: ['arcade', 'wall'], keys: [] }, triforium: { parts: ['triforium'], keys: ['triforiumArches'] },
  window: { parts: ['window'], keys: ['lights', 'foils'] }, vault: { parts: ['vault'], keys: ['vaultRise'] }, flyer: { parts: ['flyer'], keys: ['flyerTiers'] }, buttress: { parts: ['buttress'], keys: ['buttressDepth'] }, ground: { parts: ['floor'], keys: ['footingSpread'] },
}
/** What a name in the parts list stands for in the building. */
export const showsSection = (id: Section) => SHOWS[id] ?? null
/** What a control changes. A material lights up everything built of it. */
export const showsControl = (key: keyof BayDesign): { parts: Part[]; keys: (keyof BayDesign)[] } =>
  key === 'pierStone' ? { parts: ['pier', 'arcade', 'triforium', 'window', 'wall', 'aisle'], keys: [] } : key === 'buttressStone' ? { parts: ['buttress', 'flyer'], keys: [] } : key === 'vaultStone' ? { parts: ['vault'], keys: [] } : key === 'scheme' ? { parts: [], keys: ['vaultHeight', 'naveSpan', 'aisleSpan'] } : { parts: [], keys: [key] }

/** The vault height is only the player's to set when no figure rules it. */
export const sectionFor = (id: Section, d: BayDesign) => {
  const s = SECTIONS.find(x => x.id === id)!
  return { ...s, controls: s.controls.filter(c => (c.key !== 'vaultHeight' || d.scheme === 'free') && ((c.key !== 'figureLow' && c.key !== 'figureHigh') || d.scheme !== 'triangulum')) }
}
