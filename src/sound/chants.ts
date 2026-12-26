import { cents } from './dsp'

/**
 * Five melodies that a cathedral of 1190 to 1350 would have sung. Each letter is a place on the four-line staff, a to m
 * from the bottom, as in the GABC files of GregoBase, which these were checked against. `x` makes the next note flat.
 * Only the notes are kept: the length marks in modern books are the editors' own, so the rhythm here comes from the
 * words and the bars.
 */
export interface Chant { id: string; title: string; about: string; source: string; mode: number; clef: 3 | 4
  /** Pitch of the note C on the clef's line, in hertz. Plainsong has no fixed pitch, so each sits where men sing easily. */
  doh: number; verses: string[] }

export const CHANTS: Chant[] = [
  {
    id: 'veni-creator', title: 'Veni Creator Spiritus', mode: 8, clef: 3, doh: 212, source: 'https://gregobase.net/chant/2923',
    about: 'Hymn to the Holy Ghost, ninth century, usually credited to Rabanus Maurus. Sung at Pentecost and at the consecration of churches. The words are those from before the revision of 1632.',
    verses: [
      've(e)ni(f) cre(ed)á(e)tor(fe) spí(h)ri(i)tus(h) ; men(h)tes(e) tu(f)ó(h)rum(ih) ví(i)si(j)ta(i) : im(h)ple(ij) su(hg)pér(fe)na(hi) grá(e)ti(f)a(h) ; quae(gh) tu(f) cre(ed)á(f)sti(fgf) pé(e)cto(d)ra(e) ::',
      'ac(e)cén(f)de(ed) lu(e)men(fe) sén(h)si(i)bus(h) ; in(h)fún(e) da(f)mó(h)rem(ih) cór(i)di(j)bus(i) : in(h)fír(ij)ma(hg) no(fe)stri(hi) cór(e)po(f)ris(h) ; vir(gh)tú(f)te(ed) fir(f)mans(fgf) pér(e)pe(d)ti(e) ::',
      'ho(e)stem(f) re(ed)pél(e)las(fe) lón(h)gi(i)us(h) ; pa(h)cém(e)que(f) do(h)nes(ih) pró(i)ti(j)nus(i) : du(h)ctó(ij)re(hg) sic(fe) te(hi) praé(e)vi(f)o(h) ; vi(gh)té(f)mus(ed) o(f)mne(fgf) nó(e)xi(d)um(e) ::',
      'per(e) te(f) sci(ed)á(e)mus(fe) da(h) pa(i)trem(h) ; no(h)scá(e)mus(f) at(h)que(ih) fí(i)li(j)um(i) : te(h) u(ij)tri(hg)ús(fe)que(hi) spí(e)ri(f)tum(h) ; cre(gh)dá(f)mus(ed) o(f)mni(fgf) tém(e)po(d)re(e) :: a(efe)men(de) ::',
    ],
  },
  {
    id: 'kyrie', title: 'Kyrie Orbis factor', mode: 1, clef: 4, doh: 240, source: 'https://gregobase.net/chant/9845',
    about: 'The Greek plea for mercy that opens the Mass, sung nine times: three to the Father, three to the Son and three to the Holy Ghost.',
    verses: [
      'ký(hxi)ri(hg)e(hd) , e(fhged)léi(cd)son(d) :: ký(hxi)ri(hg)e(hd) , e(fhged)léi(cd)son(d) :: ký(hxi)ri(hg)e(hd) , e(fhged)léi(cd)son(d) ::',
      'chrí(hg)ste(kjkjhg) , e(hgfed)léi(cd)son(d) :: chrí(hg)ste(kjkjhg) , e(hgfed)léi(cd)son(d) :: chrí(hg)ste(kjkjhg) , e(hgfed)léi(cd)son(d) ::',
      'ký(h)ri(g)e(hghd) , e(fhged)léi(cd)son(d) :: ký(h)ri(g)e(hghd) , e(fhged)léi(cd)son(d) :: ký(dfd)ri(cd)e(dggfed) , e(cefed)léi(cd)son(d) ::',
    ],
  },
  {
    id: 'pange-lingua', title: 'Pange lingua', mode: 3, clef: 4, doh: 236, source: 'https://gregobase.net/chant/1310',
    about: 'Saint Thomas Aquinas wrote these words on the Eucharist for the new feast of Corpus Christi in 1264. The last two verses are the Tantum ergo.',
    verses: [
      'pan(e)ge(e) lin(f)gua(ed) glo(g)ri(g)ó(hj)si(j) , cór(jk)po(j)ris(j) my(i)sté(h)ri(j)um(ihg) : san(g)gui(h)nís(j)que(i) pre(h)ti(g)ó(h)si(g) , quem(h) in(i) mun(g)di(g) pré(e)ti(h)um(hd) : fru(e)ctus(g) ven(g)tris(e) ge(g)ne(h)ró(h)si(g) , rex(h) ef(i)fú(g)dit(hg) gén(fe)ti(d)um(e) ::',
      'no(e)bis(e) da(f)tus(ed) no(g)bis(g) na(hj)tus(j) , ex(jk) in(j)tá(j)cta(i) vír(h)gi(j)ne(ihg) : et(g) in(h) mun(j)do(i) con(h)ver(g)sá(h)tus(g) , spar(h)so(i) ver(g)bi(g) sé(e)mi(h)ne(hd) : su(e)i(g) mo(g)ras(e) in(g)co(h)lá(h)tus(g) , mi(h)ro(i) clau(g)sit(hg) ór(fe)di(d)ne(e) ::',
      'tan(e)tum(e) er(f)go(ed) sa(g)cra(g)mén(hj)tum(j) , ve(jk)ne(j)ré(j)mur(i) cér(h)nu(j)i(ihg) : et(g) an(h)tí(j)quum(i) do(h)cu(g)mén(h)tum(g) , no(h)vo(i) ce(g)dat(g) rí(e)tu(h)i(hd) : prae(e)stet(g) fi(g)des(e) sup(g)ple(h)mén(h)tum(g) , sén(h)su(i)um(g) de(hg)fé(fe)ctu(d)i(e) ::',
      'ge(e)ni(e)tó(f)ri(ed) ge(g)ni(g)tó(hj)que(j) , laus(jk) et(j) ju(j)bi(i)lá(h)ti(j)o(ihg) : sa(g)lus(h) ho(j)nor(i) vir(h)tus(g) quo(h)que(g) , sit(h) et(i) be(g)ne(g)dí(e)cti(h)o(hd) : pro(e)ce(g)dén(g)ti(e) ab(g) u(h)tró(h)que(g) , com(h)par(i) sit(g) lau(hg)dá(fe)ti(d)o(e) :: a(efe)men(de) ::',
    ],
  },
  {
    id: 'victimae', title: 'Victimae paschali laudes', mode: 1, clef: 4, doh: 236, source: 'https://gregobase.net/chant/1086',
    about: 'The Easter sequence, eleventh century, usually credited to Wipo of Burgundy. One stanza the Middle Ages also sang, Credendum est, was dropped in 1570 and is not here yet.',
    verses: [
      'ví(d)cti(c)mae(d) pa(f)schá(g)li(f) lau(e)des(d) , ím(h)mo(g)lent(e) chri(g)sti(f)á(e)ni(d) :: á(h)gnus(j) red(k)é(h)mit(g) o(h)ves(h) ; chri(h)stus(g) ín(h)no(g)cens(f) pa(e)tri(d) , re(f)con(g)ci(d)li(e)á(d)vit(c) pec(e)ca(f)tó(e)res(d) ::',
      'mors(h) et(j) vi(k)ta(h) du(g)él(h)lo(h) , con(h)fli(g)xé(h)re(g) mi(f)rán(e)do(d) ; dux(f) vi(g)tae(d) mór(e)tu(d)us(c) , re(e)gnat(f) vi(e)vus(d) ::',
      'dic(a) no(c)bis(d) ma(f)rí(g)a(ed) , quid(c) vi(f)dí(e)sti(d) in(e) ví(c)a(d) :: se(f)púl(h)crum(g) chri(h)sti(f) vi(g)vén(fe)tis(d) ; et(d) gló(g)ri(f)am(g) vi(h)di(g) re(f)sur(g)gén(fe)tis(d) :: an(a)gé(c)li(d)cos(f) te(g)stes(ed) , su(c)dá(f)ri(e)um(d) et(e) ve(c)stes(d) ::',
      'sur(f)ré(h)xit(g) chri(h)stus(f) spes(g) me(fe)a(d) ; prae(d)cé(g)det(f) su(g)os(h) in(g) ga(f)li(g)laé(fe)am(d) :: scí(h)mus(j) chri(k)stum(h) sur(h)re(g)xís(h)se(h) , a(h) mór(j)tu(g)is(f) ve(e)re(d) ; tu(c) no(f)bis(e) vi(g)ctor(h) rex(h) , mi(f)se(g)ré(fe)re(d) :: a(ded)men(cd) ::',
    ],
  },
  {
    id: 'salve-regina', title: 'Salve Regina', mode: 1, clef: 4, doh: 236, source: 'https://gregobase.net/chant/2715',
    about: 'Evening antiphon to Our Lady, eleventh century, in the solemn melody. The familiar simple melody is much later. It is sung as first written, “Salve, Regina misericordiae”: the word “mater” was added in the sixteenth century.',
    verses: [
      'sál(hhgh)ve(d) , re(hg)gí(fefgf)na(ed) ; mi(dc)se(d)ri(ef)cór(g)di(dec)ae(d) :: ví(hhgh)ta(d) , dul(hg)cé(fefgf)do(ed) ; et(c) spes(d) no(ef)stra(g) , sál(dec)ve(d) ::',
      'ad(df) te(h) cla(g)má(gfh)mus(e) ; éx(g)su(f)les(edg) , fí(c)li(d)i(edg) hé(fe)vae(d) :: ad(df) te(h) su(j)spi(g)rá(gfg)mus(h) ; ge(d)mén(fg)tes(g) et(d) flen(fed)tes(c) ; in(d) hac(dcf) la(gh)cri(g)má(fe)rum(g) val(fe)le(dcd) ::',
      'e(ffg)ia(f) er(gh)go(h) , ad(j)vo(g)cá(hgf)ta(d) no(g)stra(h) ; il(k)los(k) tu(jijk)os(h) , mi(k)se(j)ri(h)cór(gfh)des(g) ó(de)cu(f)los(edc) ; ad(cd) nos(f) con(gf)vér(dcd)te(d) ::',
      'et(d) je(a)sum(cd) , be(d)ne(de)dí(edd)ctum(c) fru(g)ctum(f) ven(ed)tris(g) tu(fe)i(dcd) ; no(dhxi)bis(h) , post(hgf) hoc(g) ex(d)sí(f)li(fe)um(dc) , o(efe)stén(d)de(d) :: o(hhghij) cle(ihg)mens(h) :: o(ghijji) pi(hg)a(gh) :: o(hdfedcd) , (defg)dul(gf)cis(gh) vir(d)go(c) ma(d)rí(dgff)a(ed) ::',
    ],
  },
]

export interface Note { step: number; flat: boolean; beats: number }
export interface Syllable { text: string; notes: Note[]; ends: boolean }
export type Bar = ',' | ';' | ':' | '::'
export interface Line { syllables: Syllable[]; bar: Bar }

/** Steps counted from the clef's C. A note sung twice on one syllable is held instead. */
export function read(verse: string, clef: 3 | 4): Line[] {
  const doh = clef === 4 ? 'j' : 'h', lines: Line[] = []; let syllables: Syllable[] = []
  for (const word of verse.trim().split(/\s+/)) {
    if (/^(,|;|::?)$/.test(word)) { if (syllables.length) lines.push({ syllables, bar: word as Bar }); syllables = []; continue }
    const parts = [...word.matchAll(/([^()]*)\(([a-mx]+)\)/g)]
    if (parts.map(p => p[0]).join('') !== word) throw new Error(`Cannot read “${word}”`)
    parts.forEach((p, i) => {
      const notes: Note[] = []; let flat = false
      for (const l of p[2]) {
        if (l === 'x') { flat = true; continue }
        const step = l.charCodeAt(0) - doh.charCodeAt(0), last = notes.at(-1)
        if (last?.step === step && last.flat === flat) last.beats++; else notes.push({ step, flat, beats: 1 })
        flat = false
      }
      // Notes with no letters of their own carry on the vowel before them.
      if (!p[1] && syllables.length) syllables.at(-1)!.notes.push(...notes)
      else syllables.push({ text: p[1] || 'o', notes, ends: i === parts.length - 1 })
    })
  }
  if (syllables.length) lines.push({ syllables, bar: '::' })
  return lines
}

/** Pure fifths, as the Middle Ages reckoned the scale. */
const SCALE = [1, 9 / 8, 81 / 64, 4 / 3, 3 / 2, 27 / 16, 243 / 128]
export function pitch(step: number, flat = false) {
  const o = Math.floor(step / 7), d = step - o * 7
  return (flat && d === 6 ? 16 / 9 : SCALE[d]) * 2 ** o
}
/** How far one note is above another, in cents. */
export const interval = (from: number, to: number) => Math.log(to / from) / Math.log(cents(1))

export interface Sung { step: number; flat: boolean; at: number; dur: number; syllable: number }
export const BEAT = 0.42
const HOLD: Record<Bar, number> = { ',': 0.9, ';': 1.25, ':': 1.5, '::': 2.1 }
export const BREATH: Record<Bar, number> = { ',': 0.32, ';': 0.6, ':': 0.95, '::': 1.7 }
export const stressed = (text: string) => /[áéíóúý]/.test(text)

/** Free, speech-like time: even notes, a little more on the accents, broadening into each bar. */
export function sing(line: Line, beat = BEAT) {
  const out: Sung[] = []; let at = 0
  line.syllables.forEach((s, i) => {
    const last = i === line.syllables.length - 1, near = i === line.syllables.length - 2
    s.notes.forEach((n, k) => {
      const end = last && k === s.notes.length - 1
      const dur = beat * (n.beats + (stressed(s.text) && k === 0 ? 0.12 : 0) + (s.ends && k === s.notes.length - 1 && !last ? 0.06 : 0) + (near ? 0.14 : 0) + (last && !end ? 0.25 : 0) + (end ? HOLD[line.bar] : 0))
      out.push({ step: n.step, flat: n.flat, at, dur, syllable: i }); at += dur
    })
  })
  return { notes: out, length: at, rest: BREATH[line.bar] }
}
