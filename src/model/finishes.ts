/** What a statue may be carved in or cast of. */
export const FINISHES = ['limestone', 'paintedStone', 'marble', 'alabaster', 'bronze', 'oak', 'paintedWood', 'gildedWood'] as const
export type StatueFinish = (typeof FINISHES)[number]
export const FINISH_NAMES: Record<StatueFinish, string> = {
  limestone: 'Limestone', paintedStone: 'Painted limestone', marble: 'White marble', alabaster: 'Alabaster', bronze: 'Bronze', oak: 'Carved oak', paintedWood: 'Painted wood', gildedWood: 'Gilded wood',
}
