import { readTracery } from '../tracery/design'
import { LEAF } from '../model/glazing'
import { derive } from '../model/params'
import { piers } from '../model/plan'
import { STATUES } from '../model/statues'
import { CHAPTERS, STORY } from '../model/story'
import { numberSymbol } from '../model/symbols'
import { designById } from '../mosaic/library'
import { choiceFor, raise, shownIn, standingIn, titleOf } from './furnish'
import type { Work } from './work'

const TWELVE = ['peter', 'andrew', 'james', 'john', 'philip', 'bartholomew', 'thomas', 'matthew', 'james-less', 'jude', 'simon', 'paul']
/** Two names of one picture. */
const SAME: Record<string, string> = { ark: 'noe-ark', 'star-of-jacob': 'magi' }, one = (id: string) => SAME[id] ?? id

/** What the church as it stands already says to someone who walks through it: what is told, what is half told, and what is missing. */
export function teaches(w: Work) {
  const r = raise(w), at = new Map<string, string[]>(), put = (id: string, where: string) => at.set(one(id), [...(at.get(one(id)) ?? []), where])
  for (const l of r.lights) for (const id of shownIn(r, w, l)) if (id !== LEAF) put(id, l.id)
  const laid = new Map<string, string[]>()
  for (const s of r.surfaces) { const c = choiceFor(s, w.mosaic); if (c) { const k = c.surface === s.id ? s.name : s.groupName ?? s.name, l = laid.get(c.design) ?? []; if (!l.includes(k)) { laid.set(c.design, [...l, k]); if (c.design.startsWith('scene:')) put(c.design.slice(6), `mosaic: ${k}`) } if (c.beside) put(c.beside.slice(6), `mosaic: ${s.name}`) } }
  const across = (id: string) => id.replace(/north$/, '#').replace(/south$/, 'north').replace(/#$/, 'south')
  const pairs = STORY.map(p => { const a = at.get(one(p.type.scene)) ?? [], b = at.get(one(p.fulfilment.scene)) ?? []; const same = a.find(x => b.includes(x)), over = a.find(x => x.startsWith('aisle') && b.includes(across(x))); return { p, a, b, at: same ? [same] : over ? [over, across(over)] : [a[0], b[0]], how: same ? 'in one window' : over ? 'face to face' : 'apart' } })
  const whole = pairs.filter(x => x.a.length && x.b.length), half = pairs.filter(x => !!x.a.length !== !!x.b.length), none = pairs.filter(x => !x.a.length && !x.b.length)
  const all = standingIn(w), who = [...new Set(all.map(s => s.who))].filter(x => x !== 'none'), name = (id: string) => STATUES.find(s => s.id === id)?.name ?? id
  const d = w.design, g = derive(d), l = r.b.plan, tens = [...at].filter(([, x]) => x.length > 3)
  const counts: [string, number][] = [['free piers round the choir', piers(d, l).filter(p => p[1] < 1 - l.corner && Math.abs(p[0]) < l.g.a + 0.1).length], ['sides of the apse', l.sides], ['chapels round the apse', l.chapels ? l.sides : 0], ['petals of the west rose', readTracery(d.roseWest)?.n ?? d.rosePetals], ['west doors', 3], ['steps to the altar', d.altarSteps], ['candles on the altar', d.altarCandles], ['shafts on a pier', d.pierShafts], ['kings over the doors', d.kings], ['bells', w.belfry.count]]
  return {
    glass: {
      told: whole.map(x => ({ promise: x.p.type.title, fulfilment: x.p.fulfilment.title, at: x.at, stand: x.how, drawnBy: `${x.p.parallel.who} (${x.p.parallel.source})` })),
      halfTold: half.map(x => ({ shown: (x.a.length ? x.p.type : x.p.fulfilment).title, at: (x.a.length ? x.a : x.b)[0], missing: (x.a.length ? x.p.fulfilment : x.p.type).scene })),
      untold: none.map(x => ({ promise: x.p.type.scene, fulfilment: x.p.fulfilment.scene, ...(x.p.rank === 1 ? { note: 'One that no church should be without.' } : {}) })),
      chapters: Object.entries(CHAPTERS).map(([id, c]) => ({ chapter: c.title, pairsTold: whole.filter(x => x.p.chapter === id).length, of: STORY.filter(p => p.chapter === id).length })).filter(c => c.of),
      signs: [...at.keys()].filter(id => !STORY.some(p => one(p.type.scene) === id || one(p.fulfilment.scene) === id)).map(titleOf),
      ...(r.lights.some(l => !l.room) ? { silent: r.lights.filter(l => !l.room).map(l => l.where), why: 'Their lights are too narrow for a picture to be read.' } : {}),
      ...(tens.length ? { oftenRepeated: tens.map(([id, x]) => `${titleOf(id)}: ${x.length} windows`) } : {}),
    },
    saints: { places: all.length, empty: all.filter(s => s.who === 'none').length, standing: Object.fromEntries(who.map(x => [name(x), all.filter(s => s.who === x).length])), apostles: 'The Twelve are counted here with Paul, and without Matthias, who has no statue. The glass has both.', apostlesMissing: TWELVE.filter(x => !who.includes(x)).map(name) },
    mosaics: [...laid].map(([id, where]) => { const m = designById(id)!; return { design: m.name, where, says: m.text, source: m.source, period: m.note } }),
    numbers: counts.filter(([, n]) => n > 0).flatMap(([what, n]) => { const s = numberSymbol(n); return s ? [{ what, n, has: s.title, source: s.source }] : [] }),
    silent: 'A number listed here has this meaning somewhere in the sources. Unless the source names the part, to read it in that part is the choice of whoever designs, and should be said so.', vaultHeightMetres: Number(g.H.toFixed(1)),
  }
}
