import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { flag } from '../flags'
import { isOutside } from './design'
import { ROWS, STEPS, tint, type Web } from './photometry'
import { MOST, type Lamp } from './place'
import { MANY, type Near } from './reach'
import { MAP, type Air, type Lit } from './trace'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, Loop, Break, acos, atan, dot, float, int, max, min, mix, positionWorld, normalWorldGeometry, cameraPosition, smoothstep, storage, uniform, vec3, vec4 } = TSL as unknown as Record<string, N>

const WEBS = 48, WEB = ROWS * STEPS, AIR = 34000, BOXES = 24000
const hold = (array: Float32Array | Uint32Array, size: number, type: string) => { const at = new THREE.StorageBufferAttribute(array as Float32Array, size); return { at, array, node: (storage as N)(at, type, array.length / size).toReadOnly() } }

/** The electric light on the stones of the live view. Each stone adds up the few lights near it, looks in each one's own map for what stands between, and adds the light that has already been thrown back. */
class Electric {
  private lamps = hold(new Float32Array(MOST * 16), 4, 'vec4')
  private webs = hold(new Float32Array(WEBS * WEB), 1, 'float')
  private maps = hold(new Float32Array(MOST * MAP * MAP), 1, 'float')
  /** Six ways of each box of air, first within and then without. */
  private air = hold(new Float32Array(AIR * 6 * 4), 4, 'vec4')
  private lists = hold(new Uint32Array((BOXES * MANY) / 2), 4, 'uvec4')
  private on: N = uniform(0)
  private nearAt: N = uniform(new THREE.Vector4(0, 0, 0, 5)); private nearN: N = uniform(new THREE.Vector3(1, 1, 1))
  private insideAt: N = uniform(new THREE.Vector4(0, 0, 0, 1)); private insideN: N = uniform(new THREE.Vector3(2, 2, 2))
  private outsideAt: N = uniform(new THREE.Vector4(0, 0, 0, 1)); private outsideN: N = uniform(new THREE.Vector3(2, 2, 2))
  private outsideFrom: N = uniform(0)
  /** One lux, in the scene's own unit of light. */
  unit: N = uniform(0)
  /** The windows as the street sees them: how bright the church is within, in the scene's unit. */
  within: N = uniform(new THREE.Color(0, 0, 0))
  /** How much brighter a naked flame or lens must be drawn, now that the eye has grown used to more light. */
  relief: N = uniform(1)
  private scene = new THREE.Color()
  /** Mean lux within and without, which the eye grows used to. */
  seen = { inside: 0, outside: 0 }
  private lux = 1
  /** Whether a point is indoors. The stone's own materials know. */
  indoors: (p: N) => N = () => float(1)

  private fits(a: N, i: N) { return a.node.element(i) }
  private field(p: N, n: N, at: N, size: N, from: N): N {
    const q = p.add(n.mul(at.w.mul(0.5))).sub(at.xyz).div(at.w).sub(0.5).clamp(vec3(0), size.sub(1.001)).toConst(), i = q.floor().toConst(), f = q.sub(i).toConst(), sum = vec3(0).toVar(), w = n.mul(n).toConst()
    const side = [0, 1, 2].map(k => { const c = [n.x, n.y, n.z][k]; return int(k * 2).add(c.lessThan(0).select(int(1), int(0))).toConst() })
    for (let c = 0; c < 8; c++) {
      const o = vec3(c & 1, (c >> 1) & 1, c >> 2), g = mix(vec3(1).sub(f), f, o), j = i.add(o), box = int(j.x.add(size.x.mul(j.y.add(size.y.mul(j.z))))).add(from).mul(6).toConst()
      sum.addAssign(this.fits(this.air, box.add(side[0])).xyz.mul(w.x).add(this.fits(this.air, box.add(side[1])).xyz.mul(w.y)).add(this.fits(this.air, box.add(side[2])).xyz.mul(w.z)).mul(g.x.mul(g.y).mul(g.z)))
    }
    return sum
  }
  /** Lux on a surface at p that faces along n, in red, green and blue. */
  lit: N = Fn(([p, n]: [N, N]) => {
    const E = vec3(0).toVar()
    If(this.on.greaterThan(0), () => {
      const q = p.add(n.mul(0.12)).toConst(), c = q.sub(this.nearAt.xyz).div(this.nearAt.w).floor().toConst(), s = this.nearN
      If(c.x.greaterThanEqual(0).and(c.y.greaterThanEqual(0)).and(c.z.greaterThanEqual(0)).and(c.x.lessThan(s.x)).and(c.y.lessThan(s.y)).and(c.z.lessThan(s.z)), () => {
        const start = int(c.x.add(s.x.mul(c.y.add(s.y.mul(c.z))))).mul(MANY).toConst()
        Loop({ start: int(0), end: int(MANY), type: 'int', condition: '<' }, ({ i }: { i: N }) => {
          const k = start.add(i).toConst(), pair = this.fits(this.lists, k.shiftRight(3)).element(k.shiftRight(1).bitAnd(3)), id = int(k.bitAnd(1).equal(1).select(pair.shiftRight(16), pair.bitAnd(65535))).toConst()
          If(id.equal(65535), () => { Break() })
          const a = this.fits(this.lamps, id.mul(4)).toConst(), b = this.fits(this.lamps, id.mul(4).add(1)).toConst(), v = q.sub(a.xyz).toConst(), r = v.length().max(0.01).toConst(), u = v.div(r).toConst(), face = dot(u, n).negate().toConst(), t = acos(dot(u, b.xyz).clamp(-1, 1)).toConst()
          If(face.greaterThan(0).and(t.lessThan(a.w)), () => {
            const g = this.fits(this.lamps, id.mul(4).add(2)).toConst(), h = this.fits(this.lamps, id.mul(4).add(3)).toConst(), e = g.xyz, w = b.xyz.cross(e), f = atan(dot(u, w), dot(u, e)).toConst(), at = t.div(a.w).toConst()
            const m = at.mul(STEPS - 1).toConst(), m0 = int(m.floor()).min(STEPS - 2).toConst(), mk = m.sub(float(m0)), from = int(b.w).mul(WEB).toConst(), row = (j: N) => { const o = from.add(j.mul(STEPS)).add(m0).toConst(); return mix(this.fits(this.webs, o), this.fits(this.webs, o.add(1)), mk) }
            const I = row(int(0)).toVar()
            If(g.w.greaterThan(1.5), () => { const z = f.div(Math.PI * 2).add(1).fract().mul(ROWS).toConst(), j = int(z.floor()).toConst(); I.assign(mix(row(j.mod(ROWS)), row(j.add(1).mod(ROWS)), z.fract())) })
            // Between the four nearest lines of sight in its map, the edge of a shadow is softened.
            const x = f.cos().mul(at).mul(0.5).add(0.5).mul(MAP).sub(0.5).clamp(0, MAP - 1.001).toConst(), y = f.sin().mul(at).mul(0.5).add(0.5).mul(MAP).sub(0.5).clamp(0, MAP - 1.001).toConst(), x0 = int(x.floor()).toConst(), y0 = int(y.floor()).toConst(), fx = smoothstep(0, 1, x.fract()).toConst(), fy = smoothstep(0, 1, y.fract()).toConst()
            const base = id.mul(MAP * MAP).toConst(), ease = r.mul(a.w).mul(3 / MAP).div(face.max(0.12)).add(0.35).toConst(), see = (i2: N, j2: N) => smoothstep(r.sub(ease), r.sub(ease.mul(0.4)), this.fits(this.maps, base.add(j2.mul(MAP)).add(i2)))
            const open = mix(mix(see(x0, y0), see(x0.add(1), y0), fx), mix(see(x0, y0.add(1)), see(x0.add(1), y0.add(1)), fx), fy)
            E.addAssign(h.rgb.mul(I).mul(face).mul(open).div(max(r.mul(r), 0.05)))
          })
        })
      })
      const inside = this.indoors(q).toConst(), low = this.outsideAt.xyz, high = low.add(this.outsideN.mul(this.outsideAt.w)), over = max(low.sub(q), q.sub(high)).max(0), far = over.x.max(over.z).toConst() // Past the last box of air there is none of this light, not the last box's for ever.
      E.addAssign(inside.greaterThan(0.5).select(this.field(p, n, this.insideAt, this.insideN, int(0)), this.field(p, n, this.outsideAt, this.outsideN, int(this.outsideFrom)).mul(smoothstep(60, 40, p.y)).mul(smoothstep(12, 0, far))))
    })
    return E
  })
  /** What a matt surface of this colour sends back. */
  glow(colour: N, p: N = positionWorld, n: N = normalWorldGeometry): N { return colour.mul(this.lit(p, n)).mul(this.unit).div(Math.PI) }

  /** Every surface in the colours of a light meter: black for none, then blue, green, yellow and red, a new colour at each doubling or so. */
  meter = (() => {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) as N, at = SCALE.map(s => s.lux), c = SCALE.map(s => new THREE.Color(s.colour))
    m.colorNode = Fn(() => {
      const n = normalWorldGeometry.normalize(), out = n.mul(dot(n, cameraPosition.sub(positionWorld)).lessThan(0).select(float(-1), float(1))).toConst(), e = dot(this.lit(positionWorld, out), vec3(0.2126, 0.7152, 0.0722)).toConst(), v = vec3(c[0].r, c[0].g, c[0].b).toVar()
      for (let i = 1; i < at.length; i++) v.assign(mix(v, vec3(c[i].r, c[i].g, c[i].b), smoothstep(at[i] * 0.94, at[i] * 1.06, e)))
      return v.mul(dot(out, cameraPosition.sub(positionWorld).normalize()).abs().mul(0.3).add(0.7))
    })()
    return m as THREE.Material
  })()

  /** Hands over every light, with the maps and the thrown-back light of its group. */
  load(lamps: Lamp[], lit: Record<string, Lit>, order: string[], air: { inside: Air; outside: Air }, near: Near) {
    const webs: Web[] = [], L = this.lamps.array
    lamps.forEach((l, i) => {
      let w = webs.indexOf(l.web); if (w < 0) { w = Math.min(WEBS - 1, webs.length); if (webs.length < WEBS) webs.push(l.web) }
      L.set([...l.at, l.web.reach, ...l.aim, w, ...l.side, l.web.rows.length, 0, 0, 0, 0], i * 16)
    })
    webs.forEach((w, i) => w.rows.forEach((r, j) => this.webs.array.set(r, (i * ROWS + j) * STEPS))); let at = 0
    for (const id of order) { const m = lit[id].maps; this.maps.array.set(m.subarray(0, Math.max(0, this.maps.array.length - at)), at); at += m.length }
    for (const b of [this.webs, this.maps]) b.at.needsUpdate = true
    this.insideAt.value.set(...air.inside.min, air.inside.cell); this.insideN.value.set(...air.inside.n); this.outsideAt.value.set(...air.outside.min, air.outside.cell); this.outsideN.value.set(...air.outside.n); this.outsideFrom.value = air.inside.n.reduce((a, b) => a * b)
    this.list(near)
  }
  list(near: Near) {
    const A = this.lists.array as Uint32Array, n = Math.min(near.list.length, A.length * 2) >> 1; for (let i = 0; i < n; i++) A[i] = near.list[i * 2] | (near.list[i * 2 + 1] << 16)
    this.nearAt.value.set(...near.min, near.cell); this.nearN.value.set(...near.n); this.lists.at.needsUpdate = true
  }
  /** Sets the dimmers. Nothing is traced again. `level` gives each group's share. */
  dim(lamps: Lamp[], lit: Record<string, Lit>, level: (group: string) => number, mean: { inside: number; outside: number }) {
    const L = this.lamps.array, F = this.air.array; F.fill(0); const first = new Map<string, Lamp>(); this.scene.setRGB(0, 0, 0); let whole = 0
    lamps.forEach((l, i) => { const c = tint(l.kelvin), v = (l.lumens * l.level * level(l.group)) / 1000; L[i * 16 + 12] = c[0] * v; L[i * 16 + 13] = c[1] * v; L[i * 16 + 14] = c[2] * v; if (!first.has(l.group)) first.set(l.group, l); if (!isOutside(l.station)) { this.scene.r += c[0] * v; this.scene.g += c[1] * v; this.scene.b += c[2] * v; whole += v } })
    for (const [g, l] of first) {
      const v = level(g) * (lit[g]?.k ?? 1), a = lit[g]?.air; if (!a || v <= 0) continue
      const c = tint(l.kelvin).map(x => x * v), o = isOutside(l.station) ? this.outsideFrom.value * 24 : 0; for (let i = 0, j = o; i < a.length && j + 2 < F.length; i++, j += 4) { const x = a[i]; if (x) { F[j] += x * c[0]; F[j + 1] += x * c[1]; F[j + 2] += x * c[2] } }
    }
    if (whole > 0) this.scene.multiplyScalar(1 / whole)
    this.on.value = lamps.some(l => level(l.group) > 0) ? 1 : 0; this.seen = this.on.value ? mean : { inside: 0, outside: 0 }; this.lamps.at.needsUpdate = this.air.at.needsUpdate = true; this.hour(this.lux)
  }
  /** Puts the light out for a moment, while bounced daylight is gathered. */
  hush(quiet: boolean) { this.unit.value = quiet ? 0 : 1 / this.lux }
  off() { this.on.value = 0; this.seen = { inside: 0, outside: 0 }; this.hour(this.lux) }
  /** `lux` is what one unit of the scene's light stands for at this hour. */
  hour(lux: number) { this.lux = lux; this.unit.value = 1 / lux; this.within.value.copy(this.scene).multiplyScalar((this.seen.inside * 0.3) / (Math.PI * lux)) }
  /** How far the eye closes against the electric light. It does not close all the way, so a dimmer can still be seen to work. */
  squint(shade: number) { const e = (this.seen.inside * shade + this.seen.outside * (1 - shade)) / this.lux; return 1 / (1 + (e * (shade > 0.5 ? 2.3 : 1.9)) ** 0.9) }
}
/** The steps of the light meter, in lux. */
export const SCALE = [{ lux: 0, colour: '#07070d' }, { lux: 1, colour: '#14204a' }, { lux: 5, colour: '#1f4f8f' }, { lux: 10, colour: '#2486a0' }, { lux: 20, colour: '#2c9e77' }, { lux: 50, colour: '#7fb23f' }, { lux: 100, colour: '#e3c53a' }, { lux: 200, colour: '#ea8a2c' }, { lux: 300, colour: '#dd4a2f' }, { lux: 500, colour: '#f2b8c6' }] as const
/** Null while the flag is off, and then no shader knows of it. */
export const electric = flag('lighting') ? new Electric() : null
