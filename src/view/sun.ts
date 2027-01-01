import * as THREE from 'three/webgpu'

export const PLACES = [
  { id: 'chartres', name: 'Chartres', lat: 48.45 }, { id: 'paris', name: 'Paris', lat: 48.85 }, { id: 'cologne', name: 'Cologne', lat: 50.94 },
  { id: 'florence', name: 'Florence', lat: 43.77 }, { id: 'rome', name: 'Rome', lat: 41.9 },
] as const
export type PlaceId = (typeof PLACES)[number]['id']
export interface SkyTime { place: PlaceId; month: number; day: number; hour: number; /** A real site has its own latitude, and the church may be turned away from due east: where its altar points, in degrees from north. */ lat?: number; turn?: number }

const rad = Math.PI / 180
const DAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]

/**
 * Direction to the sun by true solar time (noon is when the sun crosses due south, as a sundial reads it).
 * The church is oriented: x is south, z is west, so the altar lies towards -z.
 */
export function sunDirection(t: SkyTime) {
  const lat = (t.lat ?? PLACES.find(p => p.id === t.place)!.lat) * rad
  const n = DAYS[t.month - 1] + t.day, g = ((2 * Math.PI) / 365) * (n - 1)
  // Spencer's series for the declination.
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const h = (t.hour - 12) * 15 * rad
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h)
  const south = Math.sin(lat) * Math.cos(dec) * Math.cos(h) - Math.cos(lat) * Math.sin(dec)
  const west = Math.cos(dec) * Math.sin(h)
  const a = ((t.turn ?? 90) - 90) * rad; return new THREE.Vector3(south * Math.cos(a) + west * Math.sin(a), up, west * Math.cos(a) - south * Math.sin(a)).normalize()
}

/** 0 by day, 1 once it is dark. */
export const nightfall = (dir: THREE.Vector3) => 1 - THREE.MathUtils.smoothstep(dir.y, -0.18, 0.02)

/** Where a full moon hangs at midnight, high in the south-west, so that it falls on the west front and through the south windows. */
export const MOON = new THREE.Vector3(0.62, 0.62, 0.48).normalize()
/** Moonlight, once the last of the dusk has gone. It is silver to the eye, and far stronger than it truly is, as in a painting. */
export const moonlight = (dir: THREE.Vector3) => new THREE.Color(0.5, 0.66, 1).multiplyScalar(0.42 * THREE.MathUtils.smoothstep(-dir.y, 0.1, 0.28))

/** Colour and strength of sun and sky for a sun height. Sunlight reddens as it crosses more air. */
export function daylight(dir: THREE.Vector3) {
  const e = Math.max(0, dir.y), day = THREE.MathUtils.smoothstep(dir.y, -0.02, 0.12)
  const air = 1 / (e + 0.15 * (Math.asin(e) / rad + 3.885) ** -1.253)
  const sun = new THREE.Color(Math.exp(-0.09 * (air - 1) * 0.5), Math.exp(-0.17 * (air - 1) * 0.62), Math.exp(-0.32 * (air - 1) * 0.75)).multiply(new THREE.Color(1, 0.95, 0.87))
  // The sky holds its light a while after the sun has gone.
  const dusk = Math.max(day, 0.5 * THREE.MathUtils.smoothstep(dir.y, -0.2, 0.02))
  const zenith = new THREE.Color(0.2, 0.4, 0.85).lerp(new THREE.Color(0.06, 0.09, 0.2), 1 - dusk)
  const horizon = new THREE.Color(0.75, 0.86, 1).lerp(new THREE.Color(1, 0.62, 0.36), Math.exp(-e * 7) * dusk).lerp(new THREE.Color(0.06, 0.07, 0.12), 1 - dusk)
  return { sun, power: day, zenith, horizon, level: 0.12 + 0.3 * (dusk - day) + 0.88 * day * (0.35 + 0.65 * Math.sqrt(e)) }
}

/** One sky for the live view and the render: an equirectangular map with a soft glow about the sun. */
export function skyTexture(dir: THREE.Vector3, w = 256, h = 128) {
  const L = daylight(dir), data = new Float32Array(w * h * 4), v = new THREE.Vector3(), c = new THREE.Color(), ground = new THREE.Color(0.2, 0.19, 0.15)
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
    const phi = ((k + 0.5) / w - 0.5) * 2 * Math.PI, th = ((j + 0.5) / h - 0.5) * Math.PI
    v.set(Math.cos(phi) * Math.cos(th), Math.sin(th), Math.sin(phi) * Math.cos(th))
    const up = Math.max(0, v.y), glow = Math.max(0, v.dot(dir))
    c.copy(L.horizon).lerp(L.zenith, 1 - Math.exp(-up * 3.2))
    if (v.y < 0) c.lerp(ground, THREE.MathUtils.smoothstep(-v.y, 0.02, 0.6))
    else c.add(new THREE.Color().copy(L.sun).multiplyScalar((Math.pow(glow, 8) * 0.18 + Math.pow(glow, 90) * 0.7) * L.power))
    c.multiplyScalar(L.level * 1.1)
    data[i] = c.r; data[i + 1] = c.g; data[i + 2] = c.b; data[i + 3] = 1
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.wrapS = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}
