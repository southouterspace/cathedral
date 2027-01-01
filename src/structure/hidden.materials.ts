import { MATERIALS, type MaterialId } from './materials'

/**
 * What stands inside the stone. `comp`, `tens` are strengths the codes allow to be relied on (MPa): the characteristic strength cut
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
const jointed = (block: number) => (0.45 * block ** 0.85) / 2.3
/** EN 1992-1-1: 0.85 fck / 1.5. */
const cast = (fck: number) => (0.85 * fck) / 1.5
/** EN 1995-1-1: kmod 0.6 under permanent load, partial factor 1.25. */
const glued = (fk: number) => (0.6 * fk) / 1.25

const EC2 = 'EN 1992-1-1, Table 3.1', EC6 = 'EN 1996-1-1, 3.6.1', HOEK = 'Hoek, Rock mass properties for underground mines, Table 1.1'
export const INNER = {
  steelS355: { name: 'Steel S355', kind: 'steel', density: 7850, E: 210, lasting: 1, comp: 335, tens: 335, bow: 1 / 250, tone: '#5d6166', source: 'EN 10025-2, plates to 63 mm' },
  concreteC50: { name: 'Reinforced concrete C50', kind: 'concrete', density: 2500, E: 37, lasting: 0.4, comp: cast(50), tens: 0, bow: 1 / 400, tone: '#cfc8ba', source: EC2 },
  limestone: { name: 'Limestone', kind: 'stone', density: 2400, E: 28.9, lasting: 0.7, comp: jointed(73), tens: 0, bow: 1 / 400, tone: '#e6dcc5', source: `Valange block, 73 MPa and 28.9 GPa (UCL prestressed stone study, 2020); ${EC6}` },
  granite: { name: 'Granite', kind: 'stone', density: 2650, E: 45, lasting: 0.8, comp: jointed(130), tens: 0, bow: 1 / 400, tone: '#a9a7a3', source: `Block taken cautiously at 130 MPa; ${HOEK}; ${EC6}` },
  glulam: { name: 'Glued laminated timber GL32h', kind: 'timber', density: 490, E: 14.2, lasting: 0.625, comp: glued(32), tens: glued(25.6), bow: 1 / 400, tone: '#b98a55', source: 'EN 14080:2013; EN 1995-1-1' },
} as const satisfies Record<string, Material>

/**
 * Visible stone that tendons press together, so that it can bend as well as bear. It is cut in a workshop and set in thin
 * joints, so EN 1996-1-1 allows its best partial factor, 1.5 (2.4.3, class 1), against 2.3 above: 11.5 MPa for the
 * limestone block and 18.8 for the granite, 1.15 times what built masonry of each bears. The others follow that share.
 * Stiffnesses are middling published values.
 */
const STIFF: Record<MaterialId, number> = { limestone: 28.9, sandstone: 15, brick: 6, tufa: 5, granite: 45, marble: 50, oak: 11 }
const pressed = new Map<MaterialId, Material>()
export function heldStone(stone: MaterialId): Material {
  const had = pressed.get(stone); if (had) return had
  const m = MATERIALS[stone], made: Material = { name: `${m.name} held by tendons`, kind: 'stone', density: m.density, E: STIFF[stone], lasting: 0.7, comp: m.strength * 1.15, tens: 0, bow: 1 / 400, tone: m.tone, source: EC6 }
  pressed.set(stone, made); return made
}

/** Reinforcing bar, EN 1992-1-1: 500 / 1.15 MPa. */
export const REBAR = 435

/** Ground: ultimate bearing, and ultimate grip and point resistance of a bored pile, all kPa. Broad typical values, not a site survey. */
export const GROUND = {
  rock: { name: 'Rock', bearing: 4000, grip: 300, point: 6000 },
  gravel: { name: 'Dense gravel', bearing: 1200, grip: 120, point: 3500 },
  sand: { name: 'Sand', bearing: 700, grip: 80, point: 2500 },
  clay: { name: 'Clay', bearing: 350, grip: 55, point: 900 },
} as const
