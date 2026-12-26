/** Wind after EN 1991-1-4, open country (terrain II). Speeds in m/s, pressures in Pa. */
const AIR = 1.25, ROUGH = 0.05, KR = 0.19
export const mean = (vb: number, z: number) => vb * KR * Math.log(Math.max(2, z) / ROUGH)
export const turbulence = (z: number) => 1 / Math.log(Math.max(2, z) / ROUGH)
/** Pressure of the strongest gust. */
export const gust = (vb: number, z: number) => (1 + 7 * turbulence(z)) * 0.5 * AIR * mean(vb, z) ** 2

/**
 * Logarithmic decrement of a structure's own damping (EN 1991-1-4, Table F.2). A lone shaft loses little; the Stuttgart
 * tower measured 0.039. One that rises out of a church loses more, as buildings do: 0.08 lies between the code's steel
 * (0.05) and concrete (0.10) buildings.
 */
export const DAMPING = { concrete: 0.03, stone: 0.03, steel: 0.012, timber: 0.06 } as const
export const DAMPING_IN_CHURCH = 0.08

/** Structural factor cs·cd (Annex B): gusts do not strike everywhere at once, but they can feed a slow sway. */
export function dynamicFactor(vb: number, h: number, b: number, hz: number, decrement: number) {
  const zs = Math.max(2, 0.6 * h), L = 300 * (Math.min(200, zs) / 200) ** (0.67 + 0.05 * Math.log(ROUGH)), v = mean(vb, zs)
  const B2 = 1 / (1 + 0.9 * ((b + h) / L) ** 0.63), f = (hz * L) / v, S = (6.8 * f) / (1 + 10.2 * f) ** (5 / 3)
  const R = (size: number) => { const e = ((4.6 * size) / L) * f; return e < 1e-6 ? 1 : 1 / e - (1 - Math.exp(-2 * e)) / (2 * e * e) }
  const R2 = (Math.PI ** 2 / (2 * decrement)) * S * R(h) * R(b)
  const nu = Math.max(0.08, hz * Math.sqrt(R2 / (B2 + R2))), root = Math.sqrt(2 * Math.log(nu * 600)), kp = Math.max(3, root + 0.6 / root), I = turbulence(zs)
  return { factor: (1 + 2 * kp * I * Math.sqrt(B2 + R2)) / (1 + 7 * I), resonance: R2, background: B2, peak: kp, intensity: I }
}

/**
 * Vortices leave a round tower first on one side, then the other. When they keep time with its sway it swings across the
 * wind (Annex E, method 1). `tall` is the length that stands free. A taper (metres of width lost per metre) muddles the
 * vortices: only the stretch whose width stays within 2.5% either way is taken to keep time, which is our own reading.
 * Returns the wind that does it and the swing at the top, in metres.
 */
export function vortex(vb: number, h: number, b: number, hz: number, kgPerMetre: number, decrement: number, tall = h, taper = 0) {
  const strouhal = 0.18, critical = (b * hz) / strouhal, top = mean(vb, h)
  if (critical > 1.25 * top) return { critical, swing: 0 }
  const Re = (b * critical) / 15e-6, scruton = (2 * kgPerMetre * decrement) / (AIR * b * b)
  // Side force of the vortices against the Reynolds number: 0.7, falling to 0.2, and rising again to 0.3.
  const lerp = (a: number, c: number, p: number, q: number) => p + ((q - p) * (Math.log10(Re) - Math.log10(a))) / (Math.log10(c) - Math.log10(a))
  const c0 = Re < 3e5 ? 0.7 : Re < 5e5 ? lerp(3e5, 5e5, 0.7, 0.2) : Re < 5e6 ? 0.2 : Re < 1e7 ? lerp(5e6, 1e7, 0.2, 0.3) : 0.3
  const ratio = critical / top, side = ratio <= 0.83 ? c0 : Math.max(0, (3 - 2.4 * ratio) * c0), slender = tall / b, band = taper > 0 ? 0.05 / taper : Infinity
  let y = 0
  for (let i = 0; i < 30; i++) {
    const along = Math.min(slender, band, y < 0.1 ? 6 : y < 0.6 ? 4.8 + 12 * y : 12), a = along / slender
    y = (1 / strouhal ** 2) * (1 / scruton) * 0.13 * Math.min(0.6, 3 * a * (1 - a + (a * a) / 3)) * side
  }
  return { critical, swing: y * b }
}

/** Earthquake: greatest acceleration (m/s²) of something that sways at `hz`, for ground shaking of `g` (EN 1998-1, type 1, ground B). */
export function shaking(g: number, hz: number, isolated: boolean) {
  // Isolators let the ground slide beneath, which slows the sway to about three seconds and adds damping.
  const T = isolated ? Math.max(3, 1 / hz) : 1 / hz, S = 1.2, Tb = 0.15, Tc = 0.5, Td = 2, eta = isolated ? 0.7 : 1, a = g * 9.81 * S
  return T < Tb ? a * (1 + (T / Tb) * (2.5 * eta - 1)) : T < Tc ? a * 2.5 * eta : T < Td ? a * 2.5 * eta * (Tc / T) : a * 2.5 * eta * ((Tc * Td) / (T * T))
}
