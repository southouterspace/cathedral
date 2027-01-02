/** Work lands on main switched off. `?flags=church` turns it on in this browser, `?flags=` turns it off again. Each flag brings the ones it is built on. */
const KEY = 'cathedral.flags'
const BRINGS: Record<string, string[]> = { church: ['bay'], belfry: ['church', 'bay'], mosaic: ['church', 'bay'], modern: ['church', 'bay'], organ: ['church', 'bay'], heights: ['church', 'bay'], chapels: ['church', 'bay'], land: ['church', 'bay'], masonry: ['church', 'bay'], lighting: ['church', 'bay'], masters: ['church', 'bay'], tracery: ['church', 'bay'], waves: ['church', 'bay'], columns: ['bay'], quiet: ['bay'], seating: ['church', 'bay'], sanctuary: ['church', 'bay'], drawings: ['church', 'bay'], labyrinth: ['church', 'bay'], dome: ['church', 'bay'], crucifix: ['church', 'bay'] }
export function flag(name: 'bay' | 'church' | 'belfry' | 'mosaic' | 'modern' | 'organ' | 'heights' | 'chapels' | 'land' | 'masonry' | 'masters' | 'tracery' | 'waves' | 'columns' | 'quiet' | 'seating' | 'sanctuary' | 'lighting' | 'drawings' | 'labyrinth' | 'dome' | 'crucifix'): boolean {
  try {
    const asked = new URLSearchParams(location.search).get('flags')
    if (asked !== null) localStorage.setItem(KEY, asked)
    const on = (localStorage.getItem(KEY) ?? '').split(',')
    return on.includes(name) || on.some(f => BRINGS[f]?.includes(name))
  } catch { return false }
}
