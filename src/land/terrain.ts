import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import type { Soil } from '../model/params'
import { HALF } from './design'
import type { Patch } from './tools'
import { REACH, WIDE } from './real'
import type { Site } from './site'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { float, fwidth, max, mix, mx_fractal_noise_float, normalWorldGeometry, positionWorld, smoothstep, uniform, vec3 } = TSL as unknown as Record<string, N>

/** How far apart the lines of the ground lie: close about the church, wider towards the horizon. */
const NEAR = 1.25
function axis(lo: number, hi: number, FAR: number, fine: boolean) {
  const mid: number[] = [], n = Math.ceil((hi - lo) / NEAR); for (let i = 0; i <= n; i++) mid.push(lo + ((hi - lo) * i) / n)
  const out = (from: number, way: number) => { const l: number[] = []; let s = NEAR, v = from; while (Math.abs(v) < FAR) { s = Math.min(s * 1.05, Math.abs(v) < HALF ? (fine ? 2.2 : 3.5) : Math.abs(v) < REACH[1] ? (fine ? 9 : 14) : 48); v += way * s; l.push(Math.abs(v) > FAR ? way * FAR : v) } return l }
  return [...out(lo, -1).reverse(), ...mid, ...out(hi, 1)]
}

/** How far the sheet of ground runs out: to the edge of the meadow, or to the horizon of a real place. */
export const reachOf = (s: Site) => (s.land.form === 'real' && s.land.real ? WIDE - 100 : 400)

/** The ground as a sheet, drawn again wherever a tool has touched it. */
export class Terrain {
  geometry = new THREE.BufferGeometry()
  private xs: number[]; private zs: number[]; private off: Float32Array; private pos: Float32Array; private nor: Float32Array
  constructor(public site: Site) {
    const px = site.outline.map(p => p[0]), pz = site.outline.map(p => p[1]), m = site.land.apron + 24, far = reachOf(site)
    this.xs = axis(Math.min(...px) - m, Math.max(...px) + m, far, far > 500); this.zs = axis(Math.min(...pz) - m, Math.max(...pz) + m, far, far > 500)
    const w = this.xs.length, h = this.zs.length, n = w * h; this.off = new Float32Array(n); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3)
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const x = this.xs[i], z = this.zs[j]; this.off[k] = Math.abs(x) > 210 || Math.abs(z) > 210 ? 200 : site.off(x, z); this.pos[k * 3] = x; this.pos[k * 3 + 2] = z }
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage))
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), far * 1.75)
    this.draw()
    // Nothing is laid under the platform, where a crypt may be.
    // Each square of a real place is folded the way its ground runs, or a steep bank would look like a comb.
    const real = site.land.form === 'real', y = (k: number) => this.pos[k * 3 + 1], idx: number[] = [], under = (k: number) => this.off[k] < -1
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if (under(a) || under(b) || under(c) || under(d)) continue; if (real ? Math.abs(y(b) - y(c)) < Math.abs(y(a) - y(d)) : (i + j) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b) }
    this.geometry.setIndex(idx)
  }
  /** Whether this sheet was laid out for the same church with the same clear ground, so that only its heights differ. */
  fits(s: Site) { return reachOf(s) === reachOf(this.site) && (s.land.form !== 'real' || s.land.real?.heights === this.site.land.real?.heights) && s.land.apron === this.site.land.apron && s.outline.length === this.site.outline.length && s.outline.every((p, i) => p[0] === this.site.outline[i][0] && p[1] === this.site.outline[i][1]) }
  draw(p: Patch = { x0: -1e9, x1: 1e9, z0: -1e9, z1: 1e9 }) {
    const { xs, zs, pos, nor, off, site } = this, w = xs.length, h = zs.length, first = (l: number[], v: number) => { const i = l.findIndex(q => q >= v); return i < 0 ? l.length : i }, a = first(xs, p.x0), b = Math.min(w, first(xs, p.x1) + 1), c = first(zs, p.z0), d = Math.min(h, first(zs, p.z1) + 1)
    for (let j = c; j < d; j++) for (let i = a; i < b; i++) { const k = j * w + i; pos[k * 3 + 1] = site.earth(xs[i], zs[j], off[k]) }
    for (let j = Math.max(0, c - 1); j < Math.min(h, d + 1); j++) for (let i = Math.max(0, a - 1); i < Math.min(w, b + 1); i++) {
      const k = j * w + i, i0 = Math.max(0, i - 1), i1 = Math.min(w - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(h - 1, j + 1), sx = (pos[(j * w + i1) * 3 + 1] - pos[(j * w + i0) * 3 + 1]) / (xs[i1] - xs[i0]), sz = (pos[(j1 * w + i) * 3 + 1] - pos[(j0 * w + i) * 3 + 1]) / (zs[j1] - zs[j0]), l = Math.hypot(sx, 1, sz)
      nor[k * 3] = -sx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = -sz / l
    }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.attributes.normal.needsUpdate = true
  }
  /** The same sheet with the picture coordinates that the still renderer asks for. */
  still() { const g = this.geometry.clone(), n = this.pos.length / 3, uv = new Float32Array(n * 2); for (let k = 0; k < n; k++) { uv[k * 2] = this.pos[k * 3]; uv[k * 2 + 1] = this.pos[k * 3 + 2] } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g }
  dispose() { this.geometry.dispose() }
}

const BARE: Record<Soil, [string, number]> = { rock: ['#8d887c', 0], gravel: ['#8a7658', 0.02], sand: ['#b39a68', 0.03], clay: ['#8b6548', 0.01] }
/** What the grass turns into where the ground is steep, and the lines of equal height that show while it is being shaped. */
export class Turf {
  private bare: N = uniform(new THREE.Color('#8a7658'))
  /** Slope at which grass gives way, as the upright part of the normal. */
  private holds: N = uniform(0.86)
  private lined: N = uniform(0)
  /** How far the ground can be seen before the air takes it, and the colour it goes. */
  private ends: N = uniform(390)
  private air: N = uniform(new THREE.Color('#aab8c8'))
  private thick: N = uniform(0)
  set(soil: Soil, steepest: number) { this.bare.value.set(BARE[soil][0]); this.holds.value = 1 / Math.hypot(1, steepest / 1.18) }
  set lines(on: boolean) { this.lined.value = on ? 1 : 0 }
  /** `far` is where the sheet ends. A real place keeps its hills, and they turn blue with distance. */
  reach(far: number) { this.ends.value = far - 10; this.thick.value = far > 500 ? 1 : 0 }
  set sky(c: THREE.Color) { this.air.value.copy(c) }
  /** How much of the ground shows at its far edge. */
  get fade(): N { return smoothstep(this.ends, this.ends.mul(mix(0.385, 0.8, this.thick)), positionWorld.xz.length()) }
  /** Colour after the air has had its share. */
  get seen(): N { const o = (TSL as N).output, d = positionWorld.sub((TSL as N).cameraPosition).length(); return (TSL as N).vec4(mix(o.rgb, this.air, d.div(-6500).exp().oneMinus().mul(this.thick)), o.a) }
  over = (near: N): N => {
    // From far off a country shows broad tones of green, darker on its steep sides, and no single tufts.
    const spot = positionWorld.xz, tone = mx_fractal_noise_float(spot.mul(0.0045), 4).mul(0.5).add(0.5), country = mix(vec3(0.07, 0.1, 0.034), vec3(0.19, 0.2, 0.078), tone).mul(mix(0.42, 1, smoothstep(0.9, 0.995, normalWorldGeometry.y)))
    const grass = mix(near, country, smoothstep(120, 420, spot.length()).mul(this.thick))
    const y = positionWorld.y, up = normalWorldGeometry.y, rough = mx_fractal_noise_float(positionWorld.mul(vec3(0.5, 2.2, 0.5)), 3)
    const earth = this.bare.mul(rough.mul(0.35).add(0.8)), ground = mix(earth, grass, smoothstep(this.holds.sub(0.07), this.holds.add(0.03), up.add(rough.mul(0.05))))
    const line = (gap: number, wide: number) => { const q = y.sub(0.5).div(gap), f = q.fract().sub(0.5).abs().sub(0.5).abs().div(max(fwidth(q), 1e-4)); return smoothstep(wide, wide - 0.8, f).mul(smoothstep(0.45, 0.2, fwidth(q))) }
    // On level ground a line would spread into a stain.
    const away = positionWorld.xz.length(), tilt = smoothstep(0.99999, 0.9995, up), lines = max(line(1, 1.1).mul(0.35).mul(smoothstep(520, 260, away)), line(5, 1.9).mul(0.75).mul(smoothstep(1500, 700, away))).mul(tilt).mul(this.lined)
    return mix(ground, vec3(0.95, 0.72, 0.3), lines.mul(float(0.8)))
  }
}
