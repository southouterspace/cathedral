import type { ModernDesign } from './design'
import { GROUND, MODERN, type Kind } from './materials'

type Key = keyof ModernDesign
/** The same kinds of control as the Gothic bay's. A `length` is in metres here. `zero` means that 0 leaves the part out. */
export type ModernControl =
  | { key: Key; label: string; kind: 'length' | 'number'; range: [number, number, number]; unit?: string; zero?: boolean; /** Shown only for this structure. */ only?: ModernDesign['structure'] }
  | { key: Key; label: string; kind: 'count'; range: [number, number]; zero?: boolean; only?: ModernDesign['structure'] }
  | { key: Key; label: string; kind: 'choice'; options: { value: string; label: string }[]; only?: ModernDesign['structure'] }
  | { key: Key; label: string; kind: 'switch'; only?: ModernDesign['structure'] }
export type ModernSection = 'church' | 'column' | 'vault' | 'arch' | 'tower' | 'glass' | 'ground' | 'forces'

const materials = (...kinds: Kind[]) => (Object.keys(MODERN) as (keyof typeof MODERN)[]).filter(k => kinds.includes(MODERN[k].kind)).map(value => ({ value, label: MODERN[value].name }))
const forest = 'forest', hall = 'hall'

/** Sliders reach from a chapel to past the largest halls ever built. Whether a thing stands is for the analysis to say. */
export const MODERN_SECTIONS: { id: ModernSection; name: string; note: string; controls: ModernControl[] }[] = [
  {
    id: 'church', name: 'Whole church', note: 'Width, height and plan. Everything else can be sized from these.', controls: [
      { key: 'structure', label: 'Structure', kind: 'choice', options: [{ value: 'forest', label: 'Stone forest' }, { value: 'hall', label: 'One clear hall' }] },
      { key: 'naveSpan', label: 'Nave span', kind: 'length', range: [8, 300, 0.5] }, { key: 'height', label: 'Vault height', kind: 'length', range: [10, 200, 0.5] },
      { key: 'bayLength', label: 'Bay length', kind: 'length', range: [4, 40, 0.25] }, { key: 'bays', label: 'Bays', kind: 'count', range: [1, 24] },
      { key: 'aisleSpan', label: 'Aisle span', kind: 'length', range: [3, 40, 0.25], zero: true, only: forest }, { key: 'aisleHeight', label: 'Aisle height', kind: 'length', range: [6, 140, 0.5], only: forest },
      { key: 'transept', label: 'Transept bays', kind: 'count', range: [0, 6], only: forest }, { key: 'apse', label: 'East end', kind: 'choice', options: [{ value: 'round', label: 'Round' }, { value: 'flat', label: 'Flat' }], only: forest },
      { key: 'ornament', label: 'Precast ornament', kind: 'choice', options: [{ value: 'none', label: 'None' }, { value: 'spirelets', label: 'Gables and spirelets' }, { value: 'gothic', label: 'Flying buttresses and tracery' }], only: forest },
    ],
  },
  {
    id: 'column', name: 'Branching columns', note: 'Gaudí’s twisted stars, which divide like trees where the hung chain says they should.', controls: [
      { key: 'columnMaterial', label: 'Material', kind: 'choice', options: materials('concrete', 'stone', 'steel', 'timber'), only: forest },
      { key: 'columnDiameter', label: 'Nave column', kind: 'length', range: [0.3, 12, 0.05], only: forest }, { key: 'aisleDiameter', label: 'Aisle column', kind: 'length', range: [0.3, 10, 0.05], only: forest },
      { key: 'points', label: 'Points of the star', kind: 'count', range: [4, 16], only: forest }, { key: 'fork', label: 'Height of the first fork', kind: 'number', range: [0.2, 0.8, 0.01], only: forest },
      { key: 'forks', label: 'Forks', kind: 'count', range: [1, 3], only: forest }, { key: 'branching', label: 'Weight of the branches', kind: 'number', range: [0.5, 2, 0.01], only: forest },
    ],
  },
  {
    id: 'vault', name: 'Vault', note: 'Hyperboloids made of straight lines, each open to the sky.', controls: [
      { key: 'roof', label: 'Made of', kind: 'choice', options: [{ value: 'shell', label: 'Concrete shells' }, { value: 'glass', label: 'Glass on steel bars' }] },
      { key: 'vaultThickness', label: 'Thickness', kind: 'length', range: [0.05, 1.2, 0.01] }, { key: 'vaultBow', label: 'Depth of the folds', kind: 'number', range: [0.02, 0.6, 0.01] },
      { key: 'skylight', label: 'Openings', kind: 'number', range: [0, 0.8, 0.01] }, { key: 'roofLoad', label: 'Weight upon it', kind: 'number', range: [0, 15, 0.1], unit: 'kPa' },
    ],
  },
  {
    id: 'arch', name: 'Arches', note: 'A hung chain turned over stands in pure thrust.', controls: [
      { key: 'archMaterial', label: 'Material', kind: 'choice', options: materials('concrete', 'stone', 'steel', 'timber'), only: hall },
      { key: 'archShape', label: 'Shape', kind: 'choice', options: [{ value: 'hung', label: 'Hung chain' }, { value: 'pointed', label: 'Pointed' }, { value: 'round', label: 'Round' }], only: hall },
      { key: 'archFoot', label: 'Depth at the foot', kind: 'length', range: [0.5, 30, 0.05], only: hall }, { key: 'archCrown', label: 'Depth at the crown', kind: 'length', range: [0.3, 20, 0.05], only: hall },
      { key: 'archWidth', label: 'Width over depth', kind: 'number', range: [0.2, 1.5, 0.01], only: hall }, { key: 'archWall', label: 'Wall of the hollow arch', kind: 'length', range: [0.01, 2, 0.01], zero: true, only: hall },
      { key: 'archTube', label: 'Tubes of a steel arch', kind: 'length', range: [0.05, 1.5, 0.01], only: hall },
      { key: 'prestress', label: 'Squeeze of the tendons', kind: 'number', range: [0, 12, 0.1], unit: 'MPa' },
    ],
  },
  {
    id: 'tower', name: 'Central tower', note: 'It rises over the crossing on columns of its own.', controls: [
      { key: 'towerHeight', label: 'Height', kind: 'length', range: [40, 600, 0.5], zero: true, only: forest }, { key: 'towerFrom', label: 'Starts at', kind: 'length', range: [15, 260, 0.5], only: forest },
      { key: 'towerWidth', label: 'Width at the foot', kind: 'length', range: [5, 120, 0.5], only: forest }, { key: 'towerTop', label: 'Width at the top', kind: 'length', range: [2, 40, 0.25], only: forest },
      { key: 'towerMaterial', label: 'Material', kind: 'choice', options: materials('stone', 'concrete', 'steel'), only: forest }, { key: 'towerWall', label: 'Wall', kind: 'length', range: [0.02, 6, 0.01], only: forest },
      { key: 'towerTube', label: 'Tubes of a steel spire', kind: 'length', range: [0.1, 2.5, 0.01], only: forest },
      { key: 'crossingColumns', label: 'Columns beneath', kind: 'number', range: [4, 12, 4], only: forest }, { key: 'crossingDiameter', label: 'Their diameter', kind: 'length', range: [0.5, 14, 0.05], only: forest },
      { key: 'damper', label: 'Swinging weight', kind: 'number', range: [0, 0.02, 0.0005], only: forest },
    ],
  },
  { id: 'glass', name: 'Glass', note: 'Panes that must bear the storm.', controls: [{ key: 'paneWidth', label: 'Pane width', kind: 'length', range: [0.5, 4, 0.05] }, { key: 'glassThickness', label: 'Thickness', kind: 'length', range: [0.006, 0.08, 0.001] }] },
  {
    id: 'ground', name: 'Ground', note: 'What carries it all.', controls: [
      { key: 'soil', label: 'Soil', kind: 'choice', options: (Object.keys(GROUND) as (keyof typeof GROUND)[]).map(value => ({ value, label: GROUND[value].name })) },
      { key: 'foundation', label: 'Foundation', kind: 'choice', options: [{ value: 'spread', label: 'Wide footings' }, { value: 'piles', label: 'Deep piles' }] },
      { key: 'footing', label: 'Footing width', kind: 'length', range: [1, 40, 0.1] }, { key: 'pileDiameter', label: 'Pile diameter', kind: 'length', range: [0.4, 3, 0.05] }, { key: 'pileLength', label: 'Pile length', kind: 'length', range: [5, 80, 0.5] },
    ],
  },
  {
    id: 'forces', name: 'Wind and earthquake', note: 'The storm of fifty years, and the ground’s worst shaking.', controls: [
      { key: 'wind', label: 'Wind', kind: 'number', range: [50, 200, 1], unit: 'km/h' }, { key: 'quake', label: 'Shaking, share of gravity', kind: 'number', range: [0, 0.6, 0.01] }, { key: 'isolated', label: 'Stand on sliding bearings', kind: 'switch' },
    ],
  },
]
