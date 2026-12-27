import { derive, PIED, type BayDesign } from '../model/params'
import type { Analysis } from './analyse'

/** How high the vault and how wide the nave could go before some part is no longer safe, with every thickness left as it is. Pieds. */
export interface Reach { height: number; span: number }
export function reach(d: BayDesign, judge: (d: BayDesign) => Analysis): Reach {
  const own: BayDesign = { ...d, scheme: 'free', vaultHeight: derive(d).H / PIED }
  const most = (key: 'vaultHeight' | 'naveSpan', top: number) => {
    const ok = (v: number) => judge({ ...own, [key]: v }).status === 'stands'
    let lo = own[key], hi = top
    if (!ok(lo)) return 0
    if (ok(hi)) return hi
    while (hi - lo > 1.5) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid }
    return Math.floor(lo)
  }
  return { height: most('vaultHeight', 500), span: most('naveSpan', 160) }
}
