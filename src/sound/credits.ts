/** One recording used for the sound. The licences ask that its maker, licence and changes be named wherever the sound is published. */
export interface Credit { what: string; title: string; by: string; licence: string; terms: string; source: string; changes: string }

const CC0 = { licence: 'CC0 1.0', terms: 'https://creativecommons.org/publicdomain/zero/1.0/' }, BY4 = { licence: 'CC BY 4.0', terms: 'https://creativecommons.org/licenses/by/4.0/' }
const SA3 = { licence: 'CC BY-SA 3.0', terms: 'https://creativecommons.org/licenses/by-sa/3.0/' }, SA4 = { licence: 'CC BY-SA 4.0', terms: 'https://creativecommons.org/licenses/by-sa/4.0/' }
const PD = { licence: 'Public domain', terms: 'https://creativecommons.org/publicdomain/mark/1.0/' }
const BELL = 'Cut to single strokes, steady noise lowered, the great bell’s dying away drawn out a little, set louder or softer, and played at the pitch of each bell.', SONG = 'Cut into stretches, set to a common loudness, lowest rumble removed, and heard in the echo of the building.'

/** Everyone whose recordings are heard. Those marked BY-SA stay under that licence in their changed form too. */
export const CREDITS: Credit[] = [
  { what: 'Organ', title: 'Baroque organ of Norrfjärden church, Sweden (sample set for GrandOrgue)', by: 'Lars Palo', ...SA4, source: 'https://familjenpalo.se/', changes: 'Ninety pipes chosen from eight stops, shortened, made mono, set to a common loudness, and played at other pitches and lengths.' },
  { what: 'Designed organ', title: 'Baroque organ of Norrfjärden church, Sweden (sample set for GrandOrgue)', by: 'Lars Palo', ...SA4, source: 'https://familjenpalo.se/', changes: 'One hundred and twenty-six pipes chosen, shortened, made mono, set to a common loudness, then played at the pitch, width, voicing and wind of the organ that was designed.' },
  { what: 'Designed organ', title: 'Studio Acusticum organ, Piteå, Sweden (sample set for GrandOrgue)', by: 'Lars Palo, Graham Goode and Panos Ghekas', licence: 'CC BY-SA 2.5', terms: 'https://creativecommons.org/licenses/by-sa/2.5/', source: 'https://familjenpalo.se/', changes: 'Two hundred and thirteen pipes chosen, and changed in the same way.' },
  { what: 'Score', title: 'Toccata in B minor, by Eugène Gigout', by: 'Edition by Gérard Gréco, Mutopia Project', licence: 'CC BY-SA 3.0', terms: 'https://creativecommons.org/licenses/by-sa/3.0/', source: 'https://www.mutopiaproject.org/ftp/GigoutE/Toccata/', changes: 'Turned into times and keys for a designed organ. The registrations follow the score.' },
  { what: 'Echo', title: 'York Minster impulse response', by: 'OpenAIR, University of York', ...BY4, source: 'https://webfiles.york.ac.uk/OPENAIR/IRs/york-minster/', changes: 'Direct sound removed, shortened, and made to die away at the rate each building calls for.' },
  { what: 'Great bell', title: 'G19-15-Single Clock Tower Hits', by: 'craigsmith', ...CC0, source: 'https://freesound.org/people/craigsmith/sounds/438212/', changes: BELL },
  { what: 'Middle bell', title: 'Albert Clock Bell', by: 'iainmccurdy', ...BY4, source: 'https://freesound.org/people/iainmccurdy/sounds/433773/', changes: BELL },
  { what: 'Small bell', title: 'BellChurch', by: 'www.bonson.ca', ...BY4, source: 'https://freesound.org/people/www.bonson.ca/sounds/12651/', changes: BELL },
  { what: 'Footsteps', title: 'Fantozzi’s Footsteps (Grass/Sand & Stone)', by: 'Fantozzi', ...CC0, source: 'https://opengameart.org/content/fantozzis-footsteps-grasssand-stone', changes: 'Made mono and set to a common loudness.' },
  { what: 'Chant', title: 'Veni creator spiritus', by: 'Membeth', ...PD, source: 'https://commons.wikimedia.org/wiki/File:Veni.creator.spiritus.ogg', changes: SONG },
  { what: 'Chant', title: 'Binaural catholic gregorian chant mass liturgy', by: 'Suso_Ramallo', ...BY4, source: 'https://freesound.org/people/Suso_Ramallo/sounds/320530/', changes: SONG },
  { what: 'Chant', title: 'Kyrie eleison, from Vespers of Saint Vincent Pallotti', by: 'Schola Gregoriana, conducted by Fr Dariusz Smolarek; Fundacja Caecilianum and WSD SAC', ...SA3, source: 'https://commons.wikimedia.org/wiki/File:Schola_Gregoriana-Kyrie_eleison.ogg', changes: SONG },
]
