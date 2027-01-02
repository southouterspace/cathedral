import { mates, readMaze, type Maze } from './design'

/** Measures of Chartres, in the axis of its lines: E. Reißmann, 2011. Its middle is 3.035 m of 12.407 m, and its line 8.25 cm of 42.6 cm. */
const LOOK = { hand: 'left', outline: 'round', size: null, core: 0.245, line: 0.194, lay: 'line', heart: 'bare', petals: 6, teeth: false, stone: 'dark', ground: 'limestone', place: 'nave', along: null } as const satisfies Partial<Maze>
const of = (rings: number, turns: number[][], first: [number, number][], last: [number, number][], look: Partial<Maze> = {}): Maze => ({ ...LOOK, rings, arms: turns.length + 1, turns, first: mates(rings, first), last: mates(rings, last), ...look })
const LABRYS = [[2, 5, 8], [1, 4, 7, 10], [3, 6, 9]]

export const CHARTRES = of(11, LABRYS, [[0, 5], [1, 2], [3, 4], [6, 11], [7, 8], [9, 10]], [[7, 12], [10, 11], [8, 9], [1, 6], [4, 5], [2, 3]], { heart: 'petals', teeth: true })
const AMIENS: Maze = { ...CHARTRES, outline: 'octagon', size: 12.8, heart: 'cross', teeth: false, lay: 'way', ground: 'marble' }

export interface Model { id: string; name: string; where: string; about: string; source: string; maze: Maze }
const FREI = 'pattern after A. Frei, blogmymaze, 2018'
export const MODELS: Model[] = [
  { id: 'chartres', name: 'Chartres', where: 'About 1200 to 1221', about: 'The best known, 12.9 m across. The dark lines stand for walls, and one walks on the pale stone.', source: 'J. Saward, Chartres FAQs, labyrinthos.net. Plan and measures: E. Reißmann, blogmymaze, 2011', maze: CHARTRES },
  { id: 'amiens', name: 'Amiens', where: '1288, relaid', about: 'The way of Chartres in an octagon, 42 feet across. Here one walks on the dark stone. In the middle lay a plate with a cross, the bishop and the three master masons.', source: 'J. Saward, labyrinthos.net; W. H. Matthews, Mazes and Labyrinths, 1922', maze: AMIENS },
  { id: 'auxerre', name: 'Auxerre', where: 'Lost, known from a manuscript', about: 'Like Chartres but for the walks beside the way in. On Easter Monday the dean and canons danced here with a ball and sang of Christ risen.', source: `M. Eisenberg, Performing the Passion, Trans 13, 2009; ${FREI}`, maze: of(11, LABRYS, [[0, 3], [1, 2], [4, 5], [6, 11], [7, 8], [9, 10]], [[9, 12], [10, 11], [7, 8], [1, 6], [2, 3], [4, 5]]) },
  { id: 'reims', name: 'Reims', where: 'Taken out in 1779', about: 'An octagon with a small bastion at four corners, where the master masons were shown. The bastions are not built here.', source: `W. H. Matthews, Mazes and Labyrinths, 1922; ${FREI}`, maze: of(11, [[2, 5, 9], [1, 4, 7, 10], [2, 6, 9]], [[0, 3], [1, 2], [4, 5], [6, 7], [8, 9], [10, 11]], [[9, 12], [10, 11], [7, 8], [5, 6], [3, 4], [1, 2]], { outline: 'octagon', lay: 'way', ground: 'marble' }) },
  { id: 'otfrid', name: 'Otfrid', where: 'Gospel book, 9th century', about: 'Eleven rings and no axes but the one of the way in. It was drawn in a book of the Gospels before the axes made a cross of it.', source: 'H. Kern, Through the Labyrinth, 2000, as told by blogmymaze', maze: of(11, [], [[0, 3], [1, 2], [4, 7], [5, 6], [8, 11], [9, 10]], [[1, 4], [2, 3], [5, 8], [6, 7], [9, 12], [10, 11]]) },
  { id: 'cretan', name: 'Ancient', where: 'Older than the Church', about: 'The seven rings found on the coins of Knossos. The makers of the church labyrinths began from it.', source: 'H. Kern, Through the Labyrinth, 2000, as told by blogmymaze', maze: of(7, [], [[0, 3], [1, 2], [4, 7], [5, 6]], [[1, 4], [2, 3], [5, 8], [6, 7]]) },
]
export const mazeOf = (s: string): Maze => readMaze(s) ?? CHARTRES
