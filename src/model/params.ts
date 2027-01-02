import type { CorpusId, CrossForm } from './crucified'
import type { SanctuaryDesign } from '../sanctuary/design'
import type { SeatingDesign } from '../seating/design'
import type { Stages } from '../belfry/stage'
import type { ChapelsDesign } from '../chapels/design'
import type { HeightsDesign } from '../heights/design'
import type { MasonryDesign } from '../masonry/design'
/** Lengths are stored in pieds du roi: the numbers a medieval mason would have chosen. */
export const PIED = 0.3248
export const m = (pieds: number) => pieds * PIED

import type { StatueFinish } from './finishes'

export type Stone = 'limestone' | 'sandstone' | 'brick' | 'granite' | 'marble' | 'oak'
export type Soil = 'rock' | 'gravel' | 'sand' | 'clay'
export type Scheme = 'quadratum' | 'triangulum' | 'free'

export interface BayDesign {
  /** How people climb to the upper parts. Left out, no way up is built. */
  heights?: HeightsDesign
  /** How the stone is cut and laid. Left out, it is solid ashlar of the plain kind. */
  masonry?: MasonryDesign
  /** What the chapels hold. Left out, each has its altar and no more. */
  chapels?: ChapelsDesign
  /** Where the people and the clergy sit. It is kept beside the design and joins it to be built. */
  seating?: SeatingDesign
  /** The altar and what stands round it. Kept beside the design, and joined to it only to be built. */
  sanctuary?: SanctuaryDesign
  /** The bell stage and the tops of the west towers. Left out, they are of the plain kind. */
  stage?: Stages
  /** True where the ground is shaped, so that the church stands on a platform and brings no paving of its own beyond its doors. */
  land?: true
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
  /** Width of the core under its capital, in hundredths of its width at the foot. */
  pierTop: number
  /** Flutes cut in the core at its foot and at its top; 0 leaves it round. Where they differ, one set runs out as the other begins. */
  flutesFoot: number
  flutesTop: number
  /** Depth of a flute against half its width. */
  fluteDepth: number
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
  vaultStone: 'limestone' | 'sandstone' | 'brick' | 'tufa'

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

  // ---- Waves in the outer walls of the aisles; see wave/wave.ts. 0 is a straight wall.
  /** How far the wall swells outwards between its buttresses, at the ground and at its head. Below 0 it swells inwards. */
  waveFoot: number
  waveTop: number
  /** Swells in a bay, at the foot and at the top. */
  waveCount: number
  waveCountTop: number
  /** How far the crests are slid along the wall, away from the crossing, in hundredths of what the bay allows. */
  waveSlideFoot: number
  waveSlideTop: number
  /** From -100, narrow crests, to 100, broad ones. */
  waveBreadth: number
  /** 0 sends every swell the same way, 100 sends them out and in by turns. */
  waveBoth: number
  /** Length beside each pier line where the wall stays straight. */
  waveRest: number
  /** How far the uprights bow out at half their height. */
  waveBow: number

  // ---- What stands unseen inside. The faces are stone and wood whatever is chosen here; see structure/core.ts.
  /** The heart of the piers and of the wall above them. */
  pierCore: 'solid' | 'concrete' | 'steel' | 'tendons'
  vaultCore: 'solid' | 'concrete' | 'tendons'
  /** Flyers may also carry nothing but themselves. */
  flyerCore: 'solid' | 'concrete' | 'tendons' | 'ornament'
  buttressCore: 'solid' | 'concrete' | 'tendons'
  /** West towers and their spires. */
  towerCore: 'solid' | 'concrete' | 'steel' | 'tendons'
  /** Waved walls. Their uprights are straight lines, so a tendon can run inside them. */
  waveCore: 'solid' | 'tendons'
  /** The frame of the roof, above the vaults and under the lead. */
  roofFrame: 'oak' | 'glulam' | 'steel'
  foundation: 'footings' | 'piles' | 'isolated'
  /** Thickness of the stone round a core. */
  facing: number
  /** Share of a concrete core that is steel bar, in hundredths. */
  rebar: number
  /** How hard tendons press the stones together, MPa. */
  squeeze: number
  /** What every bar, tendon and column hidden in the church is made of. */
  hiddenSteel: 'ordinary' | 'stainless'
  /** Mist, detection and walls that stop a fire in the roof space. */
  roofGuard: 'none' | 'divided'
  /** Joints that let a long church move, behind a pier or a buttress. */
  moveJoints: 'none' | 'hidden'

  // ---- What the church is asked to come through. 0 asks nothing, and then nothing is judged; see structure/trials.ts.
  /** Shaking of the rock below, in hundredths of gravity. */
  quake: number
  /** Minutes that a fire may burn before anything falls. */
  fireFor: number
  /** Years it must serve before what is hidden has to be opened up. */
  lasts: number

  soil: Soil
  footingSpread: number
  /** Mean wind at roof level, km/h. */
  wind: number

  // ---- The plan of the whole church. Bays are counted from the crossing outwards.
  naveBays: number
  choirBays: number
  transeptBays: number
  apseSides: number
  /** Depth of the chapels round the apse, against their usual size. 0 leaves a plain wall. */
  chapelDepth: number

  // ---- West front, towers and spires
  portalDepth: number
  portalOrders: number
  portalGable: number
  roseSize: number
  rosePetals: number
  roseRings: number
  /** A rose drawn by hand for the west front, as src/tracery writes it. Empty for the wheel of petals. */
  roseWest: string
  /** The same for both arms. */
  roseArms: string
  kings: number
  /** Ground to the parapet of the west towers. */
  towerHeight: number
  belfryLights: number
  /** Thickness of the walls of the west towers. */
  towerWall: number
  spireHeight: number
  crossingPier: number
  flecheHeight: number

  // ---- A dome over the crossing, in place of its vault and its flèche; see dome/dome.ts.
  dome: 'no' | 'yes'
  /** Its plan, from the drum to the lantern. */
  domePlan: 'round' | 'eight' | 'twelve' | 'sixteen'
  /** The dark storey behind the roofs: arches round it, and rows of them, one above another. 0 arches leaves a plain wall. */
  domeArches: number
  domeTiers: number
  /** Height of the drum that stands clear of the roofs, and the thickness of its wall. */
  domeDrum: number
  domeWall: number
  domeWindows: number
  domeWindowShape: 'arched' | 'round'
  /** Width of a window against the room it has. */
  domeWindowWidth: number
  domeWindowRise: number
  domeWindowLights: number
  /** What stands between the windows outside. */
  domeOrder: 'plain' | 'shafts' | 'columns' | 'pilasters'
  /** Rise of the curve seen from below over its half span: 1 is a half circle. */
  domeRise: number
  domeInside: 'smooth' | 'ribs' | 'gores' | 'coffers' | 'star'
  /** How many ribs, gores, coffers in a ring, or crossing arches. */
  domeRibs: number
  /** How far the ribs stand out, or how deep the gores and coffers are sunk. */
  domeRibDepth: number
  /** Thickness of the shell. */
  domeShell: number
  /** One shell seen from both sides, or a second over it. */
  domeShells: 'one' | 'two'
  domeOuterRise: number
  /** How far the outer shell swells beyond its foot before it closes, in hundredths of its half width. */
  domeSwell: number
  domeCover: 'lead' | 'tile' | 'stone'
  domeOuterRibs: number
  /** The round opening at the top. 0 closes it. */
  domeEye: number
  domeLantern: number
  /** Spirelets on the four corners of the square it stands on. */
  domePinnacles: number
  /** What ties its foot together, out of sight. */
  domeChain: 'none' | 'oak' | 'iron' | 'steel'

  // ---- Carving, the same wherever it recurs
  leafRows: number
  leafCount: number
  leafCurl: number
  capitalSize: number
  baseSize: number
  ringSize: number
  stringSize: number
  ribShape: 'roll' | 'keel' | 'chamfer'
  crockets: number
  barRoll: number

  // ---- The saints
  statueStone: StatueFinish
  statueInside: StatueFinish
  /** 0 fresh from the workshop, 1 after eight centuries. */
  statueAge: number
  /** Places where the user has chosen for themselves; see saints.ts. */
  saints: string
  /** Windows whose subjects the user has chosen; see glazing.ts. */
  pictures: string
  /** Parts that are shaped by themselves; see own.ts. */
  own: string
  /** Places of their own for the masterworks; see build/great.ts. */
  great: 'yes' | 'no'
  /** The twelve crosses of the consecration, on the walls of the aisles. */
  crosses: 'yes' | 'no'
  /** Circles, squares and triangles drawn over the building; see compass.ts. */
  drawn: string

  // ---- What the church is furnished with
  choirScreen: 'rood' | 'screen' | 'open'
  /** How Christ is shown on the Cross, and what cross he hangs on. */
  corpus: CorpusId | 'simple'; cross: CrossForm
  altarSteps: number
  altarCandles: number
  stalls: 'yes' | 'no'
  labyrinth: 'yes' | 'no'
  /** How the labyrinth is drawn, as src/labyrinth/design.ts writes it. Empty is that of Chartres. */
  maze: string
  corona: number
  floorPattern: 'plain' | 'chequer' | 'cosmati'
}

export const DEFAULT: BayDesign = {
  scheme: 'quadratum', naveSpan: 48, aisleSpan: 24, bayLength: 24, vaultHeight: 110,
  figureLow: 0.25, figureMid: 0.5, figureHigh: 0.75,
  arcadeShare: 0.4, triforiumShare: 0.12,
  pierDiameter: 5, pierTop: 100, flutesFoot: 0, flutesTop: 0, fluteDepth: 0.5, pierShafts: 4, shaftDiameter: 1.1, pierStone: 'limestone',
  arcadeRise: 1.75, wallThickness: 4.5, mouldings: 2,
  triforiumArches: 4, triforiumRise: 1.7,
  lights: 2, foils: 8, windowWidth: 0.74, windowRise: 1.73, tracery: 0.75, glass: 'cobalt',
  vaultRise: 1.25, webThickness: 0.8, ribDepth: 1.1, vaultStone: 'limestone',
  flyerTiers: 2, flyerDepth: 3, flyerWidth: 3, flyerSlope: 38, flyerReach: 0.88,
  buttressDepth: 15, buttressWidth: 6, pinnacleHeight: 16, buttressStone: 'limestone',
  waveFoot: 0, waveTop: 0, waveCount: 1, waveCountTop: 1, waveSlideFoot: 0, waveSlideTop: 0, waveBreadth: 0, waveBoth: 0, waveRest: 1.5, waveBow: 0, waveCore: 'solid',
  pierCore: 'solid', vaultCore: 'solid', flyerCore: 'solid', buttressCore: 'solid', towerCore: 'solid', roofFrame: 'oak', foundation: 'footings', facing: 0.4, rebar: 2, squeeze: 2, hiddenSteel: 'ordinary', roofGuard: 'none', moveJoints: 'none', quake: 0, fireFor: 0, lasts: 0,
  soil: 'gravel', footingSpread: 1.7, wind: 120,
  naveBays: 7, choirBays: 3, transeptBays: 2, apseSides: 7, chapelDepth: 1,
  portalDepth: 9, portalOrders: 5, portalGable: 1, roseSize: 0.86, rosePetals: 12, roseRings: 2, roseWest: '', roseArms: '', kings: 16, towerHeight: 190, belfryLights: 2, towerWall: 3.5, spireHeight: 130, crossingPier: 1.35, flecheHeight: 100,
  dome: 'no', domePlan: 'eight', domeArches: 16, domeTiers: 2, domeDrum: 20, domeWall: 3, domeWindows: 16, domeWindowShape: 'arched', domeWindowWidth: 0.6, domeWindowRise: 1.6, domeWindowLights: 1, domeOrder: 'shafts',
  domeRise: 1.48, domeInside: 'ribs', domeRibs: 8, domeRibDepth: 1, domeShell: 2, domeShells: 'two', domeOuterRise: 1.6, domeSwell: 0, domeCover: 'lead', domeOuterRibs: 8, domeEye: 6, domeLantern: 20, domePinnacles: 20, domeChain: 'iron',
  leafRows: 2, leafCount: 16, leafCurl: 1, capitalSize: 1, baseSize: 1, ringSize: 1, stringSize: 1, ribShape: 'roll', crockets: 1, barRoll: 1,
  statueStone: 'limestone', statueInside: 'paintedWood', statueAge: 0.4, saints: '', pictures: '', own: '', great: 'yes', crosses: 'yes', drawn: '',
  choirScreen: 'rood', corpus: 'suffering', cross: 'gothic', altarSteps: 3, altarCandles: 6, stalls: 'yes', labyrinth: 'yes', maze: '', corona: 12, floorPattern: 'chequer',
}

/** The whole church carried from within, its flyers left as ornament. */
export const WITHIN = { pierCore: 'concrete', vaultCore: 'concrete', flyerCore: 'ornament', buttressCore: 'concrete', towerCore: 'concrete', waveCore: 'tendons', roofFrame: 'steel', foundation: 'piles' } as const satisfies Partial<BayDesign>
/** Stone on stone, oak under lead, as the period built. */
export const SOLID = { pierCore: 'solid', vaultCore: 'solid', flyerCore: 'solid', buttressCore: 'solid', towerCore: 'solid', waveCore: 'solid', roofFrame: 'oak', foundation: 'footings' } as const satisfies Partial<BayDesign>

/** Approximate bays, read from published sections. They calibrate the model; they are not surveys. */
export const PRESETS: { id: string; name: string; note: string; design: BayDesign }[] = [
  { id: 'quadratum', name: 'Ad quadratum', note: 'A church grown from the square', design: DEFAULT },
  {
    id: 'triangulum', name: 'Ad triangulum', note: 'A church grown from the equilateral triangle',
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
  {
    id: 'paris', name: 'After Paris', note: 'Notre-Dame. Vault 33 m, towers 69 m, no spires. One aisle a side here, where Paris has two',
    design: {
      ...DEFAULT, scheme: 'free', naveSpan: 40, aisleSpan: 20, bayLength: 18, vaultHeight: 101.5,
      arcadeShare: 0.36, triforiumShare: 0.19, pierDiameter: 4.4, pierShafts: 0, wallThickness: 4,
      triforiumArches: 3, triforiumRise: 1.5, lights: 2, foils: 6, windowWidth: 0.7, windowRise: 1.6, tracery: 1, vaultRise: 1.25, arcadeRise: 1.5,
      flyerTiers: 1, flyerDepth: 3.6, flyerWidth: 3.2, flyerSlope: 36, flyerReach: 0.7,
      buttressDepth: 17, buttressWidth: 6, pinnacleHeight: 14,
      naveBays: 10, choirBays: 4, transeptBays: 2, apseSides: 7, chapelDepth: 0.6, crossingPier: 1.5,
      kings: 28, towerHeight: 212, spireHeight: 0, flecheHeight: 140, portalGable: 0.4, rosePetals: 12, roseRings: 2, labyrinth: 'no',
    },
  },
  {
    id: 'cologne', name: 'After Cologne', note: 'Begun 1248. Vault 43 m, spires 157 m. One aisle a side here, where Cologne has two',
    design: {
      ...DEFAULT, scheme: 'free', naveSpan: 46, aisleSpan: 23, bayLength: 23, vaultHeight: 133.5,
      arcadeShare: 0.42, triforiumShare: 0.13, pierDiameter: 5.6, pierShafts: 12, shaftDiameter: 0.8, wallThickness: 4.4, mouldings: 3,
      triforiumArches: 4, lights: 4, foils: 6, windowWidth: 0.86, windowRise: 1.73, tracery: 0.55, vaultRise: 1.35,
      flyerTiers: 2, flyerDepth: 3.2, flyerWidth: 3.2, flyerSlope: 40, flyerReach: 0.88,
      buttressDepth: 19, buttressWidth: 7, pinnacleHeight: 34,
      naveBays: 7, choirBays: 5, transeptBays: 4, apseSides: 7, chapelDepth: 1.2,
      kings: 0, portalGable: 1.6, towerHeight: 268, towerWall: 6, spireHeight: 216, flecheHeight: 146, rosePetals: 12, crockets: 1.4, labyrinth: 'no',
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

/** A bay of another length in the same church: the storeys, capitals and springings stay level with its neighbours. */
export function bayOf(d: BayDesign, L: number, patch: Partial<Dims> = {}): Dims {
  const g = derive(d), q = derive({ ...d, bayLength: L / PIED })
  return { ...q, H: g.H, capital: g.capital, arcadeRise: g.arcadeRise, aisleRise: g.aisleRise, ...patch }
}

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
