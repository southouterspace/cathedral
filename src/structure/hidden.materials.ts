/**
 * Modern materials. `comp`, `tens` are strengths the codes allow to be relied on (MPa): the characteristic strength cut
 * by the material's own partial factor. Checks compare them with loads as they really are, so 1 means that all the
 * dependable strength is used, and 1.5 leaves the margin the codes ask for on loads. That is where "stands" begins.
 */
export type Kind = 'steel' | 'concrete' | 'stone' | 'timber'
export interface Material {
  name: string; kind: Kind
  /** kg/m³ */ density: number
  /** Short-term stiffness, GPa. */ E: number
  /** Share of E left after years of load, and after concrete cracks. */ lasting: number
  comp: number; tens: number
  /** Out-of-straightness of a member as a share of its length. */ bow: number
  tone: string; source: string
}

/**
 * EN 1996-1-1 for precisely cut stone in thin joints: 0.45 fb^0.85 / 2.3. The code tabulates 0.45 for dimensioned
 * stone in ordinary mortar; its use with thin joints is our reading, and a cautious one beside a block's own strength.
 */
export const jointed = (block: number) => (0.45 * block ** 0.85) / 2.3
/** EN 1992-1-1: 0.85 fck / 1.5. */
const cast = (fck: number) => (0.85 * fck) / 1.5
/** EN 1995-1-1: kmod 0.6 under permanent load, partial factor 1.25. */
const glued = (fk: number) => (0.6 * fk) / 1.25

const EC2 = 'EN 1992-1-1, Table 3.1', EC6 = 'EN 1996-1-1, 3.6.1', HOEK = 'Hoek, Rock mass properties for underground mines, Table 1.1'
export const MODERN = {
  steelS355: { name: 'Steel S355', kind: 'steel', density: 7850, E: 210, lasting: 1, comp: 335, tens: 335, bow: 1 / 250, tone: '#5d6166', source: 'EN 10025-2, plates to 63 mm' },
  steelS460: { name: 'Steel S460', kind: 'steel', density: 7850, E: 210, lasting: 1, comp: 430, tens: 430, bow: 1 / 250, tone: '#53575c', source: 'EN 10025-4, plates to 63 mm' },
  concreteC50: { name: 'Reinforced concrete C50', kind: 'concrete', density: 2500, E: 37, lasting: 0.4, comp: cast(50), tens: 0, bow: 1 / 400, tone: '#cfc8ba', source: EC2 },
  concreteC80: { name: 'High-strength concrete C80', kind: 'concrete', density: 2500, E: 42, lasting: 0.4, comp: cast(80), tens: 0, bow: 1 / 400, tone: '#c9c5bc', source: `${EC2}. The Sagrada Família uses 80 MPa concrete` },
  sandstone: { name: 'Sandstone', kind: 'stone', density: 2300, E: 15, lasting: 0.7, comp: jointed(73), tens: 0, bow: 1 / 400, tone: '#cfb184', source: `Stanton Moor block, 73 MPa (RICS Land Journal); ${EC6}` },
  limestone: { name: 'Limestone', kind: 'stone', density: 2400, E: 28.9, lasting: 0.7, comp: jointed(73), tens: 0, bow: 1 / 400, tone: '#e6dcc5', source: `Valange block, 73 MPa and 28.9 GPa (UCL prestressed stone study, 2020); ${EC6}` },
  granite: { name: 'Granite', kind: 'stone', density: 2650, E: 45, lasting: 0.8, comp: jointed(130), tens: 0, bow: 1 / 400, tone: '#a9a7a3', source: `Block taken cautiously at 130 MPa; ${HOEK}; ${EC6}` },
  basalt: { name: 'Basalt', kind: 'stone', density: 2900, E: 60, lasting: 0.8, comp: jointed(150), tens: 0, bow: 1 / 400, tone: '#4a4b4e', source: `Block taken cautiously at 150 MPa; ${HOEK}; ${EC6}` },
  porphyry: { name: 'Porphyry', kind: 'stone', density: 2650, E: 55, lasting: 0.8, comp: jointed(150), tens: 0, bow: 1 / 400, tone: '#7d3b38', source: `Block taken cautiously at 150 MPa, as for granite; ${EC6}` },
  glulam: { name: 'Glued laminated timber GL32h', kind: 'timber', density: 490, E: 14.2, lasting: 0.625, comp: glued(32), tens: glued(25.6), bow: 1 / 400, tone: '#b98a55', source: 'EN 14080:2013; EN 1995-1-1' },
} as const satisfies Record<string, Material>
export type ModernId = keyof typeof MODERN

/** Reinforcing bar, EN 1992-1-1: 500 / 1.15 MPa. */
export const REBAR = 435
/**
 * Prestressing strand of 1860 MPa (EN 10138). `held` is what is left in service after losses, taken as 60% of breaking;
 * the UCL beams were stressed to about 70% at first.
 */
export const STRAND = { strength: 1860, held: 0.6 * 1860 }
/** Heat-strengthened glass: 29 MPa permitted under wind (German TRLV), times 1.5 to match the scale above. */
export const GLASS = { dependable: 29 * 1.5, E: 70, density: 2500, source: 'EN 1863-1 and TRLV, as tabulated by Saint-Gobain Glass' }

/** Ground: ultimate bearing, and ultimate grip and point resistance of a bored pile, all kPa. Broad typical values, not a site survey. */
export const GROUND = {
  rock: { name: 'Rock', bearing: 4000, grip: 300, point: 6000 },
  gravel: { name: 'Dense gravel', bearing: 1200, grip: 120, point: 3500 },
  sand: { name: 'Sand', bearing: 700, grip: 80, point: 2500 },
  clay: { name: 'Clay', bearing: 350, grip: 55, point: 900 },
} as const
export type Ground = keyof typeof GROUND
