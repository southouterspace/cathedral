import type { Ground, ModernId } from './materials'

/** A church built with modern means. Lengths are metres throughout: no period foot ruled these. */
export interface ModernDesign {
  /** Gaudí's stone forest, or one clear hall under hung arches. */
  structure: 'forest' | 'hall'
  /** Clear width between column axes, or between the feet of the hall's arches. */
  naveSpan: number
  height: number
  bayLength: number
  /** Rows of columns west and east of the crossing together; or bays of the hall. */
  bays: number

  /** Nave column to aisle column, and aisle column to outer wall. 0 leaves the aisles out. */
  aisleSpan: number
  aisleHeight: number
  /** Bays that each transept arm reaches beyond the aisles. */
  transept: number
  apse: 'round' | 'flat'
  /** Precast dress. It carries nothing but itself, so any of it can be left off. */
  ornament: 'none' | 'spirelets' | 'gothic'

  columnMaterial: ModernId
  columnDiameter: number
  aisleDiameter: number
  /** Points of the star that is twisted both ways to make each column. */
  points: number
  /** Height of the first fork, as a share of the vault height. */
  fork: number
  /** How many times each column divides. */
  forks: number
  /** Section of all the branches of a fork together, against the stem they leave. Leonardo saw 1 in trees. */
  branching: number

  /** Concrete shells, or glass on a net of steel bars. */
  roof: 'shell' | 'glass'
  /** Of the shell, or the depth of the bars under a glass roof. */
  vaultThickness: number
  /** Rise of each small vault between branch tips, over its width. */
  vaultBow: number
  /** Width of the openings to the sky in the vault, as a share of each cell. */
  skylight: number
  /** Everything that rests on the vault, kPa. */
  roofLoad: number

  archMaterial: ModernId
  archShape: 'hung' | 'pointed' | 'round'
  archFoot: number
  archCrown: number
  /** Width of the arch as a share of its depth. */
  archWidth: number
  /** Thickness of its hollow wall; 0 is solid. */
  archWall: number
  /** Steel arches are open trusses: thickness of each of their four tubes. */
  archTube: number
  /** Squeeze put into stone by its tendons, MPa. */
  prestress: number

  paneWidth: number
  glassThickness: number

  /** Top of the central tower above the floor; 0 leaves it out. */
  towerHeight: number
  /** Where the tower leaves the crossing columns. */
  towerFrom: number
  towerWidth: number
  towerTop: number
  towerMaterial: ModernId
  towerWall: number
  /** A steel tower is an open spire: thickness of its tubes at the foot. */
  towerTube: number
  crossingColumns: number
  crossingDiameter: number
  /** Hanging weight that calms the tower, as a share of its mass. */
  damper: number

  soil: Ground
  foundation: 'spread' | 'piles'
  footing: number
  pileDiameter: number
  pileLength: number

  /** Ten-minute mean wind at 10 m in open country, km/h. */
  wind: number
  /** Ground shaking as a share of gravity. */
  quake: number
  isolated: boolean
}

/** The nave, crossing and central tower to published dimensions; what is not published is marked in sources.md. */
const SAGRADA: ModernDesign = {
  structure: 'forest', naveSpan: 15, height: 45, bayLength: 7.5, bays: 7, aisleSpan: 7.5, aisleHeight: 30, transept: 2, apse: 'round', ornament: 'spirelets',
  columnMaterial: 'concreteC80', columnDiameter: 1.4, aisleDiameter: 1.05, points: 8, fork: 0.4, forks: 2, branching: 1,
  roof: 'shell', vaultThickness: 0.3, vaultBow: 0.28, skylight: 0.34, roofLoad: 4,
  archMaterial: 'concreteC80', archShape: 'hung', archFoot: 3, archCrown: 1.5, archWidth: 0.6, archWall: 0.3, archTube: 0.4, prestress: 2,
  paneWidth: 1.5, glassThickness: 0.024,
  towerHeight: 172.5, towerFrom: 80, towerWidth: 20, towerTop: 8, towerMaterial: 'sandstone', towerWall: 0.45, towerTube: 0.6, crossingColumns: 12, crossingDiameter: 2.1, damper: 0,
  soil: 'gravel', foundation: 'piles', footing: 5.5, pileDiameter: 0.9, pileLength: 20,
  wind: 104, quake: 0.04, isolated: false,
}

export const MODERN_PRESETS: { id: string; name: string; note: string; design: ModernDesign }[] = [
  { id: 'sagrada', name: 'After the Sagrada Família', note: 'Gaudí’s nave, 45 m high, and the 172.5 m tower finished in 2026', design: SAGRADA },
  {
    id: 'forest', name: 'The great forest', note: 'A nave twice as wide and twice as high as Gaudí’s, under a 300 m tower',
    design: {
      ...SAGRADA, naveSpan: 30, height: 90, bayLength: 15, bays: 10, aisleSpan: 15, aisleHeight: 60, transept: 1, columnDiameter: 2.75, aisleDiameter: 2.1, points: 12, forks: 3, branching: 1.45,
      vaultThickness: 0.45, glassThickness: 0.018, towerHeight: 300, towerFrom: 130, towerWidth: 34, towerTop: 12, towerMaterial: 'granite', towerWall: 0.95, prestress: 2, crossingDiameter: 3.2, damper: 0.0025,
      footing: 13.5, pileDiameter: 1.5, pileLength: 60,
    },
  },
  {
    id: 'hall', name: 'The hung hall', note: 'One room 120 m wide and 100 m high, without a column',
    design: {
      ...SAGRADA, structure: 'hall', naveSpan: 120, height: 100, bayLength: 12, bays: 12, aisleSpan: 0, transept: 0, archFoot: 4.4, archCrown: 2.25, archWall: 0.36, roofLoad: 1.5, vaultThickness: 0.1,
      ornament: 'none', towerHeight: 0, footing: 13.5, pileDiameter: 1.5, pileLength: 43,
    },
  },
  {
    id: 'stone', name: 'After Padre Pio', note: 'Squeezed stone arches of 50 m, 16 m high, as at San Giovanni Rotondo',
    design: {
      ...SAGRADA, structure: 'hall', naveSpan: 50, height: 16, bayLength: 9, bays: 7, aisleSpan: 0, transept: 0, archMaterial: 'limestone', archFoot: 3.4, archCrown: 1.8, archWall: 0, archWidth: 0.6, prestress: 2.5,
      roofLoad: 1.5, vaultThickness: 0.08, ornament: 'none', towerHeight: 0, footing: 8, foundation: 'spread',
    },
  },
  {
    id: 'timber', name: 'The timber ark', note: 'Glued timber arches 60 m wide and 50 m high',
    design: {
      ...SAGRADA, structure: 'hall', naveSpan: 60, height: 50, bayLength: 6, bays: 14, aisleSpan: 0, transept: 0, archMaterial: 'glulam', archFoot: 2.5, archCrown: 1.5, archWall: 0, archWidth: 0.35, prestress: 0,
      roofLoad: 1, vaultThickness: 0.06, ornament: 'none', towerHeight: 0, footing: 4, pileLength: 36,
    },
  },
  {
    id: 'gothic', name: 'Gothic, precast', note: 'As high as the choir of Beauvais that fell in 1284. Its flying buttresses carry nothing',
    design: {
      ...SAGRADA, naveSpan: 15, height: 48, bays: 9, aisleHeight: 24, transept: 1, ornament: 'gothic', columnDiameter: 1.6, aisleDiameter: 1.1, fork: 0.6, towerHeight: 0, crossingColumns: 4, crossingDiameter: 2.1,
    },
  },
  {
    id: 'light', name: 'The hall of light', note: 'Steel trusses 180 m wide and 130 m high under glass, without a column',
    design: {
      ...SAGRADA, structure: 'hall', naveSpan: 180, height: 130, bayLength: 15, bays: 16, aisleSpan: 0, transept: 0, ornament: 'none', archMaterial: 'steelS460', archFoot: 6.1, archCrown: 4.2, archTube: 0.62, roof: 'glass', roofLoad: 0.3, vaultThickness: 0.1,
      paneWidth: 1.5, glassThickness: 0.02, towerHeight: 0, footing: 13.5, pileDiameter: 1.5, pileLength: 45,
    },
  },
  {
    id: 'steel', name: 'The steel forest', note: 'Steel trees under a glass vault 120 m high, precast Gothic outside, and an open spire of 450 m',
    design: {
      ...SAGRADA, naveSpan: 40, height: 120, bayLength: 20, bays: 9, aisleSpan: 20, aisleHeight: 80, transept: 1, ornament: 'gothic', columnMaterial: 'steelS460', columnDiameter: 4, aisleDiameter: 2.6, forks: 3, branching: 0.8,
      roof: 'glass', roofLoad: 0.3, vaultThickness: 0.41, glassThickness: 0.018, towerHeight: 450, towerFrom: 165, towerWidth: 66, towerTop: 12, towerMaterial: 'steelS460', towerTube: 1.4, crossingDiameter: 4,
      footing: 15.7, pileDiameter: 2.5, pileLength: 60,
    },
  },
]
export const MODERN_DEFAULT: ModernDesign = MODERN_PRESETS[1].design
