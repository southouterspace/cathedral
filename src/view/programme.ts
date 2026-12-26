import type { IconId } from './icons'

/**
 * What the windows tell, from the ground up. Low windows teach the pilgrims beside them, the choir looks on the Passion,
 * and the light above the altar belongs to the Lord in glory. Each list is one window; a kind of window has several.
 */
export const PROGRAMME: Record<string, IconId[][]> = {
  // High nave: the signs of Christ and the witnesses to him.
  window: [['matthew', 'chi-rho', 'andrew', 'majesty'], ['mark', 'alpha-omega', 'james-great', 'lamb'], ['luke', 'pelican', 'philip', 'chalice'], ['john', 'lion-judah', 'bartholomew', 'vine'], ['keys', 'thomas', 'dove', 'star-of-jacob']],
  // Aisles: stories read close to.
  aisle: [['ark', 'annunciation', 'virgin-child', 'dove'], ['andrew', 'james-great', 'john-apostle', 'paul'], ['philip', 'bartholomew', 'thomas', 'keys'], ['matthew-apostle', 'james-less', 'simon', 'matthias'], ['seven-lamps', 'hand-of-god', 'chalice', 'jude']],
  corner: [['matthew', 'mark', 'luke', 'john']],
  apse: [['annunciation', 'virgin-child', 'majesty'], ['thorns', 'crucifixion', 'lamb'], ['scourges', 'nails', 'majesty']],
  chapel: [['star-of-jacob', 'annunciation', 'virgin-child'], ['lily', 'garden', 'maria'], ['twelve-stars', 'virgin-child', 'crucifixion'], ['thorns', 'lance-sponge', 'pelican'], ['chalice', 'vine', 'lamb']],
  rose: [['andrew', 'james-great', 'john-apostle', 'philip', 'bartholomew', 'thomas', 'matthew-apostle', 'james-less', 'simon', 'jude', 'matthias', 'keys']],
  rose2: [['matthew', 'mark', 'luke', 'john', 'star-of-jacob', 'lily', 'maria', 'twelve-stars']],
  lancet: [['ark', 'star-of-jacob', 'hand-of-god'], ['keys', 'paul', 'lamb'], ['garden', 'annunciation', 'virgin-child']],
  side: [['vine', 'pelican', 'chalice', 'dove']],
  wall: [['matthew', 'mark', 'luke', 'john', 'lamb', 'majesty']],
}
