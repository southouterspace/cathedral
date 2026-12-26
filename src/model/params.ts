/** Lengths are stored in pieds du roi: the numbers a medieval mason would have chosen. */
export const PIED = 0.3248
export const m = (pieds: number) => pieds * PIED

export type Stone = 'limestone' | 'sandstone' | 'brick' | 'oak'
export type Soil = 'rock' | 'gravel' | 'sand' | 'clay'
export type Scheme = 'quadratum' | 'triangulum' | 'free'

export interface BayDesign {
  scheme: Scheme
  /** Pier axis to pier axis across the nave. */
  naveSpan: number
  /** Pier axis to the centre of the aisle wall. */
  aisleSpan: number
  bayLength: number
  /** Heights of the lines of the governing figure, as shares of the vault height. */
  figureLow: number
  figureMid: number
  figureHigh: number
  /** Crown height of the high vault; only read when the scheme is 'free'. */
  vaultHeight: number
  arcadeShare: number
  triforiumShare: number

  pierDiameter: number
  pierShafts: number
  shaftDiameter: number
  pierStone: Stone

  arcadeRise: number
  wallThickness: number
  mouldings: number

  triforiumArches: number
  triforiumRise: number

  lights: number
  foils: number
  windowWidth: number
  windowRise: number
  tracery: number
  glass: 'cobalt' | 'ruby' | 'grisaille'

  /** Rise of the transverse arch over its half span: 1 is round, 1.73 equilateral. */
  vaultRise: number
  webThickness: number
  ribDepth: number
  vaultStone: Exclude<Stone, 'oak'> | 'tufa'

  flyerTiers: number
  flyerDepth: number
  flyerWidth: number
  flyerSlope: number
  /** Where the top flyer meets the wall: 0 at the vault springing, 1 at the wall head. */
  flyerReach: number

  buttressDepth: number
  buttressWidth: number
  pinnacleHeight: number
  buttressStone: Stone

  soil: Soil
  footingSpread: number
  /** Mean wind at roof level, km/h. */
  wind: number
}

export const DEFAULT: BayDesign = {
  scheme: 'quadratum', naveSpan: 48, aisleSpan: 24, bayLength: 24, vaultHeight: 110,
  figureLow: 0.25, figureMid: 0.5, figureHigh: 0.75,
  arcadeShare: 0.4, triforiumShare: 0.12,
  pierDiameter: 5, pierShafts: 4, shaftDiameter: 1.1, pierStone: 'limestone',
  arcadeRise: 1.75, wallThickness: 4.5, mouldings: 2,
  triforiumArches: 4, triforiumRise: 1.7,
  lights: 2, foils: 8, windowWidth: 0.74, windowRise: 1.73, tracery: 0.75, glass: 'cobalt',
  vaultRise: 1.25, webThickness: 0.8, ribDepth: 1.1, vaultStone: 'limestone',
  flyerTiers: 2, flyerDepth: 3, flyerWidth: 3, flyerSlope: 38, flyerReach: 0.88,
  buttressDepth: 15, buttressWidth: 6, pinnacleHeight: 16, buttressStone: 'limestone',
  soil: 'gravel', footingSpread: 1.7, wind: 120,
}

/** Approximate bays, read from published sections. They calibrate the model; they are not surveys. */
export const PRESETS: { id: string; name: string; note: string; design: BayDesign }[] = [
  { id: 'quadratum', name: 'Ad quadratum', note: 'A bay grown from the square', design: DEFAULT },
  {
    id: 'triangulum', name: 'Ad triangulum', note: 'A bay grown from the equilateral triangle',
    design: { ...DEFAULT, scheme: 'triangulum', naveSpan: 48, vaultRise: 1.35, lights: 3, foils: 6, glass: 'ruby', triforiumArches: 3 },
  },
  {
    id: 'chartres', name: 'After Chartres', note: 'Nave, from 1194. Vault about 37 m',
    design: {
      ...DEFAULT, scheme: 'free', naveSpan: 50.5, aisleSpan: 25, bayLength: 22, vaultHeight: 113,
      arcadeShare: 0.4, triforiumShare: 0.13, pierDiameter: 6.4, pierShafts: 4, wallThickness: 5,
      triforiumArches: 4, lights: 2, foils: 8, windowWidth: 0.8, windowRise: 1.35, vaultRise: 1.25,
      flyerTiers: 3, flyerDepth: 3.4, flyerWidth: 4, flyerSlope: 33, flyerReach: 0.95,
      buttressDepth: 20, buttressWidth: 7.5, pinnacleHeight: 9, wind: 135,
    },
  },
  {
    id: 'beauvais', name: 'After Beauvais', note: 'Choir as first built, 1272. Vault about 48 m; fell in 1284',
    design: {
      ...DEFAULT, scheme: 'free', naveSpan: 47, aisleSpan: 27, bayLength: 27, vaultHeight: 147.5,
      arcadeShare: 0.44, triforiumShare: 0.1, pierDiameter: 5.4, pierShafts: 4, wallThickness: 4.2,
      triforiumArches: 4, lights: 4, foils: 8, windowWidth: 0.86, windowRise: 1.73, vaultRise: 1.35,
      flyerTiers: 2, flyerDepth: 2.8, flyerWidth: 2.8, flyerSlope: 42, flyerReach: 0.93,
      buttressDepth: 13, buttressWidth: 5, pinnacleHeight: 24, wind: 155,
    },
  },
]

/** Everything the builders and the structural model share, in metres. */
export function derive(d: BayDesign) {
  const N = m(d.naveSpan), A = m(d.aisleSpan), L = m(d.bayLength)
  const total = N + 2 * A
  const H = d.scheme === 'quadratum' ? total : d.scheme === 'triangulum' ? (total * Math.sqrt(3)) / 2 : m(d.vaultHeight)
  const tw = m(d.wallThickness)
  const a = N / 2
  const va = Math.max(1, a - tw / 2)
  const vb = L / 2
  const rise = Math.max(1, d.vaultRise) * va
  const spring = Math.max(H * 0.3, H - rise)
  const vaultRise = H - spring
  const arcadeTop = H * d.arcadeShare
  const triTop = arcadeTop + H * d.triforiumShare
  const D = m(d.pierDiameter)
  const arcHalf = Math.max(0.4, L / 2 - D * 0.46)
  const arcadeRise = Math.min(arcHalf * Math.max(1, d.arcadeRise), arcadeTop * 0.6)
  const capital = arcadeTop - arcadeRise - 0.55
  const wallTop = H + 0.9
  const roofRise = N * 0.8
  const aisleHalf = (A - tw / 2 - 0.35) / 2
  const aisleRise = Math.min(Math.max(aisleHalf * 1.15, arcadeRise * 0.95), arcadeTop * 0.6)
  const outer = a + A
  const bd = m(d.buttressDepth), bw = m(d.buttressWidth)
  const flyX0 = a + tw / 2
  const flyX1 = outer + 0.5
  const slope = Math.tan((d.flyerSlope * Math.PI) / 180)
  const tiers: { y: number; depth: number }[] = []
  const n = Math.max(0, Math.round(d.flyerTiers))
  const top = spring + (wallTop - spring) * d.flyerReach
  const low = Math.min(spring + vaultRise * 0.2, top)
  // The top tier only steadies the wall and roof against the wind, so it is lighter, as at Chartres.
  for (let i = 0; i < n; i++) tiers.push({ y: n === 1 ? (low + top) / 2 : low + ((top - low) * i) / (n - 1), depth: m(d.flyerDepth) * (n > 1 && i === n - 1 ? 0.75 : 1) })
  const span = flyX1 - flyX0
  const buttressTop = n ? Math.max(arcadeTop + 1, tiers[n - 1].y - slope * span + tiers[n - 1].depth + 0.6) : arcadeTop + 1
  return {
    N, A, L, H, total, tw, a, va, vb, spring, vaultRise, arcadeTop, triTop, D, arcHalf, arcadeRise, capital,
    wallTop, roofRise, aisleHalf, aisleRise, aisleTop: arcadeTop, outer, outerWall: 1.1, bd, bw, flyX0, flyX1, slope, tiers,
    buttressTop, pinnacle: m(d.pinnacleHeight), web: m(d.webThickness), rib: m(d.ribDepth), fw: m(d.flyerWidth),
  }
}
export type Dims = ReturnType<typeof derive>

/** Two-centred arch height at distance t from the axis. Falls back to a segment when rise < half. */
export function archY(half: number, rise: number, t: number) {
  const x = Math.min(Math.abs(t), half)
  if (rise >= half) {
    const R = (rise * rise + half * half) / (2 * half)
    return Math.sqrt(Math.max(0, R * R - (x + R - half) ** 2))
  }
  const R = (half * half + rise * rise) / (2 * rise)
  return Math.sqrt(R * R - x * x) - (R - rise)
}

/** Intrados height above the springing for a quadripartite vault cell of half sizes a (across) and b (along). */
export function vaultY(a: number, b: number, rise: number, x: number, z: number) {
  const u = Math.min(1, Math.abs(x) / a), v = Math.min(1, Math.abs(z) / b)
  const diag = Math.hypot(a, b)
  const D = (s: number) => archY(diag, rise, s * diag)
  const s = Math.max(u, v)
  if (s === 0) return rise
  const [half, r] = u >= v ? [b, Math.min(rise, b * 3.2)] : [a, rise]
  const wall = rise
  const g = archY(half, r, (Math.min(u, v) / s) * half) / r
  return D(s) + (wall - D(s)) * g
}
