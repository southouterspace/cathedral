import { analyseModern, towerAsk, type ModernAnalysis, type ModernPart } from './analyse'
import { MODERN_DEFAULT, MODERN_PRESETS, type ModernDesign } from './design'
import { MODERN } from './materials'
import { tower } from './tower'

/** Each part is brought to just past "stands": strong enough, and no heavier than that. */
const AIM = 1.62, ENOUGH = 1.5
export interface Marvel { design: ModernDesign; analysis: ModernAnalysis; changed: (keyof ModernDesign)[]; sound: boolean }

const bound = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const neat = (v: number) => { const step = v < 0.1 ? 0.001 : v < 1 ? 0.01 : 0.05; return Number((Math.ceil(v / step - 1e-6) * step).toFixed(3)) }

/**
 * Keeps the spans, heights, shapes and materials that were asked for and finds the thickness of everything, thinning what
 * is idle as well as strengthening what is weak. A material is changed only when no thickness of it would do.
 */
export function marvel(from: ModernDesign): Marvel {
  let d: ModernDesign = { ...from, forks: Math.round(bound(from.forks, 1, 3)) }, a = analyseModern(d), best: { d: ModernDesign; a: ModernAnalysis } | null = null
  const cost = (x: ModernDesign) => x.structure === 'hall' ? x.archFoot * x.archCrown + (MODERN[x.archMaterial].kind === 'steel' ? x.archTube ** 2 * 20 : 0) + x.vaultThickness * 10 : x.columnDiameter ** 2 + x.vaultThickness * 10 + (x.towerHeight ? (MODERN[x.towerMaterial].kind === 'steel' ? x.towerTube ** 2 * 12 : x.towerWall * x.towerWidth) : 0)
  const keep = () => { if (a.safety >= ENOUGH && (!best || cost(d) < cost(best.d))) best = { d, a } }
  keep()
  for (let turn = 0; turn < 24; turn++) {
    const safe = (p: ModernPart) => a.checks.find(c => c.part === p)?.safety ?? AIM
    /** How much to scale something by, when the margin grows as its `power`. */
    const by = (s: number, power: number) => bound((AIM / Math.max(0.05, s)) ** (1 / power), 0.85, 1.4)
    const n: ModernDesign = { ...d }, stone = MODERN[d.towerMaterial].kind === 'stone'
    if (d.structure === 'forest') {
      const k = Math.max(by(safe('column'), 2.2), by(safe('sway'), 3.5), by(safe('branch'), 2.2) * (d.branching >= 1.5 ? 1 : 0.9))
      n.columnDiameter = bound(d.columnDiameter * k, d.height / 45, d.height / 6); n.aisleDiameter = bound(d.aisleDiameter * k, d.aisleHeight / 45, d.aisleHeight / 6)
      n.branching = bound(d.branching * (by(safe('branch'), 1.2) / Math.max(1, k * k * 0.8)), 0.8, 1.6)
      n.vaultThickness = bound(d.vaultThickness * by(safe('vault'), 1.3), d.roof === 'glass' ? 0.06 : 0.12, 1.2)
      if (safe('vault') < 1 && turn > 1 && d.forks < 3) { n.forks = d.forks + 1; n.vaultThickness = d.vaultThickness }
      if (d.towerHeight > d.towerFrom + 5) {
        const wall = by(Math.min(safe('tower'), safe('motion') * 1.05), 1)
        if (MODERN[d.towerMaterial].kind === 'steel') n.towerTube = bound(d.towerTube * by(Math.min(safe('tower'), safe('motion') * 1.05), 1.8), 0.15, 2)
        else n.towerWall = bound(d.towerWall * wall, 0.3, d.towerWidth / 14)
        // Tendons help a light tower that the wind would open, and burden a heavy one: try both ways.
        if (stone && safe('tower') < ENOUGH) {
          const trial = (p: number) => tower(towerAsk({ ...d, prestress: p })).shaft, more = Math.min(MODERN[d.towerMaterial].comp * 0.45, Math.max(1, d.prestress * 1.3)), less = d.prestress > 0.5 ? d.prestress * 0.7 : 0
          n.prestress = [more, less].reduce((p, q) => (trial(q) > trial(p) + 1e-3 ? q : p), d.prestress)
        }
        if ((safe('tower') < 1.2 || safe('motion') < 1.2) && turn > 3) n.towerWidth = Math.min(d.towerWidth * 1.08, d.naveSpan * 1.6)
        if (safe('motion') < ENOUGH && turn > 2) n.damper = Math.min(0.02, d.damper + 0.0025)
        n.crossingDiameter = Math.max(n.columnDiameter, bound(d.crossingDiameter * by(safe('crossing'), 2), d.towerFrom / 45, d.towerFrom / 6))
      }
    } else {
      const k = Math.max(by(safe('arch'), 1.6), by(safe('sway'), 2.6))
      n.archFoot = bound(d.archFoot * k, d.naveSpan / 120, d.naveSpan / 6); n.archCrown = bound(d.archCrown * k, d.naveSpan / 160, d.naveSpan / 8)
      const open = MODERN[d.archMaterial].kind === 'steel'
      if (open) n.archTube = bound(d.archTube * by(safe('arch'), 1.6), 0.08, n.archCrown / 4)
      if (d.archWall > 0 && !open) n.archWall = bound(d.archWall * Math.sqrt(k), 0.15, n.archCrown / 3)
      if (MODERN[d.archMaterial].kind === 'stone' && safe('arch') < ENOUGH) n.prestress = Math.min(MODERN[d.archMaterial].comp * 0.4, Math.max(1, d.prestress * 1.2))
      n.vaultThickness = bound(d.vaultThickness * by(safe('vault'), 1.6), 0.06, 1)
    }
    n.glassThickness = bound(d.glassThickness * by(safe('glass'), 2), 0.012, 0.06)
    if (safe('glass') < 1.2 && d.glassThickness >= 0.06) n.paneWidth = d.paneWidth * 0.85
    const g = by(safe('ground'), d.foundation === 'piles' ? 1.4 : 2)
    if (d.foundation === 'piles' && g > 1 && d.pileLength < 60) n.pileLength = Math.min(60, d.pileLength * g); else n.footing = bound(d.footing * g, 2, d.bayLength * 1.2)
    if (d.foundation === 'spread' && safe('ground') < 1 && n.footing >= d.bayLength * 1.19) n.foundation = 'piles'
    if (d.foundation === 'piles' && safe('ground') < 1 && d.pileLength >= 60) n.pileDiameter = Math.min(2.5, d.pileDiameter * 1.15)
    // Out of room: reach for something stronger.
    // A tall stone tower is crushed by its own height, which no thickness cures.
    if (turn > 3 && turn % 4 === 0 && safe('tower') < 1.4 && d.towerWall >= d.towerWidth / 14.5) { n.towerMaterial = d.towerMaterial === 'sandstone' || d.towerMaterial === 'limestone' ? 'granite' : 'concreteC80'; n.towerWall = d.towerWidth / 30 }
    if (turn > 9 && (turn - 10) % 4 === 0 && a.safety < 1.2) {
      const p = a.worst.part
      if (d.structure === 'forest' && (p === 'column' || p === 'branch' || p === 'crossing' || p === 'sway')) n.columnMaterial = d.columnMaterial === 'concreteC80' ? 'steelS460' : 'concreteC80'
      if (p === 'arch' || (p === 'sway' && d.structure === 'hall')) { n.archMaterial = d.archMaterial === 'concreteC80' ? 'steelS460' : 'concreteC80'; if (n.archMaterial === 'steelS460') n.archTube = n.archCrown / 7; else n.archWall = n.archCrown / 5 }
    }
    for (const k of Object.keys(n) as (keyof ModernDesign)[]) if (typeof n[k] === 'number' && n[k] !== d[k]) (n as unknown as Record<string, number>)[k] = k === 'forks' ? n.forks : k === 'damper' ? n.damper : neat(n[k] as number)
    if (JSON.stringify(n) === JSON.stringify(d)) break
    const was: number = a.safety
    d = n; a = analyseModern(d); keep()
    if (best && turn > 5 && a.safety >= ENOUGH && Math.abs(a.safety - was) < 0.02) break
  }
  const end: { d: ModernDesign; a: ModernAnalysis } = best ?? { d, a }
  return { design: end.d, analysis: end.a, changed: (Object.keys(from) as (keyof ModernDesign)[]).filter(k => from[k] !== end.d[k]), sound: end.a.status === 'stands' }
}

export interface Wish { structure: ModernDesign['structure']; span: number; height: number; /** Top of the tower, or 0 for none. */ tower?: number; /** Steel and glass instead of concrete and stone. */ steel?: boolean }
/**
 * A whole church from a span and a height. The forest takes Gaudí's proportions, in which half the nave's span is the
 * module: aisles and bays one module wide, and aisles two thirds as high as the nave.
 */
export function dream(w: Wish, base: Partial<ModernDesign> = {}): Marvel {
  const forest = w.structure === 'forest', like = MODERN_PRESETS.find(p => p.id === (w.steel ? (forest ? 'steel' : 'light') : forest ? 'sagrada' : 'hall'))!.design, u = w.span / 2, s = w.span / like.naveSpan, h = w.height / like.height, tower = forest ? w.tower ?? 0 : 0
  const from = tower ? Math.max(w.height * 1.3, w.height + 10) : 0
  return marvel({
    ...like, ...(forest || w.steel ? {} : { archMaterial: MODERN_DEFAULT.archMaterial }), naveSpan: w.span, height: w.height, bayLength: forest ? u : Math.max(5, w.span / 10), aisleSpan: forest ? u : 0, aisleHeight: (w.height * 2) / 3,
    columnDiameter: like.columnDiameter * Math.sqrt(s * h), aisleDiameter: like.aisleDiameter * Math.sqrt(s * h), archFoot: like.archFoot * s, archCrown: like.archCrown * s, archTube: like.archTube * s, footing: like.footing * s,
    towerHeight: tower > from + 5 ? tower : 0, towerFrom: from, towerWidth: w.span * (w.steel ? 1.65 : 1.2), towerTube: like.towerTube * s, towerTop: Math.max(4, w.span * 0.4), towerMaterial: w.steel ? 'steelS460' : tower > 450 ? 'concreteC80' : tower > 200 ? 'granite' : 'sandstone', towerWall: 0.45 * Math.max(1, tower / 172), crossingDiameter: like.crossingDiameter * Math.sqrt(s * h), ...base,
  })
}
