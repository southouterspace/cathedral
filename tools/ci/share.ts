/** Deals files into parts that should take equally long: the slowest first, each to the part with least to do. A file never timed is taken to be middling slow. */
export function share(files: string[], ms: Record<string, number>, of: number): string[][] {
  const parts = Array.from({ length: of }, () => ({ files: [] as string[], ms: 0 })), cost = (f: string) => ms[f] ?? 5000
  for (const f of [...files].sort((a, b) => cost(b) - cost(a) || (a < b ? -1 : 1))) { const p = parts.reduce((least, p) => (p.ms < least.ms ? p : least)); p.files.push(f); p.ms += cost(f) }
  return parts.map(p => p.files)
}
