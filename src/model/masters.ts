import type { StatueFinish } from './finishes'

/**
 * Scans of real sculptures. Each file is `public/statues/masters/<id>.glb`, loaded with `loadStatue('masters/<id>')`.
 * They are true to size in metres, stand on y = 0 and face +z. A scan is all one stone, so use a bare finish and not a painted one.
 */
export interface Master {
  id: string
  name: string
  by: string
  date: string
  /** Where the original is, and what it is made of. */
  original: string
  /** A figure stands in a niche; a seated figure or a group needs an altar or a chapel of its own; a relief hangs on a wall; a bust stands on a shelf or pillar. */
  kind: 'figure' | 'seated' | 'group' | 'relief' | 'bust'
  /** A plain back was never meant to be seen, so it goes against a wall. */
  back: 'carved' | 'plain'
  /** Width, height and depth in metres. */
  size: [number, number, number]
  scan: Scan
  note?: string
}
export interface Scan { from: string; number: string; url: string; licence: string }

/** How a place names a scan, so that it is not taken for the carved saint of the same name. It is also its file. */
export const PRE = 'masters/'
export const masterOf = (who: string) => (who.startsWith(PRE) ? MASTERS.find(m => m.id === who.slice(PRE.length)) : undefined)
/** What the original is made of, or the nearest stone the workshop has. */
export const nativeFinish = (m: Master): StatueFinish => (/marble/i.test(m.original) ? 'marble' : /bronze/i.test(m.original) ? 'bronze' : /terracotta/i.test(m.original) ? 'alabaster' : 'limestone')
/** A scan is all one stone, so it can wear only what is one stuff throughout. */
export const BARE: StatueFinish[] = ['limestone', 'marble', 'alabaster', 'bronze', 'oak']
export const barely = (m: Master, f?: StatueFinish) => (f && BARE.includes(f) ? f : nativeFinish(m))
/** Places made for one kind of scan only. */
export const ONLY = ['relief', 'bust']
/** A relief hangs where a relief was meant to hang and a bust stands on a pillar, and nothing else does. */
export const suits = (m: Master, role: string) => (ONLY.includes(m.kind) || ONLY.includes(role) ? m.kind === role : true)

/** The museum's casts were scanned and given to the public domain. No credit is asked, but it is owed. */
const smk = (number: string, file: string): Scan => ({
  from: 'Statens Museum for Kunst, Copenhagen, Royal Cast Collection', number, licence: 'Public domain',
  url: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}`,
})

export const MASTERS: Master[] = [
  { id: 'pieta', name: 'The Pietà of Saint Peter’s', by: 'Michelangelo', date: '1498–1499', original: 'Saint Peter’s Basilica, Vatican. Marble', kind: 'group', back: 'plain', size: [1.72, 1.76, 0.92], scan: smk('KAS115', 'Michelangelo Buonarroti, Maria med den døde Jesus, Peterskirkepietà, , KAS115, Statens Museum for Kunst, 3D model.stl') },
  { id: 'bruges-madonna', name: 'Our Lady of Bruges', by: 'Michelangelo', date: 'About 1503–1505', original: 'Church of Our Lady, Bruges. Marble', kind: 'seated', back: 'carved', size: [0.56, 1.29, 0.64], scan: smk('KAS225', 'Michelangelo Buonarroti, Maria siddende med barnet, Brüggemadonna, , KAS225, Statens Museum for Kunst, 3D model.stl') },
  { id: 'taddei-tondo', name: 'Our Lady with the Child and Saint John, the Taddei Tondo', by: 'Michelangelo', date: 'About 1504–1505', original: 'Royal Academy of Arts, London. Marble', kind: 'relief', back: 'plain', size: [0.98, 1.05, 0.19], scan: smk('KAS85', 'Michelangelo Buonarroti, Tondo Maria med Jesus og Johannes Døberen, Madonna Taddei, , KAS85, Statens Museum for Kunst, 3D model.stl'), note: 'Left unfinished by the sculptor.' },
  { id: 'francis', name: 'Saint Francis of Assisi', by: 'Donatello', date: '1446–1450', original: 'High altar of Saint Anthony’s, Padua. Bronze', kind: 'figure', back: 'carved', size: [0.57, 1.52, 0.57], scan: smk('KAS1959', 'Ubekendt, Frans af Assisi, KAS1959, Statens Museum for Kunst, 3D model.stl') },
  { id: 'baptist', name: 'Saint John the Baptist', by: 'Donatello', date: '1457', original: 'Siena Cathedral. Bronze', kind: 'figure', back: 'carved', size: [0.56, 1.89, 0.41], scan: smk('KAS446', 'Ubekendt, Johannes Døberen, , KAS446, Statens Museum for Kunst, 3D model.stl'), note: 'The museum notes that the right arm of the original is not the first one.' },
  { id: 'mater-dolorosa', name: 'Our Lady of Sorrows', by: 'Germain Pilon', date: 'About 1585', original: 'Louvre, Paris. Terracotta', kind: 'seated', back: 'plain', size: [1.2, 1.73, 0.75], scan: smk('KAS1999', 'Ubekendt, Siddende Jomfru Maria, Mater dolorosa, , KAS1999, Statens Museum for Kunst, 3D model.stl'), note: 'The back is hollow.' },
  { id: 'angel-bamberg', name: 'The smiling angel of Bamberg', by: 'Unknown', date: 'About 1230–1240', original: 'Bamberg Cathedral. Sandstone', kind: 'figure', back: 'carved', size: [0.6, 1.74, 1.24], scan: smk('KAS1221', 'Ubekendt, Englen Gabriel med due, , KAS1221, Statens Museum for Kunst, 3D model.stl'), note: 'The museum names him Gabriel, with a question mark. One wing reaches far behind him, so he needs a deep place.' },
  { id: 'kunigunde', name: 'Saint Cunigunde', by: 'Unknown', date: 'About 1240', original: 'Bamberg Cathedral. Sandstone', kind: 'figure', back: 'plain', size: [0.55, 1.77, 0.47], scan: smk('KAS862', 'Ubekendt, Kejserinde Kunigunde med kirkemodel ikke Bamberg , , KAS862, Statens Museum for Kunst, 3D model.stl'), note: 'The empress holds a model of a church.' },
  { id: 'ecclesia', name: 'The Church triumphant', by: 'Unknown', date: 'About 1230', original: 'Strasbourg Cathedral, now in the Musée de l’Œuvre Notre-Dame. Sandstone', kind: 'figure', back: 'plain', size: [0.69, 2.02, 0.66], scan: smk('KAS396', 'Ubekendt, Ecclesia sancta, Den sejrende kristendom med korsstav, , KAS396, Statens Museum for Kunst, 3D model.stl'), note: 'An allegory and not a saint: crowned, with the cross and the chalice.' },
  { id: 'pitti-tondo', name: 'Our Lady with the Child and Saint John, the Pitti Tondo', by: 'Michelangelo', date: 'About 1505', original: 'Bargello, Florence. Marble', kind: 'relief', back: 'plain', size: [0.81, 0.89, 0.15], scan: smk('KAS2202', 'Michelangelo Buonarroti, Tondo Madonna med barn og bog, Madonna Pitti, , KAS2202, Statens Museum for Kunst, 3D model.stl') },
  { id: 'singing-boys', name: 'Boys singing from a choir book', by: 'Luca della Robbia', date: 'About 1432–1437', original: 'Singing gallery of Florence Cathedral, now in its museum. Marble', kind: 'relief', back: 'plain', size: [0.66, 1.04, 0.35], scan: smk('KAS2042', 'Ubekendt, Drenge syngende efter korbog, , KAS2042, Statens Museum for Kunst, 3D model.stl'), note: 'Made for the singers’ gallery, so it belongs by an organ or a choir.' },
  { id: 'prophet-book', name: 'A prophet with a book', by: 'Baccio Bandinelli and Giovanni Bandini', date: '1547–1572', original: 'Choir screen of Florence Cathedral. Marble', kind: 'relief', back: 'plain', size: [0.37, 0.96, 0.11], scan: smk('KAS1691', 'Ubekendt, Kappeklædt, gammel mand med skriftrulle, profet , , KAS1691, Statens Museum for Kunst, 3D model.stl'), note: 'The museum calls him a prophet with a question mark and does not name the sculptor. The choir screen is the work of these two.' },
  { id: 'prophet-cloak', name: 'A prophet in a cloak', by: 'Baccio Bandinelli and Giovanni Bandini', date: '1547–1572', original: 'Choir screen of Florence Cathedral. Marble', kind: 'relief', back: 'plain', size: [0.37, 0.96, 0.12], scan: smk('KAS1690', 'Ubekendt, Kappeklædt mand, profet , , KAS1690, Statens Museum for Kunst, 3D model.stl'), note: 'The museum calls him a prophet with a question mark and does not name the sculptor. The choir screen is the work of these two.' },
  { id: 'christ-crucified-bust', name: 'Christ, from the crucifix of Padua', by: 'Donatello', date: '1444–1447', original: 'Over the high altar of Saint Anthony’s, Padua. Bronze', kind: 'bust', back: 'plain', size: [0.41, 0.49, 0.32], scan: smk('KAS1648', 'Ubekendt, Kristus på krucifiks, , KAS1648, Statens Museum for Kunst, 3D model.stl'), note: 'A cast of the head and shoulders alone.' },
  { id: 'young-baptist-bust', name: 'Saint John the Baptist as a boy', by: 'Antonio Rossellino', date: 'About 1470', original: 'Pinacoteca Comunale, Faenza. Marble', kind: 'bust', back: 'carved', size: [0.3, 0.38, 0.19], scan: smk('KAS334', 'Ubekendt, Johannes Døberen som barn, , KAS334, Statens Museum for Kunst, 3D model.stl'), note: 'Once given to Desiderio da Settignano.' },
]
