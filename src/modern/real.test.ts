import { describe, expect, it } from 'vitest'
import { analyseModern, trees } from './analyse'
import { MODERN_PRESETS, type ModernDesign } from './design'
import { archLine } from './form'
import { MODERN } from './materials'
import { props, round } from './section'
import { tower } from './tower'

const preset = (id: string) => MODERN_PRESETS.find(p => p.id === id)!.design
const part = (d: ModernDesign, p: string) => analyseModern(d).checks.find(c => c.part === p)!.safety

describe('against buildings that stand', () => {
  it('sways the Stuttgart television tower at the rate that was measured', () => {
    // Shaft 10.8 m wide at the ground and 5.04 m under the head; walls 60 cm, 30 cm from 10 m up, 19 cm at the head
    // (Archives of Civil Engineering, 2021). The head's weight is what is left of the 3000 t published for the tower.
    const width = (s: number) => 5.04 + (10.8 - 5.04) * (1 - s) ** 2, wall = (s: number) => (s * 150 < 10 ? 0.45 : 0.3 - 0.11 * s)
    const shaft = Array.from({ length: 200 }, (_, i) => props(round(width((i + 0.5) / 200), { wall: wall((i + 0.5) / 200) })).A * 0.75 * 2500).reduce((a, b) => a + b, 0)
    const r = tower({ from: 0, top: 150, width, wall, material: MODERN.concreteC50, squeeze: 0, bar: 0.015, drag: 0.7, extra: [[145, 3e6 - shaft - 48e3, 126], [150, 48e3, 60]], wind: 26, quake: 0, isolated: false, damper: 0 })
    // 0.193 Hz measured by Lenk in 1959 and 0.195 Hz in 2011.
    expect(r.hz).toBeGreaterThan(0.18); expect(r.hz).toBeLessThan(0.21)
  })

  it('hangs a chain into the line of the Gateway Arch', () => {
    // Its published centre line is y = 693.8597 - 68.7672 cosh(0.0100333 x) feet: the line of a chain whose load on each
    // foot of the ground grows with the depth below a line 693.86 feet up. That load goes in, and the arch must come out.
    const high = 625.0925, line = archLine('hung', 2 * 299.2239, high, s => ({ own: 0, flat: 693.8597 - high * s }))
    const off = Math.max(...line.map(([x, y]) => Math.abs(y - (693.8597 - 68.7672 * Math.cosh(0.0100333 * x)))))
    expect(off / high).toBeLessThan(0.01)
  })

  it('finds the Sagrada Família sound, at its real size', () => {
    const d = preset('sagrada')
    expect([d.naveSpan, d.height, d.towerHeight, d.bayLength]).toEqual([15, 45, 172.5, 7.5])
    // His own rule for a shaft of eight points: 1.40 m through.
    expect([d.points, d.columnDiameter]).toEqual([8, 1.4])
    expect(analyseModern(d).status).toBe('stands')
  })
})

describe('what form does', () => {
  it('leaves a hung arch in thrust, where a round one of the same stone is bent', () => {
    const d = preset('stone')
    expect(part(d, 'arch')).toBeGreaterThan(1.5)
    expect(part({ ...d, height: 25, archShape: 'round' }, 'arch')).toBeLessThan(0.8 * part({ ...d, height: 25 }, 'arch'))
  })
  it('balances a tree of branches at every knot', () => {
    const { nave } = trees(preset('forest'))
    nave.knots.forEach((k, i) => {
      if (k.level === 0 || k.level === 4) return
      let x = 0, z = 0
      for (const q of nave.knots) for (const [me, other] of [[q, nave.knots[q.parent]]]) if (other && (me === k || other === k)) {
        const far = me === k ? other : me, l = Math.hypot(me.x - other.x, me.y - other.y, me.z - other.z)
        x += (me.thrust * (far.x - k.x)) / l; z += (me.thrust * (far.z - k.z)) / l
      }
      expect(Math.hypot(x, z) / k.thrust, `knot ${i}`).toBeLessThan(1e-3)
    })
  })
  it('will not let old means do what only new ones can', () => {
    // A slim granite tower opens its joints and falls in the storm; tendons hold them shut.
    const slim = (squeeze: number) => tower({ from: 0, top: 150, width: s => 10 - 5 * s, wall: () => 0.5, material: MODERN.granite, squeeze, bar: 0, drag: 1.1, wind: 30, quake: 0.02, isolated: false, damper: 0 }).shaft
    expect(slim(0)).toBe(0); expect(slim(3)).toBeGreaterThan(1)
    // The hall's arches in loose limestone, and the forest's columns as thin as Gaudí's.
    expect(part({ ...preset('hall'), archMaterial: 'limestone', archWall: 0, prestress: 0 }, 'arch')).toBeLessThan(1)
    expect(part({ ...preset('forest'), columnMaterial: 'limestone', columnDiameter: 1.6 }, 'column')).toBeLessThan(1)
  })
})
