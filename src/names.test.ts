import { readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

// macOS and Windows take `Guide.tsx` and `guide.ts` for one module, so the build fails there and nowhere else.
it('no two modules differ only in capitals', () => {
  const seen = new Map<string, string>(), clash: string[][] = []
  for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(f)) continue
    const name = f.replace(/\.tsx?$/, ''), had = seen.get(name.toLowerCase()); if (had !== undefined) clash.push([had, f]); else seen.set(name.toLowerCase(), f)
  }
  expect(clash).toEqual([])
})
