import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type Fixture } from './design'
import { electric } from './light'
import { tint } from './photometry'
import type { Lamp } from './place'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { vec3, uniform, normalWorld, positionWorld, instancedBufferAttribute, dot, cameraPosition, max, sin, time } = TSL as unknown as Record<string, N>

const join = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map(q => { const a = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(a.attributes)) if (k !== 'position' && k !== 'normal') a.deleteAttribute(k); return a }))!
const cyl = (r0: number, r1: number, h: number, seg = 12, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open)
const ring = (r: number, t: number, seg = 48) => new THREE.TorusGeometry(r, t, 8, seg).rotateX(Math.PI / 2)
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z)
const round = (n: number, r: number, at: (a: number) => THREE.BufferGeometry[]) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return at(a).map(g => g.rotateY(-a).translate(Math.cos(a) * r, 0, Math.sin(a) * r)) }).flat()

/** Each fitting: its body, and the part that is seen to shine. A projector looks along +z, and whatever hangs is upright. */
const SHAPES: Record<Fixture, () => { body: THREE.BufferGeometry; lens: THREE.BufferGeometry; metal: boolean }> = {
  projector: () => ({ metal: false, body: join([cyl(0.075, 0.075, 0.2, 16, true).rotateX(Math.PI / 2), cyl(0.075, 0.045, 0.07, 16).rotateX(-Math.PI / 2).translate(0, 0, -0.13), cyl(0.068, 0.068, 0.2, 16, true).scale(-1, 1, 1).rotateX(Math.PI / 2), box(0.02, 0.16, 0.05).translate(0.085, -0.06, -0.02), box(0.02, 0.16, 0.05).translate(-0.085, -0.06, -0.02), box(0.19, 0.02, 0.05).translate(0, -0.14, -0.02)]), lens: new THREE.CircleGeometry(0.066, 20).translate(0, 0, 0.02) }),
  linear: () => ({ metal: false, body: box(1.1, 0.055, 0.05).translate(0, 0, -0.027), lens: new THREE.PlaneGeometry(1.06, 0.035).translate(0, 0, 0.001) }),
  inground: () => ({ metal: true, body: join([ring(0.13, 0.016, 32), cyl(0.13, 0.13, 0.03, 24).translate(0, -0.03, 0)]), lens: new THREE.CircleGeometry(0.118, 24).rotateX(-Math.PI / 2).translate(0, -0.006, 0) }),
  lantern: () => {
    const R = 0.3, H = 0.72, post = round(6, R, () => [cyl(0.018, 0.018, H, 8), new THREE.SphereGeometry(0.032, 8, 6).translate(0, H / 2 + 0.03, 0), new THREE.ConeGeometry(0.03, 0.16, 6).translate(0, H / 2 + 0.13, 0), new THREE.SphereGeometry(0.026, 8, 6).translate(0, -H / 2 - 0.02, 0)])
    // Over each pane stands a small gable, and the roof rises steeply to a knop.
    const gable = round(6, R * 0.87, a => { void a; const s = new THREE.Shape([new THREE.Vector2(-0.14, 0), new THREE.Vector2(0.14, 0), new THREE.Vector2(0, 0.24)]); s.holes.push(new THREE.Path().absarc(0, 0.08, 0.042, 0, Math.PI * 2)); return [new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false }).rotateY(Math.PI / 2).translate(0, H / 2, 0)] })
    const bars = round(6, R * 0.865, () => [box(0.012, H, 0.01), box(0.012, 0.012, 0.28).translate(0, H * 0.18, 0), box(0.012, 0.012, 0.28).translate(0, -H * 0.18, 0)])
    return { metal: true, body: join([...post, ...gable.map(g => g), ...bars, cyl(R * 1.04, R * 1.04, 0.035, 6).translate(0, H / 2, 0), cyl(R * 1.04, R * 0.94, 0.05, 6).translate(0, -H / 2, 0), new THREE.ConeGeometry(R * 0.86, 0.62, 6, 1, true).translate(0, H / 2 + 0.33, 0), new THREE.SphereGeometry(0.05, 10, 8).translate(0, H / 2 + 0.67, 0), ring(0.045, 0.01, 16).rotateX(Math.PI / 2).translate(0, H / 2 + 0.76, 0), new THREE.ConeGeometry(R * 0.7, 0.2, 6).rotateX(Math.PI).translate(0, -H / 2 - 0.12, 0), new THREE.SphereGeometry(0.04, 10, 8).translate(0, -H / 2 - 0.25, 0)]), lens: cyl(R * 0.83, R * 0.83, H * 0.97, 6, true) }
  },
  crown: () => {
    const R = 0.95; return { metal: true, body: join([ring(R, 0.022), ring(R, 0.014).translate(0, 0.12, 0), cyl(R, R, 0.1, 48, true).translate(0, 0.06, 0), ...round(12, R, () => [cyl(0.055, 0.02, 0.05, 10).translate(0, 0.16, 0), cyl(0.02, 0.02, 0.14, 10).translate(0, 0.25, 0)]), ...round(3, R / 2, () => [cyl(0.008, 0.008, Math.hypot(R, 1), 6).rotateZ(Math.atan2(R, 1)).translate(0, 0.62, 0)]), new THREE.SphereGeometry(0.06, 12, 8).translate(0, 1.13, 0)]), lens: join(round(12, R, () => [new THREE.SphereGeometry(0.03, 10, 8).scale(1, 1.9, 1).translate(0, 0.37, 0)])) }
  },
  candles: () => {
    const R = 0.34; return { metal: true, body: join([cyl(0.022, 0.022, 0.7, 10).translate(0, 0.1, 0), new THREE.SphereGeometry(0.06, 12, 8).translate(0, -0.24, 0), new THREE.SphereGeometry(0.045, 12, 8).translate(0, 0.46, 0), ...round(6, R / 2, () => [cyl(0.01, 0.01, R, 8).rotateZ(Math.PI / 2).translate(0, -0.06, 0)]), ...round(6, R, () => [cyl(0.045, 0.016, 0.04, 10).translate(0, -0.03, 0), cyl(0.016, 0.016, 0.15, 10).translate(0, 0.06, 0)])]), lens: join(round(6, R, () => [new THREE.SphereGeometry(0.024, 10, 8).scale(1, 1.9, 1).translate(0, 0.175, 0)])) }
  },
  bollard: () => ({ metal: false, body: join([cyl(0.1, 0.12, 0.78, 8).translate(0, -0.46, 0), cyl(0.13, 0.13, 0.06, 8).translate(0, 0.05, 0), new THREE.ConeGeometry(0.13, 0.12, 8).translate(0, 0.14, 0)]), lens: cyl(0.085, 0.085, 0.08, 16, true).translate(0, -0.02, 0) }),
}

/** The fittings themselves, as they hang and stand in the church. */
export class Bodies {
  readonly group = new THREE.Group()
  private shapes = new Map<Fixture, ReturnType<(typeof SHAPES)[Fixture]>>()
  private matter = (metal: boolean) => { const m = new THREE.MeshStandardNodeMaterial() as N, c = metal ? vec3(0.2, 0.125, 0.062) : vec3(0.3, 0.265, 0.205); m.colorNode = c; m.roughnessNode = TSL.float(metal ? 0.42 : 0.8); m.metalnessNode = TSL.float(metal ? 0.55 : 0); if (electric) m.emissiveNode = electric.glow(c, positionWorld, normalWorld); return m as THREE.Material }
  private metal?: THREE.Material; private paint?: THREE.Material
  private bright = uniform(1) as N
  private key = ''
  constructor() { this.group.name = 'lights' }

  /** `level` is the dimmer of each group. */
  set(lamps: Lamp[], level: (g: string) => number) {
    const key = lamps.map(l => `${l.id}${l.fixture}${l.at}${l.aim}`).join(); if (key !== this.key) { this.key = key; this.build(lamps) }
    for (const m of this.group.children as THREE.InstancedMesh[]) {
      const glow = m.userData.glow as THREE.InstancedBufferAttribute | undefined, mine = m.userData.lamps as Lamp[]; if (!glow) continue
      mine.forEach((was, i) => { const l = lamps.find(q => q.id === was.id) ?? was, v = level(l.group) * l.level, c = tint(l.kelvin), k = v > 0 ? 0.35 + 0.65 * Math.sqrt(v) : 0.012; glow.setXYZ(i, c[0] * k, c[1] * k, c[2] * k) }); glow.needsUpdate = true
    }
  }
  private build(lamps: Lamp[]) {
    this.clear(); const M = new THREE.Matrix4(), q = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1)
    this.metal ??= this.matter(true); this.paint ??= this.matter(false)
    const kinds = [...new Set(lamps.map(l => l.fixture))]
    for (const f of kinds) {
      const mine = lamps.filter(l => l.fixture === f), s = this.shapes.get(f) ?? SHAPES[f](); this.shapes.set(f, s); const turned = f === 'projector' || f === 'linear'
      const body = new THREE.InstancedMesh(s.body, s.metal ? this.metal : this.paint, mine.length), glow = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 3), 3), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) as N, hung = mine[0].hook !== undefined
      const g = instancedBufferAttribute(glow), face = max(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs(), 0.2)
      // Electric candles are steady. Old glass in a lantern is uneven, so its light is too.
      m.colorNode = g.mul(f === 'lantern' ? sin(positionWorld.y.mul(23)).mul(0.06).add(0.72).mul(face.mul(0.5).add(0.5)).mul(0.95) : 2.2).mul(this.bright).mul(electric ? electric.relief : 1); void time
      const lens = new THREE.InstancedMesh(s.lens, m, mine.length); lens.userData = { glow, lamps: mine }
      mine.forEach((l, i) => { q.fromArray(l.at); if (turned) { const z = new THREE.Vector3(...l.aim), x = new THREE.Vector3(...l.side); M.makeBasis(x, z.clone().cross(x), z).setPosition(q) } else M.makeTranslation(q.x, q.y, q.z); body.setMatrixAt(i, M); lens.setMatrixAt(i, M) })
      for (const o of [body, lens]) { o.frustumCulled = false; o.castShadow = false; this.group.add(o) }
      if (hung) {
        const top = f === 'lantern' ? 1.16 : f === 'crown' ? 1.17 : 0.48, chain = new THREE.InstancedMesh(cyl(0.011, 0.011, 1, 6), this.metal, mine.length); chain.frustumCulled = false
        mine.forEach((l, i) => { const long = Math.max(0.05, l.hook! - l.at[1] - top); chain.setMatrixAt(i, M.compose(q.set(l.at[0], l.at[1] + top + long / 2, l.at[2]), new THREE.Quaternion().setFromAxisAngle(up, 0), one.set(1, long, 1))) }); this.group.add(chain); one.set(1, 1, 1)
      }
    }
  }
  /** Every fitting for the still renderer, each in a plain material that the tracer knows. */
  still(): { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; colour: THREE.Color; shines: boolean; metal: boolean }[] {
    return (this.group.children as THREE.InstancedMesh[]).flatMap(o => Array.from({ length: o.count }, (_, i) => {
      const matrix = new THREE.Matrix4(); o.getMatrixAt(i, matrix); const g = o.userData.glow as THREE.InstancedBufferAttribute | undefined, metal = o.material === this.metal
      return { geometry: o.geometry, matrix, shines: !!g, metal, colour: g ? new THREE.Color(g.getX(i), g.getY(i), g.getZ(i)) : metal ? new THREE.Color(0.2, 0.125, 0.062) : new THREE.Color(0.3, 0.265, 0.205) }
    }))
  }
  private clear() { for (const o of [...this.group.children] as THREE.InstancedMesh[]) { o.removeFromParent(); if (o.userData.glow) (o.material as THREE.Material).dispose(); o.dispose() } }
}
