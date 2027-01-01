import { expect, test } from 'vitest'
import { PRESETS } from '../model/params'
import { begin, openChurch } from './church'
import { paintFor } from './paint'
import { see } from './sight'

const chartres = begin(PRESETS.find(p => p.id === 'chartres')!.design)

test('the pictures show the glass, the saints and the mosaic', async () => {
  const w = { ...chartres, mosaic: [] }, s = openChurch(w); s.act([{ tool: 'mosaic', action: 'place', at: 'apse vault', what: 'stars' }])
  const eye = s.before('apse vault')!, bare = see(w, eye, 60, 60, await paintFor(w)).rgb, blue = see(s.now(), eye, 60, 60, await paintFor(s.now())).rgb; expect(bare.reduce((n, v, i) => n + Number(Math.abs(v - blue[i]) > 30), 0)).toBeGreaterThan(300)
  const win = s.before('aisle nave 5 north')!, plain = see(w, win, 60, 60).rgb, lit = see(w, win, 60, 60, await paintFor(w)).rgb; expect(plain.reduce((n, v, i) => n + Number(Math.abs(v - lit[i]) > 30), 0)).toBeGreaterThan(200)
}, 60_000)
