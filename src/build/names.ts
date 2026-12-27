/** A part that stands alone is named after the set it was taken from, and so is a chapel, or a bay with one, that differs from the others. */
export const baseOf = (set: string) => (set.startsWith('own ') ? set.slice(4).split('|')[0] : /^(apse|aisle) \d+$/.test(set) ? set.split(' ')[0] : set)
