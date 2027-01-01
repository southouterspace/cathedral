/** Everything that was done, so that it can be taken back. Changes named alike and made close together count as one. */
export interface History<T> { now: () => T; push: (next: T, what?: string) => void; undo: () => boolean; redo: () => boolean; past: () => string[] }
export function createHistory<T>(first: T, { keep = 60, pause = 900, clock = () => Date.now() } = {}): History<T> {
  let past: { at: T; what: string }[] = [], now = first, next: { at: T; what: string }[] = [], last = { what: '', t: -Infinity }
  return {
    now: () => now, past: () => past.map(p => p.what),
    push: (v, what = '') => { if (v === now) return; const t = clock(), same = !!what && last.what === what && t - last.t < pause; last = { what, t }; if (!same) past = [...past, { at: now, what }].slice(-keep); now = v; next = [] },
    undo: () => { const p = past.pop(); if (!p) return false; next.push({ at: now, what: p.what }); now = p.at; last.what = ''; return true },
    redo: () => { const p = next.pop(); if (!p) return false; past.push({ at: now, what: p.what }); now = p.at; last.what = ''; return true },
  }
}
