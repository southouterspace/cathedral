import { readFileSync } from 'node:fs'
import { titulus } from './letters.mjs'
const here = f => readFileSync(new URL(f, import.meta.url), 'utf8')
export const HEAD = { scale: 1.07, tilt: 5, yaw: -5, x: 0, y: -0.012, z: 1.708 }
export const PLINTH = 0.1

/** Parts every saint shares. `flip` carves the whole figure the other way round, except its name. `head` says how the head is set on the neck, which the build needs to find the eyes again. */
function common({ head, title, flip, halo = 0.165, feet = true, neck = true }) {
  const h = { ...HEAD, ...head }
  return `def hd(m) = m | scale(${h.scale}) | rot(${h.tilt}, 0, ${h.yaw}) | move(${h.x}, ${h.y}, ${h.z})
def st(m) = m${flip ? ' | scale(-1, 1, 1)' : ''} | mat("stone", color=(0.80, 0.75, 0.66), roughness=0.85, vary=0)
skin_head = headskin(FACE) | hd() | st()
${neck ? 'skin_neck = tube([(0, 0.02, 1.47), (0, 0.012, 1.56), (0, 0.005, 1.67)], [0.056, 0.050, 0.052], segs=40) | st()' : ''}
${feet ? 'skin_feet = join(foot(1) | rot(0, 0, 14) | move(0.085, -0.115, 0), foot(-1) | rot(0, 0, -14) | move(-0.075, -0.105, 0)) | st()' : ''}
${halo ? `gold_nimbus = nimbus(${halo}) | move(${h.x}, 0.078, ${h.z + 0.01}) | st()` : ''}
stone_plinth = plinth(${PLINTH}) | move(0, 0, ${-PLINTH}) | st()
gold_title = ${titulus(title, 0.036, -PLINTH + 0.013, -0.2825)}${flip ? ' | scale(-1, 1, 1)' : ''} | st()
`
}
const v = p => `(${p.join(', ')})`
const ears = 'skin_ears = join(ear(1), ear(-1)) | hd() | st()\n'
const robe = `tunic_body = tunic(0.045) | st()
tunic_neckband = neckband() | st()
gold_belt = belt() | st()
`
/** Tunic and mantle, after the Roman pallium that carvers gave Apostles and prophets. */
const pallium = ears + robe + 'mantle_main = mantle() | st()\n'
const hair = (top, beard) => `hair_top = ${top} | hd() | st()\n${beard ? `hair_beard = ${beard} | hd() | st()\n` : ''}`
/** Sleeves run shoulder, elbow, wrist. The right arm shows the tunic, the left is wrapped in the mantle. */
const right = (E, W, cloth = 'tunic', r = '[0.060, 0.074, 0.064, 0.058, 0.056]') => `${cloth}_rsleeve = sleeve((-0.120, 0.012, 1.425), ${v(E)}, ${v(W)}, ${r}, 26, 0.013) | st()\n`
const left = (E, W, cloth = 'mantle', r = '[0.064, 0.086, 0.078, 0.072, 0.066]') => `${cloth}_lsleeve = sleeve((0.120, 0.012, 1.425), ${v(E)}, ${v(W)}, ${r}, 24, 0.015) | st()\n`
const drop = 'mantle_cascade = cascade((0.245, 0.165), -0.035, (1.075, 1.045), -0.215, 0.52, 2.5) | st()\n'
/** Places hands and what they hold: [part, expression] pairs made in the space of the hand. */
const place = (fn, args, items) => items.map(([n, e]) => `${n} = ${e} | ${fn}(${args}) | st()\n`).join('')
const RE = [-0.245, 0.02, 1.14], LE = [0.25, 0.02, 1.12]
/** The mantle's lower edge, every 30 degrees from the back: long to the ankle, or caught up at the knee. The default lies between. */
const long = 'MB = [.13,.13,.14,.16,.20,.25,.31,.36,.33,.22,.15,.13,.13]\n', short = 'MB = [.36,.38,.44,.52,.60,.71,.81,.85,.72,.52,.41,.36,.36]\n'
/** Tunic with an open cloak, corded at the breast. */
const cloaked = `${robe}mantle_main = cloak() | st()\ngold_cord = cloakcord() | st()\n`
/** Left hand forward with a book. */
const bookIn = cloth => left(LE, [0.165, -0.235, 1.105], cloth, cloth === 'tunic' ? '[0.060, 0.074, 0.066, 0.062, 0.060]' : undefined) + (cloth === 'tunic' ? '' : drop) + place('LH', '0, 0, -24, (0.150, -0.265, 1.110)', [['skin_lhand', 'hand(HOLD, 3, 0.3, 0.6)'], ['leather_book', 'book(0.150, 0.205, 0.048) | inbook(0.048)']])
const bookL = bookIn('mantle')
/** Right hand closed on something upright at chest height. */
const gripR = (items, { pitch = -24, yaw = 28, W = [-0.170, -0.215, 1.225], P = [-0.155, -0.250, 1.245] } = {}) => right(RE, W) + place('RH', `0, ${pitch}, ${yaw}, ${v(P)}`, [['skin_rhand', 'hand(GRIP, 1, 0.0, 1.0)'], ...items])
/** A long thing stood on the ground beside the right foot. */
const pole = items => gripR(items, { pitch: 0, yaw: 6, W: [-0.250, -0.215, 1.150], P: [-0.250, -0.250, 1.150] })
/** Left hand closed on something upright. */
const gripL = (items, { pitch = -14, yaw = -22, W = [0.180, -0.225, 1.165], P = [0.168, -0.258, 1.175], cloth = 'mantle' } = {}) => left(LE, W, cloth) + (cloth === 'mantle' ? drop : '') + place('LH', `0, ${pitch}, ${yaw}, ${v(P)}`, [['skin_lhand', 'hand(GRIP, 1, 0.0, 1.0)'], ...items])
const blessR = (cloth = 'tunic', r) => right([-0.262, 0.00, 1.13], [-0.215, -0.190, 1.290], cloth, r) + place('RUP', '-8, 10, (-0.212, -0.205, 1.335)', [['skin_rhand', 'hand(BLESS, 2, 0.0, 1.0)']])
const praying = cloth => right([-0.225, -0.01, 1.12], [-0.055, -0.205, 1.215], cloth) + left([0.225, -0.01, 1.12], [0.055, -0.205, 1.215], cloth) + place('RH', '0, -68, 6, (-0.030, -0.232, 1.255)', [['skin_rhand', 'hand((0.02, 0.02, 0.02, 0.03), 1, 0.0, 0.2)']]) + place('LH', '0, -68, -6, (0.030, -0.232, 1.255)', [['skin_lhand', 'hand((0.02, 0.02, 0.02, 0.03), 1, 0.0, 0.2)']])
const woman = `${robe}mantle_main = mantle() | st()
white_veil = veil(0.014) | hd() | st()
hair_top = scalp(0.007, 100) | hd() | st()
`
const face = (...n) => `FACE = ${v(n)}\n`
const old = face(0.3, 0.9, 0.7, 1.0, 1.0), grave = face(0.2, 0.7, 0.6, 0.5, 1.0), mild = face(0.5, 0.3, 0.1, 0.0, 1.0), young = face(0.8, 0.0, -0.2, 0.0, 0.95), grief = face(-0.7, 0.35, -0.5, 0.0, 0.72)
const fold = (seed, lam = 0.108, sag = 0.3, chest = 0) => `SEED = ${seed}\nLAM = ${lam}\nSAG = ${sag}\nCHEST = ${chest}\n`

const saints = {
  // ---- Apostles, for the jambs
  peter: { title: 'S PETRVS', set: old, body: pallium + hair('curlyhair(22, 0.0135)', 'curlybeard(0.0125, 0.07)') + bookL + gripR([
    ['gold_key', 'key(0.345) | rot(0, 5, 0) | move(0, -0.032, 0.060)'], ['silver_key', 'key(0.345) | rot(180, 0, 0) | rot(0, -5, 0) | move(0, -0.032, 0.076)']]) },
  paul: { title: 'S PAVLVS', set: old + fold(0.7, 0.098, 0.34, 1) + long, head: { yaw: 6 }, body: pallium + hair('curlyhair(62, 0.0120)', 'longbeard(0.150, 0.0055, 0.55)') + bookL + gripR([
    ['silver_sword', 'sword(0.80) | scale(-1, 1, 1) | inhand()'], ['gold_hilt', 'hilt() | scale(-1, 1, 1) | inhand()']], { pitch: -4, yaw: 16, W: [-0.215, -0.215, 1.115], P: [-0.212, -0.250, 1.112] }) },
  andrew: { title: 'S ANDREAS', set: old + fold(1.6, 0.115, 0.27, 2), head: { yaw: 7 }, body: pallium + hair('longhair(-0.150, 0.007)', 'longbeard(0.115, 0.006, 0.35)') + bookL + right(RE, [-0.225, -0.215, 1.115]) + `wood_saltire = join([box(0.050, 0.036, 0.92) | bevel(all, 0.005) | rot(0, a, 0) | move(0, dy, 0) for (a, dy) in ((33, 0), (-33, -0.016))]) | move(-0.150, -0.325, 0.740) | st()
` + place('RH', '0, 8, 14, (-0.235, -0.250, 1.100)', [['skin_rhand', 'hand((0.45, 0.48, 0.5, 0.55), 2, 0.2, 0.5)']]) },
  james: { flip: true, title: 'S IACOBVS', set: grave + fold(2.3, 0.104, 0.32, 0) + short, head: { yaw: -7 }, body: pallium + hair('longhair(-0.145, 0.006)', 'longbeard(0.090, 0.006, 0.3)') + bookL + pole([['wood_staff', 'staff(-1.12, 0.44, 0.0125) | inhand()'], ['wood_knop', 'join(sphere(0.026, segs=24, rings=12, at=(0.445, 0, 0)), sphere(0.020, segs=24, rings=12, at=(0.33, 0, 0))) | inhand()']]) + `leather_strap = tube([rnd(a, z, 0.050) for (a, z) in ((62, 1.50), (40, 1.44), (18, 1.34), (-10, 1.24), (-35, 1.14), (-46, 1.04), (-42, 0.96))], 0.009, segs=10) | st()
leather_scrip = join(box(0.150, 0.045, 0.130) | bevel(all, 0.012, segs=3), box(0.156, 0.050, 0.062) | bevel(all, 0.010, segs=3) | move(0, -0.004, 0.038)) | rot(0, 0, -34) | move(-0.172, -0.222, 0.885) | st()
white_shell = shell_(0.050) | rot(0, 0, -34) | move(-0.188, -0.250, 0.895) | st()
` },
  john: { flip: true, title: 'S IOANNES', set: young + fold(3.1, 0.100, 0.30, 1), head: { yaw: 5 }, body: pallium + hair('longhair(-0.135, 0.007)') + bookL + gripR([['gold_cup', `join(revolve([(0, -0.085), (0.042, -0.085), (0.042, -0.078), (0.012, -0.064), (0.0095, -0.030), (0.018, -0.016), (0.0095, -0.002), (0.011, 0.040), (0.036, 0.062), (0.047, 0.100), (0.0435, 0.100), (0.032, 0.066), (0, 0.058)], segs=48)) | rot(0, 90, 0) | inhand()`],
    ['tunic_serpent', 'tube(spline([(0.066, 0.010, 0.004), (0.095, -0.016, 0.004), (0.118, 0.010, -0.004), (0.142, -0.012, 0.002), (0.160, -0.030, 0.000)], 8), [0.0085 - 0.0025 * abs(j / 16.0 - 1) for j in range(33)], segs=12, cap="round") | inhand()']], { pitch: -10 }) },
  thomas: { title: 'S THOMAS', set: mild + fold(4.0, 0.110, 0.33, 2) + short, head: { yaw: -6 }, body: pallium + hair('curlyhair(20, 0.0125)', 'curlybeard(0.0105, 0.030)') + bookL + gripR([['wood_square', 'join(box(0.40, 0.030, 0.014) | move(0.10, 0, 0), box(0.030, 0.230, 0.014) | move(0.285, 0.100, 0)) | inhand()']]) },
  bartholomew: { flip: true, title: 'S BARTHOLOMEVS', set: grave + fold(5.2, 0.096, 0.29, 1), head: { yaw: 6 }, body: ears + cloaked + hair('longhair(-0.120, 0.008)', 'longbeard(0.105, 0.007, 0.2)') + bookIn('tunic') + gripR([['silver_knife', 'loft([[(x, y0 + w * cos(radians(a)), 0.0040 * sin(radians(a))) for a in range(0, 360, 30)] for (x, y0, w) in ((0.055, 0, 0.020), (0.15, 0.002, 0.026), (0.23, 0.004, 0.026), (0.29, -0.004, 0.017), (0.325, -0.016, 0.002))]) | inhand()'], ['wood_haft', 'join(tube([(-0.075, 0, 0), (0.058, 0, 0)], [0.015, 0.0125], segs=16, cap="round"), cyl(0.018, 0.010, axis=x, segs=24) | move(0.055, 0, 0)) | inhand()']]) },
  matthew: { flip: true, title: 'S MATTHAEVS', set: old + fold(0.35, 0.112, 0.26, 2) + short, head: { yaw: -4, tilt: 9 }, body: pallium + hair('longhair(-0.130, 0.006)', 'longbeard(0.125, 0.006, 0.5)') + bookL + gripR([['white_quill', 'join(tube([(-0.050, -0.008, 0), (0.05, 0, 0), (0.24, 0.018, 0)], [0.0045, 0.0050, 0.003], segs=10), sheet(rows=[[(x, 0.018 * (x / 0.24) ** 1.5 + w * u, 0.004 * sin(x * 60)) for u in (-1, 0, 1)] for (x, w) in ((0.075, 0.003), (0.10, 0.017), (0.16, 0.023), (0.22, 0.018), (0.262, 0.004))], t=0.005)) | inhand()']]) },
  philip: { flip: true, title: 'S PHILIPPVS', set: mild + fold(6.1, 0.103, 0.31, 0), head: { yaw: 5 }, body: pallium + hair('curlyhair(24, 0.0140)', 'curlybeard(0.0115, 0.045)') + bookL + pole([['wood_crossstaff', 'join(staff(-1.12, 0.66, 0.0115), tube([(0.52, -0.115, 0), (0.52, 0.115, 0)], 0.0115, segs=16, cap="round"), [sphere(0.017, segs=16, rings=10, at=p) for p in ((0.66, 0, 0), (0.52, 0.115, 0), (0.52, -0.115, 0))]) | inhand()']]) },
  'james-less': { title: 'S IACOBVS MINOR', set: grave + fold(1.1, 0.106, 0.28, 1) + long, head: { yaw: -5 }, body: pallium + hair('longhair(-0.155, 0.005)', 'longbeard(0.140, 0.005, 0.45)') + bookL + pole([['wood_club', 'join(tube([(-1.10, 0, 0), (-0.60, 0, 0), (0.05, 0, 0), (0.20, 0, 0)], [0.036, 0.030, 0.0135, 0.0125], segs=20, cap="round"), [sphere(0.011, segs=12, rings=8, at=(-1.02 + 0.10 * k, 0.030 * cos(2.4 * k), 0.030 * sin(2.4 * k))) for k in range(5)]) | inhand()']]) },
  simon: { flip: true, title: 'S SIMON', set: old + fold(2.8, 0.118, 0.34, 2), head: { yaw: 6 }, body: ears + cloaked + hair('curlyhair(48, 0.0120)', 'longbeard(0.100, 0.007, 0.3)') + bookIn('tunic') + pole([['silver_saw', 'join(box(0.80, 0.085, 0.006) | move(-0.62, 0.030, 0), [cone(0.012, 0.0005, 0.022, segs=4) | scale(1, 0.25, 1) | rot(-90, 0, 0) | move(-1.005 + 0.024 * k, 0.082, 0) for k in range(33)]) | inhand()'], ['wood_sawgrip', 'join(tube([(-0.23, 0, 0), (0.09, 0, 0)], 0.0135, segs=16, cap="round"), box(0.030, 0.120, 0.022) | bevel(all, 0.004) | move(-0.215, 0.030, 0)) | inhand()']]) },
  jude: { title: 'S IVDAS THADDAEVS', set: mild + fold(3.7, 0.101, 0.27, 0) + short, head: { yaw: -6 }, body: pallium + hair('longhair(-0.125, 0.008)', 'curlybeard(0.0118, 0.060)') + left(LE, [0.180, -0.225, 1.165]) + drop + place('LH', '0, -14, -22, (0.168, -0.258, 1.175)', [['skin_lhand', 'hand((0.6, 0.62, 0.65, 0.7), 1, 0.0, 0.9)']]) + 'white_letter = scroll(0.120, 0.400) | rot(0, 0, 14) | move(0.090, -0.320, 1.170) | st()\n' + pole([['wood_club', 'join(tube([(-1.10, 0, 0), (-0.55, 0, 0), (0.05, 0, 0), (0.22, 0, 0)], [0.030, 0.025, 0.0135, 0.0125], segs=20, cap="round")) | inhand()']]) },
  // ---- Prophets and the Forerunner
  baptist: { title: 'S IOANNES BAPTISTA', set: face(0, 1.2, 0.8, 0.5, 1.0) + fold(4.6, 0.112, 0.31, 1), head: { yaw: 5 }, body: ears + `wood_pelt = join(straightcoat(0.36, 0.010, 0.014, 6), [tube([rnd(a, z, 0.012), rnd(a + 2, z - 0.030, 0.034), rnd(a - 1, z - 0.066, 0.030)], [0.011, 0.010, 0.003], segs=7) for r in range(18) for z in [1.535 - 0.060 * r] for a in [15 * k + 7.5 * (r % 2) - 180 for k in range(24)]]) | st()
leather_belt = belt() | scale(1.14, 1.14, 1) | st()
skin_shins = join([tube([(sd * 0.085, -0.010, 0.50), (sd * 0.084, -0.045, 0.30), (0.005 + sd * 0.073, -0.076 - 0.004 * sd, 0.17), (0.005 + sd * 0.073, -0.076 - 0.004 * sd, 0.05)], [0.056, 0.047, 0.0370, 0.0350], segs=28) for sd in (-1, 1)]) | st()
mantle_main = mantle() | st()
` + hair('longhair(-0.180, 0.011)', 'longbeard(0.135, 0.009, 0.25)') + left(LE, [0.130, -0.225, 1.185]) + drop + place('LH', '0, -10, -40, (0.112, -0.255, 1.190)', [['skin_lhand', 'hand((0.42, 0.44, 0.46, 0.5), 4, 0.4, 0.5)']]) + `gold_disc = nimbus(0.125) | move(0.015, -0.325, 1.235) | st()
white_lamb = join(sphere(0.040, segs=28, rings=14) | scale(1.25, 0.55, 0.80), sphere(0.020, segs=20, rings=10) | scale(1.25, 0.7, 0.95) | move(-0.054, -0.004, 0.032), sphere(0.018, segs=16, rings=8) | scale(1, 0.8, 1.3) | move(-0.038, 0, 0.018), [sphere(0.009, segs=10, rings=6, at=(0.040 * cos(2.4 * k) * sqrt(k / 26.0), -0.020 * sqrt(1 - k / 28.0), 0.028 * sin(2.4 * k) * sqrt(k / 26.0))) for k in range(26)], [tube([(x, 0, -0.018), (x + dx, 0, -0.046), (x + dx * 0.6, 0, -0.066)], [0.0085, 0.0058, 0.0062], segs=10) for (x, dx) in ((-0.034, -0.006), (-0.018, 0.004), (0.022, -0.004), (0.038, 0.006))], tube([(0.048, 0, 0.012), (0.062, 0, 0.000), (0.064, 0, -0.022)], [0.008, 0.008, 0.004], segs=10)) | move(0.018, -0.362, 1.232) | st()
gold_banner = join(tube([(0.030, -0.352, 1.180), (0.030, -0.352, 1.330)], 0.0032, segs=8), tube([(0.010, -0.352, 1.312), (0.050, -0.352, 1.312)], 0.0032, segs=8)) | st()
` + right([-0.25, 0.0, 1.13], [-0.150, -0.225, 1.180], 'wood') + place('RH', '0, -20, 48, (-0.128, -0.252, 1.190)', [['skin_rhand', 'hand((0.02, 0.75, 0.9, 0.95), 1, 0.0, 0.9)']]) },
  moses: { title: 'MOISES', set: old + fold(5.7, 0.116, 0.30, 0), head: { yaw: -5 }, body: pallium + hair('longhair(-0.165, 0.007)', 'longbeard(0.185, 0.007, 0.35)') + `gold_horns = join([tube(spline([(sd * 0.030, -0.066, 0.082), (sd * 0.040, -0.086, 0.112), (sd * 0.043, -0.084, 0.142), (sd * 0.036, -0.072, 0.166)], 6), [0.0135 * (1 - 0.75 * j / 18.0) for j in range(19)], segs=14, cap="round") for sd in (-1, 1)]) | hd() | st()
` + left(LE, [0.165, -0.235, 1.105]) + drop + place('LH', '0, 0, -24, (0.150, -0.265, 1.110)', [['skin_lhand', 'hand(HOLD, 3, 0.3, 0.6)'], ['stone_tablets', 'join([join(box(0.24, 0.112, 0.036) | bevel(all, 0.004), cyl(0.056, 0.036, segs=40) | move(-0.120, 0, 0), [box(0.0055, 0.074, 0.006) | move(-0.115 + 0.044 * k, 0, zz * 0.019) for k in range(5) for zz in (-1, 1)]) | move(0, yy, 0) for yy in (-0.057, 0.057)]) | inbook(0.048) | move(-0.030, -0.020, 0)']]) + pole([['wood_rod', 'staff(-1.12, 0.46, 0.0135) | inhand()'], ['gold_serpent', 'tube([((0.10 + 0.36 * j / 60.0), 0.024 * cos(0.42 * j), 0.024 * sin(0.42 * j)) for j in range(61)] + [(0.485, 0.030, -0.010), (0.500, 0.052, -0.022)], [0.004 + 0.0055 * min(1, j / 25.0) for j in range(63)], segs=10, cap="round") | inhand()']]) },
  david: { title: 'DAVID REX', set: grave + fold(0.9, 0.105, 0.29, 2), head: { yaw: 5 }, body: ears + cloaked + hair('longhair(-0.140, 0.008)', 'curlybeard(0.0120, 0.065)') + 'gold_crown = crown(0.092, 0.052, 8) | rot(4, 0, 0) | move(0, 0.004, 0.072) | hd() | st()\n' + left(LE, [0.150, -0.225, 1.080], 'tunic', '[0.060, 0.074, 0.066, 0.062, 0.060]') + `gold_harp = join(tube(spline([(0.150, 0, -0.170), (0.175, 0, -0.05), (0.150, 0, 0.100), (0.115, 0, 0.190)], 8), [0.022 - 0.008 * j / 24.0 for j in range(25)], segs=16, cap="round"), tube(spline([(0.115, 0, 0.190), (0.050, 0, 0.150), (-0.020, 0, 0.190), (-0.085, 0, 0.215)], 8), 0.013, segs=14, cap="round"), tube(spline([(-0.085, 0, 0.215), (-0.110, 0, 0.060), (-0.030, 0, -0.110), (0.150, 0, -0.170)], 8), 0.0125, segs=14, cap="round"), [tube([(-0.075 + 0.026 * k, 0, 0.190 - 0.030 * sin(0.5 * k)), (-0.050 + 0.030 * k, 0, -0.050 - 0.016 * k)], 0.0022, segs=6) for k in range(7)]) | rot(0, 0, 12) | move(0.030, -0.325, 1.130) | st()
` + place('LH', '0, 0, -20, (0.150, -0.260, 1.060)', [['skin_lhand', 'hand((0.55, 0.57, 0.6, 0.64), 2, 0.2, 0.7)']]) + right([-0.25, 0.0, 1.13], [-0.135, -0.225, 1.165]) + place('RH', '0, -14, 40, (-0.118, -0.252, 1.170)', [['skin_rhand', 'hand((0.25, 0.40, 0.55, 0.65), 6, 0.3, 0.3)']]) },
  isaiah: { flip: true, title: 'ISAIAS', set: old + fold(1.9, 0.099, 0.33, 1) + long, head: { yaw: -7 }, body: pallium + hair('longhair(-0.170, 0.006)', 'longbeard(0.170, 0.006, 0.45)') + left(LE, [0.155, -0.225, 1.140]) + drop + place('LH', '0, -8, -30, (0.140, -0.255, 1.150)', [['skin_lhand', 'hand((0.6, 0.62, 0.65, 0.7), 1, 0.0, 0.9)']]) + 'white_scroll = scroll(0.170, 0.560) | rot(0, 0, 6) | move(0.055, -0.335, 1.150) | st()\n' + right([-0.25, 0.0, 1.13], [-0.150, -0.225, 1.120]) + place('RH', '0, -4, 46, (-0.130, -0.252, 1.120)', [['skin_rhand', 'hand((0.03, 0.72, 0.85, 0.92), 1, 0.0, 0.9)']]) },
  // ---- For the trumeau
  christ: { title: 'IESVS CHRISTVS', set: face(0.35, 0.45, 0.1, 0.0, 1.0) + fold(0.2, 0.106, 0.31, 0) + long, head: { yaw: 0, tilt: 5 }, halo: 0.175, body: pallium + hair('longhair(-0.165, 0.007)', 'longbeard(0.070, 0.005, 0.25)') + 'red_nimbuscross = join([box(0.052, 0.010, 0.075) | bevel(all, 0.003) | move(0, 0, 0.128) | rot(0, a, 0) for a in (0, 90, -90)]) | move(0, 0.044, 1.718) | st()\n' + bookL + blessR() },
  'our-lady': { title: 'SANCTA MARIA', set: young + fold(2.6, 0.112, 0.33, 1) + long, head: { yaw: 9, tilt: 7 }, body: woman + `gold_crown = crown(0.100, 0.056, 8) | rot(4, 0, 0) | move(0, 0.006, 0.080) | hd() | st()
` + left([0.255, 0.02, 1.13], [0.110, -0.245, 1.110]) + drop + place('LH', '-50, 6, 34, (0.150, -0.232, 1.105)', [['skin_lhand', 'hand((0.35, 0.36, 0.38, 0.4), 4, 0.3, 0.3)']]) + `def ch(m) = m | rot(0, 0, -20) | move(0.165, -0.205, 0)
def chd(m) = m | scale(0.66) | rot(3, 0, -34) | move(0.160, -0.215, 1.545)
skin_child = headskin((0.9, -0.35, -0.3, 0.0, 1.05)) | chd() | st()
hair_child = curlyhair(20, 0.0150) | chd() | st()
skin_childneck = cyl(0.026, 0.09, segs=24) | move(0.163, -0.205, 1.470) | st()
white_childbody = loft([[(0, 0, 0) if False else ((0.066 + 0.030 * ss(0.30, 0.0, u) - 0.034 * ss(0.78, 1, u) + 0.008 * rid(radians(3 * i) * 5 + 3 * u)) * sin(radians(3 * i)), -(0.052 + 0.032 * ss(0.30, 0.0, u) - 0.022 * ss(0.78, 1, u) + 0.008 * rid(radians(3 * i) * 5 + 3 * u)) * cos(radians(3 * i)), 1.170 + 0.275 * u) for i in range(120)] for u in linspace(0, 1, 50)]) | smooth(70) | ch() | st()
white_childlegs = join(sleeve((0.030, -0.01, 1.200), (0.058, -0.115, 1.190), (0.055, -0.120, 1.035), [0.050, 0.050, 0.046, 0.044], 14, 0.007), sleeve((-0.030, -0.01, 1.200), (-0.040, -0.120, 1.200), (-0.030, -0.130, 1.050), [0.050, 0.050, 0.046, 0.044], 14, 0.007)) | ch() | st()
skin_childfeet = join(foot(1) | scale(0.50) | rot(8, 0, 10) | move(0.055, -0.132, 0.985), foot(-1) | scale(0.50) | rot(8, 0, -10) | move(-0.030, -0.145, 1.000)) | ch() | st()
white_childsleeve = join(sleeve((-0.045, 0, 1.415), (-0.105, -0.030, 1.345), (-0.085, -0.105, 1.400), [0.028, 0.030, 0.027, 0.026], 10, 0.005), sleeve((0.045, 0, 1.415), (0.095, -0.030, 1.330), (0.050, -0.105, 1.325), [0.028, 0.030, 0.027, 0.026], 10, 0.005)) | ch() | st()
skin_childhands = join(hand(BLESS, 2, 0.0, 1.0) | scale(0.50) | rot(8, 0, 0) | move(-0.084, -0.110, 1.420), hand((0.5, 0.5, 0.5, 0.5), 2, 0.2, 0.6) | scale(0.50) | rot(75, 0, 0) | move(0.048, -0.118, 1.322)) | ch() | st()
gold_orb = join(sphere(0.027, segs=28, rings=14), torus(0.027, 0.0026, segs=32, rings=6), tube([(0, 0, 0.026), (0, 0, 0.052)], 0.0032, segs=8), tube([(-0.009, 0, 0.042), (0.009, 0, 0.042)], 0.0032, segs=8)) | move(0.046, -0.158, 1.342) | ch() | st()
gold_childnimbus = nimbus(0.098) | rot(0, 0, -20) | move(0.176, -0.140, 1.552) | st()
` + gripR([['gold_sceptre', 'join(staff(-0.13, 0.27, 0.0075), sphere(0.0125, segs=16, rings=10, at=(0.27, 0, 0)), tube([(0.27, 0, 0), (0.305, 0, 0), (0.355, 0, 0)], [0.008, 0.016, 0.0015], segs=14), [tube(spline([(0.275, 0, 0), (0.310, sd * 0.012, 0), (0.335, sd * 0.034, 0), (0.318, sd * 0.043, 0)], 5), [0.007, 0.008, 0.009, 0.009, 0.0085, 0.008, 0.0075, 0.007, 0.006, 0.005, 0.0045, 0.004, 0.0035, 0.003, 0.002, 0.0015], segs=10) for sd in (-1, 1)]) | inhand()']], { pitch: -18, yaw: 18, W: [-0.205, -0.205, 1.205], P: [-0.198, -0.240, 1.220] }) },
  // ---- For the rood
  'mary-sorrows': { title: 'MATER DOLOROSA', set: grief + fold(3.4, 0.102, 0.34, 2) + long, head: { yaw: 14, tilt: 13, y: -0.020 }, halo: 0.165, body: woman + praying('mantle') },
  'john-sorrows': { title: 'S IOANNES', set: grief + fold(4.3, 0.108, 0.32, 0), head: { yaw: -22, tilt: 15, y: -0.022 }, body: pallium + hair('longhair(-0.130, 0.008)') + bookL + right([-0.250, 0.0, 1.135], [-0.115, -0.150, 1.360]) + place('RH', '0, -62, 26, (-0.098, -0.168, 1.400)', [['skin_rhand', 'hand((0.30, 0.32, 0.35, 0.40), 3, 0.2, 0.3)']]) },
  // ---- For the side altars
  stephen: { title: 'S STEPHANVS', set: young + fold(1.3), head: { yaw: -5 }, body: ears + `white_alb = tunic(0.045) | st()
white_amice = tube([rnd(i * 7.5, 1.535 + 0.014 * cos(radians(i * 15)), 0.012) for i in range(49)], 0.020, segs=12) | st()
red_dalmatic = straightcoat(0.44, 0.030, 0.024, 4) | st()
gold_hem = join(coatband(0.47, 0.040, 0.030, 0.024, 4), coatstripe(-24, 0.52, 1.48, 4.5, 0.030, 0.024, 4), coatstripe(24, 0.52, 1.48, 4.5, 0.030, 0.024, 4)) | st()
gold_fringe = fringe(0.448, 0.030, 0.036, 0.024, 4) | st()
` + hair('curlyhair(40, 0.0115)') + left(LE, [0.165, -0.235, 1.105], 'red', '[0.064, 0.084, 0.084, 0.088, 0.092]') + place('LH', '0, 0, -24, (0.150, -0.265, 1.110)', [['skin_lhand', 'hand(HOLD, 3, 0.3, 0.6)'], ['leather_book', 'book(0.150, 0.205, 0.048) | inbook(0.048)']]) + `stone_stones = join([icosphere(r, 2) | deform(noise, amount=0.010, scale=18, seed=k) | move(x, -0.355, z) for (k, r, x, z) in ((1, 0.030, 0.020, 1.236), (2, 0.034, 0.082, 1.242), (3, 0.027, 0.052, 1.288))]) | st()
` + right(RE, [-0.170, -0.215, 1.225], 'red', '[0.060, 0.078, 0.080, 0.084, 0.088]') + place('RH', '0, -24, 28, (-0.155, -0.250, 1.245)', [['skin_rhand', 'hand(GRIP, 1, 0.0, 1.0)'], ['tunic_palm', 'join(tube([(-0.12, 0, 0), (0.12, 0, 0), (0.40, 0.03, 0)], [0.008, 0.007, 0.004], segs=10), [tube([(0.10 + 0.020 * k, 0.0011 * k, 0), (0.155 + 0.021 * k, sd * (0.050 - 0.0012 * k) + 0.0015 * k, 0.004), (0.200 + 0.021 * k, sd * (0.062 - 0.0022 * k) + 0.002 * k, 0.000)], [0.006, 0.0075, 0.0015], segs=8) for k in range(14) for sd in (-1, 1)]) | inhand()']]) },
  catherine: { title: 'S CATHARINA', set: young + fold(5.0, 0.104, 0.30, 0), head: { yaw: -6 }, body: cloaked + `hair_top = longhair(-0.270, 0.008) | hd() | st()
gold_crown = crown(0.092, 0.054, 8) | rot(4, 0, 0) | move(0, 0.004, 0.074) | hd() | st()
` + bookIn('tunic') + `wood_wheel = join(torus(0.225, 0.020, segs=72, rings=12), torus(0.180, 0.007, segs=60, rings=8), cyl(0.040, 0.060, segs=32), [tube([(0.035 * cos(radians(45 * k)), 0.035 * sin(radians(45 * k)), 0), (0.215 * cos(radians(45 * k)), 0.215 * sin(radians(45 * k)), 0)], [0.013, 0.009], segs=10) for k in range(8)]) | rot(90, 0, 0) | rot(0, 0, 8) | move(-0.205, -0.300, 0.262) | st()
silver_blades = join([cone(0.020, 0.001, 0.055, segs=10) | rot(0, 90, 0) | move(0.262, 0, 0) | rot(0, 0, 22.5 + 45 * k) for k in range(8)]) | rot(90, 0, 0) | rot(0, 0, 8) | move(-0.205, -0.300, 0.262) | st()
` + gripR([['silver_sword', 'sword(0.52) | scale(-1, 1, 1) | inhand()'], ['gold_hilt', 'hilt() | scale(-1, 1, 1) | inhand()']], { pitch: -4, yaw: 16, W: [-0.215, -0.215, 1.115], P: [-0.212, -0.250, 1.112] }) },
  nicholas: { title: 'S NICOLAVS', set: old + fold(0.4), head: { yaw: 5 }, body: ears + `white_alb = tunic(0.045) | st()
gold_dalmatic = straightcoat(0.30, 0.018, 0.016, 5) | st()
white_amice = tube([rnd(i * 7.5, 1.535 + 0.014 * cos(radians(i * 15)), 0.014) for i in range(49)], 0.022, segs=12) | st()
red_chasuble = chasuble() | st()
white_pallium = palliumband() | st()
white_mitre = mitre() | hd() | st()
gold_mitreband = mitreband() | hd() | st()
` + hair('curlyhair(70, 0.0115)', 'curlybeard(0.0115, 0.055)') + right([-0.262, 0.00, 1.13], [-0.215, -0.190, 1.290], 'white', '[0.052, 0.060, 0.052, 0.046, 0.044]') + place('RUP', '-8, 10, (-0.212, -0.205, 1.335)', [['skin_rhand', 'hand(BLESS, 2, 0.0, 1.0)']]) + left([0.262, 0.01, 1.12], [0.250, -0.225, 1.150], 'white', '[0.052, 0.060, 0.052, 0.046, 0.044]') + place('LH', '0, 0, -6, (0.250, -0.258, 1.150)', [['skin_lhand', 'hand(GRIP, 1, 0.0, 1.0)'], ['gold_crozier', 'join(staff(-0.34, 1.13, 0.0110), [sphere(r, segs=20, rings=12, at=(-x, 0, 0)) for (x, r) in ((0.34, 0.021), (-0.30, 0.013))], tube([(-(0.430 + (0.074 - 0.0105 * a / 90.0) * sin(radians(a))), 0.074 - (0.074 - 0.0105 * a / 90.0) * cos(radians(a)) , 0) for a in range(0, 510, 15)], [0.0115 - 0.0065 * j / 33.0 for j in range(34)], segs=12, cap="round"), tube([(-0.34, 0, 0), (-0.432, 0, 0)], 0.0115, segs=14), [sphere(0.0085, segs=10, rings=6, at=(-(0.430 + 0.085 * sin(radians(a))), 0.074 - 0.085 * cos(radians(a)), 0)) for a in range(20, 260, 30)]) | scale(-1, 1, 1) | inhand()']]) + `gold_balls = join([sphere(0.030, segs=24, rings=12, at=p) for p in ((-0.030, -0.262, 0.030), (0.036, -0.262, 0.030), (0.003, -0.262, 0.082))]) | st()
` },
  francis: { title: 'S FRANCISCVS', set: face(0.5, 1.1, 0.0, 0.3, 1.0) + fold(2.1), head: { yaw: -5, tilt: 7 }, body: ears + `wood_habit = tunic(0.045) | st()
wood_cowl = join(straightcoat(1.33, 0.034, 0.0, 6), tube([rnd(i * 7.5, 1.515 + 0.030 * ss(30, 160, abs(((i * 7.5 + 180) % 360) - 180)), 0.022) for i in range(49)], 0.020, segs=14), tube([rnd(i * 7.5, 1.488 + 0.030 * ss(30, 160, abs(((i * 7.5 + 180) % 360) - 180)), 0.030) for i in range(49)], 0.016, segs=14), sphere(0.10, segs=32, rings=16) | scale(0.95, 0.62, 1.25) | move(0, 0.115, 1.430)) | smooth(60) | st()
white_cord = join([tube([rnd(i * 7.5, 1.055 + dz, 0.012 + 0.4 * tfold(i * 7.5, 1.055)) for i in range(49)], 0.0085, segs=10) for dz in (0, 0.016)], tube([rnd(-30, 1.06, 0.022), rnd(-31, 0.98, 0.034), rnd(-29, 0.75, 0.048), rnd(-30, 0.52, 0.070)], 0.0080, segs=10), [sphere(0.0165, segs=16, rings=10) | scale(1, 1, 1.25) | move(rnd(-30, z, o)[0], rnd(-30, z, o)[1], z) for (z, o) in ((0.86, 0.042), (0.71, 0.051), (0.56, 0.066))]) | st()
` + hair('curlyhair(58, 0.0100)', 'curlybeard(0.0095, 0.022)') + right(RE, [-0.170, -0.215, 1.225], 'wood') + left(LE, [0.110, -0.200, 1.275], 'wood', '[0.062, 0.078, 0.072, 0.068, 0.066]') + place('RH', '0, -24, 28, (-0.155, -0.250, 1.245)', [['skin_rhand', 'hand(GRIP, 1, 0.0, 1.0)'], ['leather_cross', 'cross(0.34, 0.17, 0.016) | move(0.08, 0, 0) | inhand()']]) + place('LH', '0, -48, -44, (0.090, -0.225, 1.310)', [['skin_lhand', 'hand(OPEN, 5, 0.5, 0.1)'], ['red_woundl', 'sphere(0.0075, segs=16, rings=10) | scale(1, 0.4, 1) | move(0, 0.0165, 0.052)']]) + place('RH', '0, -24, 28, (-0.155, -0.250, 1.245)', [['red_woundr', 'sphere(0.0075, segs=16, rings=10) | scale(1, 0.4, 1) | move(0, 0.0165, 0.052)']]) + 'red_woundfeet = join([sphere(0.0085, segs=16, rings=10) | scale(1, 1, 0.4) | move(sd * 0.097, -0.166, 0.071) for sd in (-1, 1)]) | st()\n' },
}
export const IDS = Object.keys(saints)
export const headOf = id => { const h = { ...HEAD, ...saints[id].head }; return saints[id].flip ? { ...h, x: -h.x, yaw: -h.yaw } : h }
/** The whole Bob script of one saint. */
export function script(id) {
  const s = saints[id]
  if (!s) throw new Error(`no saint ${id}`)
  // Settings in a saint's own text come before the shared parts, which read them.
  return `${here('figure.pipe')}\n${s.set}\n${common(s)}\n${s.body}`
}
