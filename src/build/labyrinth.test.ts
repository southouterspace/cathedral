import { expect, it } from 'vitest'
import { labyrinthLines, legs } from './labyrinth'

it('walks every quarter of every ring once', () => {
  const way = legs(), cells = way.flatMap(l => Array.from({ length: Math.abs(l.to - l.from) }, (_, i) => `${l.ring}:${Math.min(l.from, l.to) + i}`))
  expect(way.length).toBe(31); expect(new Set(cells).size).toBe(44); expect(cells.length).toBe(44)
})
it('has one way from the door to the middle, with no short cut', () => {
  // Flood the floor on a fine grid: the middle is reached, and only by a walk as long as the real one.
  const R = 6.45, { paths, core } = labyrinthLines(R), N = 520, s = (2 * R + 1) / N, wall = new Uint8Array(N * N), id = (x: number, z: number) => Math.floor((z + R + 0.5) / s) * N + Math.floor((x + R + 0.5) / s)
  for (const p of paths) for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], [c, d] = p[i + 1], n = Math.ceil(Math.hypot(c - a, d - b) / (s * 0.4)); for (let k = 0; k <= n; k++) { const x = a + ((c - a) * k) / n, z = b + ((d - b) * k) / n; for (const [e, f] of [[0, 0], [s * 0.6, 0], [0, s * 0.6]]) wall[id(x + e, z + f)] = 1 } }
  const dist = new Int32Array(N * N).fill(-1), q = [id(0.17, R + 0.4)]; dist[q[0]] = 0
  for (let h = 0; h < q.length; h++) for (const o of [1, -1, N, -N]) { const t = q[h] + o; if (t < 0 || t >= N * N || wall[t] || dist[t] >= 0) continue; dist[t] = dist[q[h]] + 1; q.push(t) }
  const reached = dist[id(0, core * 0.3)]
  expect(reached).toBeGreaterThan(0); expect(reached * s).toBeGreaterThan(200)
})
