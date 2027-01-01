import { m, type BayDesign } from '../model/params'
import { kinAt, lightness, quarryAt } from '../masonry/quarries'
import { lay, type Plan } from '../model/plan'
import { airOf } from '../sound/air'
import { echoTimes } from '../sound/echo'
import { analyse, statusOf, type Status } from './analyse'
import { churchChecks } from './church'
import { isHidden } from './core'

/**
 * What a church may be asked to come through beside its own weight and the wind: an earthquake, a fire, the years. Each is
 * judged only when the design asks for it, by hand methods whose sources and limits stand in trials.sources.md.
 */
export type TrialId = 'quake' | 'fire' | 'years' | 'movement'
export interface Trial { id: TrialId; label: string; safety: number; status: Status; why: string; fix: string }

/** EN 1998-1, Table 3.2: how much each ground magnifies the shaking of the rock, and up to what swing it stays at its height. */
const SHAKEN = { rock: { S: 1, T: 0.4 }, gravel: { S: 1.2, T: 0.5 }, sand: { S: 1.15, T: 0.6 }, clay: { S: 1.35, T: 0.8 } } as const
const G = 9.81
/** Bearings that swing once in three seconds and soak up 15% of critical. */
const SLOW = 3, SOAK = Math.sqrt(10 / (5 + 15)), LONG = 2

/** The steady sideways pull, in shares of the weight, that stands for an earthquake in masonry and in what has a core, and how far bearings move. */
export function pullOf(d: BayDesign, height: number) {
  const { S, T } = SHAKEN[d.soil], a = (d.quake / 100) * S
  if (d.foundation === 'isolated') { const Se = (a * SOAK * 2.5 * T * LONG) / SLOW ** 2; return { stone: Se / 1.5, core: Se / 1.5, moves: Se * G * (SLOW / (2 * Math.PI)) ** 2 } }
  // Stone rocks, and falls only when it has been carried past its edge; a frame sways in its own time.
  const own = 0.05 * height ** 0.75
  return { stone: a / 2, core: Math.max((0.2 * d.quake) / 100, (a * 2.5 * Math.min(1, T / own)) / 1.5), moves: 0 }
}

/** Minutes until a square timber, burning on all four sides, keeps only the share of its section that its load needs. EN 1995-1-2. */
const charred = (side: number, rate: number, need: number) => Math.max(0, ((side * (1 - Math.sqrt(need))) / 2 - 7) / rate)
/** Minutes until bare steel, heated on every side by the standard fire, is at 550 °C and has lost about half its strength. EN 1993-1-2, 4.2.5.1. */
export function softens(shape = 100) {
  let t = 0, steel = 20
  while (steel < 550 && t < 7200) { t += 5; const gas = 20 + 345 * Math.log10((8 * t) / 60 + 1), heat = 25 * (gas - steel) + 0.7 * 5.67e-8 * ((gas + 273) ** 4 - (steel + 273) ** 4); steel += (shape * heat * 5) / (600 * 7850) }
  return t / 60
}
const WALLS = 120
export const roofBurns = (d: BayDesign) => Math.max(d.roofGuard === 'divided' ? WALLS : 0, d.roofFrame === 'steel' ? softens() : d.roofFrame === 'glulam' ? charred(250, 0.7, 0.3) : charred(250, 0.55, 0.3))
/** Stone this thick round a steel or concrete heart keeps the fire from it for four hours; less is trusted with two. */
const coreBurns = (d: BayDesign) => (m(d.facing) >= 0.064 || ![d.pierCore, d.vaultCore, d.flyerCore, d.buttressCore, d.towerCore].some(c => c === 'concrete' || c === 'steel') ? 240 : 120)

/** How long what is hidden may be left alone. See the notes: only the first is a figure from a code. */
export const YEARS = { ordinary: 100, stainless: 500, stone: 800 } as const

/** How much a long church grows and shrinks between winter and summer, mm, if its stone follows 30 °C. */
const GROWS = { limestone: 8, sandstone: 10, brick: 6, granite: 8, marble: 8, oak: 5, concrete: 10, steel: 12 } as const
export const movement = (d: BayDesign, length: number) => length * (d.pierCore === 'concrete' || d.pierCore === 'steel' ? GROWS[d.pierCore] : GROWS[kinAt(d, 'wall') as keyof typeof GROWS] ?? 8) * 30 / 1000

/** What is borne against what was asked. What is borne in full reads 1.6 or more, clear of the line at 1.5, so that no one goes on thickening for it. */
const asked = (borne: number, ask: number) => (borne >= ask ? 1.6 : 1.5) * (borne / ask)

export function trials(d: BayDesign, l: Plan = lay(d)): Trial[] {
  const out: Trial[] = [], g = l.g, hidden = isHidden(d) && [d.pierCore, d.vaultCore, d.flyerCore, d.buttressCore, d.towerCore].some(c => c !== 'solid' && c !== 'ornament')
  const add = (id: TrialId, label: string, v: number, why: string, close: string, bad: string, fix: string) => { const safety = Math.min(20, Math.max(0, Number.isFinite(v) ? v : 20)), status = statusOf(safety); out.push({ id, label, safety, status, why: status === 'stands' ? why : status === 'risk' ? close : bad, fix }) }
  if (d.quake > 0) {
    const pull = pullOf(d, g.H), still = { ...d, wind: 0 }, parts = [...analyse(still, d.pierCore === 'solid' ? pull.stone : pull.core).checks.filter(c => ['vault', 'wall', 'pier', 'buttress', 'flyer'].includes(c.part)), ...churchChecks(still, [], l, d.towerCore === 'solid' ? pull.stone : pull.core).checks.filter(c => c.part === 'tower' || c.part === 'spire')]
    const low = parts.reduce((a, b) => (b.safety < a.safety ? b : a)), what = low.label.toLowerCase(), eased = pull.moves ? ` On its bearings the church stays nearly still while the ground moves ${Math.round(pull.moves * 1000)} mm under it.` : ''
    const by = Math.round(d.quake), tied = d.pierCore !== 'solid' && d.buttressCore !== 'solid' && d.towerCore !== 'solid'
    add('quake', 'Earthquake', low.safety, `Shaken by ${by}% of gravity it stands.${eased}`, `Shaken by ${by}% of gravity it stays up, but joints open and it will need mending. Nearest to the edge: ${what}.${eased}`, `Shaken by ${by}% of gravity it falls. First over the edge: ${what}.${eased}`,
      tied && pull.moves ? `Thicken what is nearest to the edge (${what}), use a stronger stone, or lower what stands on it.` : pull.moves ? 'Press the stones together with tendons, or give the piers, buttresses and towers a core.' : `Set the church on bearings${tied ? ', or thicken what is nearest to the edge' : ', press its stones together with tendons, or give the piers, buttresses and towers a core'}.`)
  }
  if (d.fireFor > 0) {
    const roof = roofBurns(d), core = hidden ? coreBurns(d) : 240, least = Math.min(roof, core), at = Math.round(d.fireFor), frame = d.roofFrame === 'steel' ? 'Bare steel in the roof softens' : 'The timbers of the roof are burnt through'
    add('fire', 'Fire', asked(least, d.fireFor), `It bears a fire of ${at} minutes. ${d.roofGuard === 'divided' ? 'Fire walls and mist hold a fire in the roof to one part of it.' : 'The stone vault keeps a fire in the roof out of the church.'}`, roof <= core ? `${frame} after about ${Math.round(roof)} minutes, short of the ${at} asked for.` : `The stone round the cores keeps the fire from them for ${core} minutes, short of the ${at} asked for.`,
      roof <= core ? `${frame} after about ${Math.round(roof)} minutes, far short of the ${at} asked for, and it falls on the vault.` : `The stone round the cores keeps the fire from them for ${core} minutes, far short of the ${at} asked for.`, roof <= core && d.roofGuard === 'none' ? 'Divide the roof space with fire walls, and give it mist and detectors.' : 'Ask for less, or keep more stone round the cores.')
  }
  if (d.lasts > 0) {
    const steel = hidden || d.foundation !== 'footings', most = steel ? YEARS[d.hiddenSteel] : YEARS.stone, at = Math.round(d.lasts), iron = d.hiddenSteel === 'ordinary' ? 'Ordinary steel' : 'Stainless steel'
    add('years', 'The years', asked(most, d.lasts), steel ? `${iron} hidden in it is trusted for ${most} years, and ${at} are asked for.` : `Stone and oak with no steel inside have stood ${most} years, and ${at} are asked for.`, steel ? `${iron} is trusted for ${most} years, short of the ${at} asked for. After that it may rust and split the stone.` : `No Gothic church has yet stood the ${at} years asked for.`, steel ? `${iron} is trusted for only ${most} years of the ${at} asked for. Rust swells and splits the stone round it.` : `No Gothic church has come near the ${at} years asked for.`, steel && d.hiddenSteel === 'ordinary' ? 'Use stainless steel, or leave the stone solid.' : steel ? 'Leave the stone solid, or ask for fewer years.' : 'Ask for fewer years.')
    if (hidden) { const long = Math.max(l.length, 1), grows = Math.round(movement(d, long)), free = d.moveJoints === 'hidden'
      add('movement', 'Heat and cold', free ? 3 : asked(30, long), free ? `Joints behind the piers take up the ${grows} mm that the church grows from winter to summer.` : 'It is short enough to grow and shrink in one piece.', `From winter to summer it grows by about ${grows} mm, and nothing lets it. Lime mortar would share that among its joints, but a frame gathers it in a few cracks.`, `From winter to summer it grows by about ${grows} mm over ${Math.round(long)} m, and nothing lets it. Lime mortar would share that among its joints, but a frame gathers it in a few cracks.`, 'Hide joints for movement behind the piers.') }
  }
  return out
}

/** How much light each glass lets through. Estimates for painted glass with its lead: blue and ruby are deep, and grisaille is mostly white. */
const THROUGH = { cobalt: 0.1, ruby: 0.08, grisaille: 0.35 } as const
/** What the senses find inside: the middle daylight as a share of the light out of doors, and seconds for a sound to die away. */
export function senses(d: BayDesign, l: Plan = lay(d)) {
  const g = l.g, air = airOf(l), bays = (air.length + 2 * (l.south - l.corner)) / g.L, high = 2 * g.arcHalf * d.windowWidth * (g.H - g.triTop) * 0.78, low = 2 * g.arcHalf * Math.min(0.85, d.windowWidth) * g.arcadeTop * 0.55
  const glass = 2 * bays * (high + low), skin = air.surface / 1.6, own = quarryAt(d, 'wall'), pale = own ? 0.51 * lightness(own.tone) : d.pierStone === 'brick' || d.pierStone === 'oak' ? 0.3 : 0.45
  return { daylight: (0.7 * THROUGH[d.glass] * (high * 65 + low * 55) / (high + low) * glass) / (skin * (1 - pale * pale)), echo: echoTimes(air)[2], glass }
}
