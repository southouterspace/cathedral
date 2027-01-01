import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { daylight, MOON, nightfall } from './sun'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, dot, equirectUV, float, floor, fract, max, mix, mx_fractal_noise_float, normalWorldGeometry, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3 } = TSL as unknown as Record<string, N>

/** The sky behind the church: the same light that falls on the stone, with clouds in it by day and stars by night. */
export class Heaven {
  private light: N
  private sun: N = uniform(new THREE.Vector3(0, 1, 0)); private glow: N = uniform(new THREE.Color(1, 1, 1)); private level: N = uniform(1); private night: N = uniform(0)
  constructor(first: THREE.Texture) { this.light = texture(first, equirectUV(normalWorldGeometry)) }
  set(dir: THREE.Vector3, sky: THREE.Texture) {
    const L = daylight(dir)
    this.light.value = sky; this.sun.value.copy(dir); this.level.value = L.level; this.night.value = nightfall(dir)
    // The last red leaves the clouds soon after sunset, and the moon silvers them.
    this.glow.value.copy(L.sun).lerp(new THREE.Color(0.24, 0.3, 0.42), THREE.MathUtils.smoothstep(-dir.y, 0.06, 0.22))
  }
  node: N = Fn(() => {
    const d = normalWorldGeometry.normalize().toConst(), base = this.light.rgb.toConst(), up = max(d.y, 0), near = max(dot(d, this.sun), 0)
    // Clouds lie on a flat ceiling, so they crowd together towards the horizon.
    const p = d.xz.div(up.add(0.12)).toConst(), warp = mx_fractal_noise_float(p.mul(0.55), 2).mul(0.5)
    const heap = mx_fractal_noise_float(vec2(p.x.mul(0.9).add(warp), p.y.mul(1.3)).add(3.7), 5).toConst(), wisp = mx_fractal_noise_float(vec2(p.x.mul(0.5).add(p.y.mul(0.3)), p.y.mul(2.6)).add(11.3), 4)
    const thick = smoothstep(0.08, 0.62, heap).mul(0.85).add(smoothstep(0.1, 0.7, wisp).mul(0.35)).clamp(0, 1).mul(smoothstep(0.015, 0.2, up)).toConst()
    const lit = this.glow.mul(this.level).mul(float(0.95).add(near.pow(6).mul(1.4))).add(base.mul(0.35)), under = base.mul(0.75).add(this.level.mul(0.08))
    const cloud = mix(lit, under, smoothstep(0.3, 0.95, heap).mul(0.65))
    const disc = smoothstep(0.99985, 0.99996, near).mul(18).add(near.pow(1400).mul(2.5)).mul(thick.oneMinus())
    const toward = max(dot(d, vec3(MOON.x, MOON.y, MOON.z)), 0), moon = smoothstep(0.99990, 0.99994, toward).mul(0.75).add(toward.pow(900).mul(0.05)).add(toward.pow(60).mul(0.012)).mul(this.night).mul(thick.oneMinus().max(0.25))
    // Stars, a few thousand, each in its own cell of the sky.
    const q = d.mul(130), c = floor(q), r = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), star = smoothstep(0.35, 0.05, fract(q).sub(0.5).length()).mul(smoothstep(0.991, 1, r)).mul(smoothstep(0, 0.25, up)).mul(this.night).mul(0.9)
    return mix(base, cloud, thick).add(this.glow.mul(disc).mul(this.level)).add(vec3(0.95, 0.96, 0.9).mul(moon)).add(vec3(0.85, 0.92, 1).mul(star).mul(thick.oneMinus()))
  })()
}

/** Meadow and trodden earth, for the ground about the church. */
export const meadow = (over: (grass: N) => N = c => c): N => Fn(() => {
  const p = positionWorld.xz, far = smoothstep(180, 30, p.length()), broad = mx_fractal_noise_float(p.mul(0.035), 3), tuft = mx_fractal_noise_float(p.mul(1.7), 3).mul(far), blade = mx_fractal_noise_float(p.mul(vec2(9, 9)), 2).mul(smoothstep(60, 8, positionWorld.sub(TSL.cameraPosition as N).length()))
  const green = mix(vec3(0.115, 0.15, 0.045), vec3(0.2, 0.2, 0.075), broad.mul(0.5).add(0.5)), earth = vec3(0.25, 0.2, 0.13)
  return over(mix(green, earth, smoothstep(0.35, 0.75, broad.add(tuft.mul(0.35)))).mul(tuft.mul(0.3).add(blade.mul(0.35)).add(1)))
})()
