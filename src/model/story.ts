/**
 * The story of salvation from Genesis to Jesus, told as pairs: a scene from the Old Testament (the type) and the scene in Christ that fulfils it.
 *
 * Every pair says who draws the parallel. Where Scripture draws it, that is the witness. Where Scripture does not, a Father of the Church
 * or an early Church writer does, and he is named. If a scene was chosen here to show a parallel that was drawn more generally, the text says so.
 * Some pairs also carry a note from a modern Catholic scholar, beside the older witness and never in its place. The notes on Hahn and Bergsma
 * come from their own articles. Those on Pitre come from his course outline and from a study guide to his book, not from the book itself.
 * Every quotation was checked against the text, and story.test.ts holds it to the passage kept in story.passages.json.
 *
 * Order: the Old Testament's own order from creation to Elias. The prophets then follow the order of what they foretold, from the Virgin's
 * child to Christ in glory, so the row that begins with light ends with his coming. LIFE_ORDER gives the New Testament scenes in Gospel order.
 *
 * The chapters follow the ages of the world in Augustine, On the Catechising of the Uninstructed. Editions are those of symbols.ts:
 * Douay-Rheims names and Psalm numbers (1 and 2 Kings are the books of Samuel), and New Advent's text of the Fathers.
 */

export interface Scene {
  /** Id of the picture in view/icons.ts. */
  scene: string
  title: string
  /** Plain text, ready to show. */
  text: string
  source: string
  /** The source's own words, without quotation marks. */
  quote?: string
}

export interface Parallel {
  /** Scripture, a Father of the Church, or an early writer who is not counted among the Fathers without reserve. */
  by: 'Scripture' | 'Father' | 'Writer'
  /** Ready to show, such as “Saint Paul”. */
  who: string
  text: string
  source: string
  quote?: string
}

/** What a Catholic scholar of our own day adds. Their work is in copyright, so it is reported in our words and never quoted. */
export interface ScholarNote {
  who: 'Scott Hahn' | 'Brant Pitre' | 'John Bergsma'
  text: string
  source: string
  /** Where the work, its outline or its study guide can be read. */
  link: string
}

export interface StoryPair {
  id: string
  chapter: ChapterId
  /** 1 for the pairs no church should be without, then 2, then 3. */
  rank: 1 | 2 | 3
  type: Scene
  fulfilment: Scene
  parallel: Parallel
  scholar?: ScholarNote
}

export interface Chapter {
  title: string
  /** Augustine's age or ages of the world, from 1 to 6. */
  ages: readonly number[]
  /** Carries the story between the windows. */
  text: string
  source: string
  quote?: string
}

export const CHAPTERS = {
  beginning: { title: 'In the beginning', ages: [1], text: 'God makes all things good, and makes man and woman in his own image. They turn from him, and sin and death come in. He does not abandon them. Before they leave the garden he promises that the serpent will be overcome.', source: 'Genesis 1:1–4:16', quote: 'In the beginning God created heaven, and earth.' },
  flood: { title: 'The flood and the nations', ages: [2], text: 'Wickedness covers the earth, and God saves one household through the water. Their children fill the world again. At Babel they build for their own name, and are scattered.', source: 'Genesis 6:5–11:9', quote: 'I will establish my covenant with thee' },
  fathers: { title: 'Abraham and his children', ages: [3], text: 'God calls one man out of his own country and promises him a land, a family, and a blessing for every family on earth. The promise passes to Isaac, to Jacob, and to Jacob’s twelve sons, and famine brings them down to Egypt.', source: 'Genesis 12–50', quote: 'IN THEE shall all the kindreds of the earth be blessed' },
  exodus: { title: 'Out of Egypt', ages: [3], text: 'Abraham’s children become slaves. God hears them, sends Moses, and leads them through the sea. He gives them his law and his covenant, and lives among them in a tent. For forty years he feeds them in the desert, and then Josue takes them over the Jordan into the promised land.', source: 'Exodus 1–40; Numbers 21–24; Josue 3:17', quote: 'I have seen the affliction of my people in Egypt, and I have heard their cry' },
  kings: { title: 'The kingdom', ages: [3, 4], text: 'In the land, judges rule Israel and then kings. God chooses David, a shepherd, and promises him a throne that will last for ever. Solomon builds the temple. After him the kingdom breaks in two and turns to idols, and God sends prophets to call his people home.', source: '1 Kings 16; 2 Kings 7:12–16; 3 Kings 6–19', quote: 'thy throne shall be firm for ever' },
  prophets: { title: 'Exile, return and hope', ages: [4, 5], text: 'Babylon burns the temple and carries the people away. After seventy years God brings them back, and they build it again, some weeping and some shouting for joy. No son of David takes the throne. Before, during and after the exile, the prophets say who is coming. Their windows are set in the order of what they foretold.', source: '4 Kings 25:8–11; Jeremias 29:10; 1 Esdras 3:12–13', quote: 'one could not distinguish the voice of the shout of joy, from the noise of the weeping of the people' },
  fulness: { title: 'The fulness of time', ages: [6], text: 'God sends his own Son. All that was promised is given in Jesus Christ, who was born of the Virgin Mary, was crucified, rose again, and sends his Holy Spirit on the Church. This last age is still open, and whoever stands here is living in it.', source: 'Galatians 4:4–5; Hebrews 1:1–2', quote: 'when the fulness of the time was come, God sent his Son, made of a woman, made under the law' },
} as const satisfies Record<string, Chapter>
export type ChapterId = keyof typeof CHAPTERS

/** Why the windows face each other, for a visitor who asks. */
export const WHY_PAIRS: readonly Omit<Scene, 'scene'>[] = [
  { title: 'Christ taught it', text: 'On the day he rose, Jesus walked to Emmaus with two disciples who did not know him, and showed them himself in Moses and all the prophets.', source: 'Luke 24:27', quote: 'he expounded to them in all the scriptures the things that were concerning him' },
  { title: 'What a type is', text: 'A type is a real person or event through which God prepared for something greater. Saint Paul says that what happened to Israel in the desert happened in figure, and was written for us.', source: '1 Corinthians 10:11', quote: 'all these things happened to them in figure' },
  { title: 'Shadow and body', text: 'Saint Paul calls the feasts and laws of the old covenant a shadow of what was coming.', source: 'Colossians 2:17', quote: 'the body is of Christ' },
  { title: 'Two Testaments, one book', text: 'Augustine tells a deacon who teaches beginners that each Testament is found in the other.', source: 'Augustine, On the Catechising of the Uninstructed 4.8', quote: 'in the Old Testament there is a veiling of the New, and in the New Testament there is a revealing of the Old' },
  { title: 'How to tell it', text: 'Augustine’s advice is to begin with God making all things very good, to go on to the present days of the Church, and to show that love is the reason for everything in between.', source: 'Augustine, On the Catechising of the Uninstructed 6.10', quote: 'start with the fact that God made all things very good' },
  { title: 'The root that bears us', text: 'Fulfilled does not mean thrown away. Saint Paul tells Christians from the nations that they are branches grafted into Israel’s tree, and warns them not to boast. God’s love for Israel stands.', source: 'Romans 11:17–18, 28–29', quote: 'the gifts and the calling of God are without repentance' },
]

export const STORY: readonly StoryPair[] = [
  // In the beginning
  {
    id: 'light', chapter: 'beginning', rank: 1,
    type: { scene: 'creation-light', title: 'Let there be light', text: 'Before sun or star, God speaks, and there is light. Everything that exists begins with his word, and he sees that it is good. The glass gives the Creator the face of Christ, because all things were made by him.', source: 'Genesis 1:3–4; John 1:3', quote: 'Be light made. And light was made.' },
    fulfilment: { scene: 'transfiguration', title: 'The Transfiguration', text: 'On the mountain the light comes from Jesus himself. Moses and Elias, the law and the prophets, stand beside him and speak of his death in Jerusalem.', source: 'Matthew 17:2; Luke 9:30–31', quote: 'his face did shine as the sun' },
    parallel: { by: 'Scripture', who: 'Saint Paul', text: 'Saint Paul says that the God who called light out of darkness now shines in our hearts, in the face of Christ. The Transfiguration is chosen here to show it.', source: '2 Corinthians 4:6', quote: 'the light of the knowledge of the glory of God, in the face of Christ Jesus' },
    scholar: { who: 'Scott Hahn', text: 'Hahn reads the seven days of creation as the building of a temple. Genesis tells it in words that return when Moses builds the tabernacle, so the world itself is made as a place to meet God.', source: 'Scott Hahn, “Canon, Cult and Covenant”, in Canon and Biblical Interpretation (2006)', link: 'https://www.scotthahn.com/s/canon_and_biblical_interpretation.pdf' },
  },
  {
    id: 'breath', chapter: 'beginning', rank: 2,
    type: { scene: 'adam', title: 'The making of Adam', text: 'God forms the first man from the earth, and gives him life with his own breath.', source: 'Genesis 2:7', quote: 'breathed into his face the breath of life' },
    fulfilment: { scene: 'breath', title: 'Christ breathes on the Apostles', text: 'On the evening of the day he rose, Jesus breathes on his Apostles, gives them the Holy Ghost, and gives them power to forgive sins.', source: 'John 20:22–23', quote: 'Receive ye the Holy Ghost' },
    parallel: { by: 'Father', who: 'Saint Cyril of Jerusalem', text: 'Cyril says that sin had stifled the first breath, and that this is the second. Saint Paul calls Christ the last Adam, who gives life.', source: 'Cyril of Jerusalem, Catechetical Lecture XVII.12; 1 Corinthians 15:45', quote: 'This was the second time He breathed on man' },
  },
  {
    id: 'bride', chapter: 'beginning', rank: 2,
    type: { scene: 'eve-side', title: 'Eve from Adam’s side', text: 'While Adam sleeps, God takes a rib from his side and makes the woman. Adam wakes and knows her as his own flesh.', source: 'Genesis 2:21–24', quote: 'This now is bone of my bones, and flesh of my flesh' },
    fulfilment: { scene: 'pierced-side', title: 'The opened side of Christ', text: 'Jesus has died. A soldier opens his side with a spear, and blood and water flow out.', source: 'John 19:34', quote: 'immediately there came out blood and water' },
    parallel: { by: 'Father', who: 'Saint Augustine', text: 'Augustine sees the sacraments in the water and the blood, and in them the Church, the bride of Christ, made from his side as he sleeps in death. Saint Paul had already read the marriage of Adam and Eve of Christ and the Church.', source: 'Augustine, Tractates on John CXX.2; Ephesians 5:31–32', quote: 'This second Adam bowed His head and fell asleep on the cross, that a spouse might be formed for Him' },
    scholar: { who: 'Scott Hahn', text: 'Hahn says that blood and water would have made a Jew of that time think of the temple. At Passover the blood of the lambs ran from the altar down to the brook Kidron, and Ezechiel had seen a river flow from a new temple.', source: 'Scott Hahn, “Temple, Sign, and Sacrament”, Letter & Spirit 4 (2008)', link: 'https://www.scotthahn.com/s/LS4-Temple-Sign-and-Sacrament.pdf' },
  },
  {
    id: 'eve', chapter: 'beginning', rank: 1,
    type: { scene: 'fall', title: 'The fall', text: 'The serpent lies, and Eve believes him. She and Adam eat from the one tree God had forbidden. Yet God promises that the woman and her child will be the serpent’s enemies, and that its head will be crushed.', source: 'Genesis 3:1–15', quote: 'I will put enmities between thee and the woman, and thy seed and her seed' },
    fulfilment: { scene: 'annunciation', title: 'The Annunciation', text: 'An angel comes to a virgin in Nazareth. Mary believes what God says and gives herself to it freely, and the Son of God becomes man in her womb.', source: 'Luke 1:26–38', quote: 'Behold the handmaid of the Lord: be it done to me according to thy word' },
    parallel: { by: 'Father', who: 'Saint Irenaeus', text: 'Irenaeus wrote this about the year 180. What Eve’s unbelief had tied, Mary’s faith set free. Saint Paul makes the same contrast between Adam’s disobedience and the obedience of Christ.', source: 'Irenaeus, Against Heresies III.22.4; Romans 5:19', quote: 'the knot of Eve’s disobedience was loosed by the obedience of Mary' },
    scholar: { who: 'Brant Pitre', text: 'Pitre points out that Eve is called “woman” before she is given her name, and that Jesus calls his mother “woman” at Cana and from the Cross, where she becomes a mother to his disciple.', source: 'Brant Pitre, Jesus and the Jewish Roots of Mary, course outline', link: 'https://www.brantpitre.com/excerpts' },
  },
  {
    id: 'paradise', chapter: 'beginning', rank: 3,
    type: { scene: 'expulsion', title: 'Out of the garden', text: 'Adam and Eve are sent out of paradise. Cherubim and a turning sword of flame guard the way to the tree of life.', source: 'Genesis 3:23–24', quote: 'to keep the way of the tree of life' },
    fulfilment: { scene: 'good-thief', title: 'The good thief', text: 'One of the men crucified with Jesus asks only to be remembered. Jesus opens paradise to him that same day.', source: 'Luke 23:42–43', quote: 'This day thou shalt be with me in paradise' },
    parallel: { by: 'Father', who: 'Saint Cyril of Jerusalem', text: 'Cyril speaks to the thief, and sets the tree of the Cross against the tree in the garden.', source: 'Cyril of Jerusalem, Catechetical Lecture XIII.31', quote: 'Adam by the Tree fell away; thou by the Tree art brought into Paradise' },
    scholar: { who: 'Scott Hahn', text: 'Hahn sees the garden as the first sanctuary and Adam as its priest. He is told to till and keep it, and Scripture uses those two verbs together again for the work of the Levites. So he loses a holy place as well as a home.', source: 'Scott Hahn, “Canon, Cult and Covenant”, in Canon and Biblical Interpretation (2006)', link: 'https://www.scotthahn.com/s/canon_and_biblical_interpretation.pdf' },
  },
  {
    id: 'abel', chapter: 'beginning', rank: 3,
    type: { scene: 'abel', title: 'The blood of Abel', text: 'Abel, a shepherd, offers the first of his flock, and God accepts it. His brother Cain kills him out of envy, and Abel’s blood cries from the ground.', source: 'Genesis 4:2–10', quote: 'the voice of thy brother’s blood crieth to me from the earth' },
    fulfilment: { scene: 'chalice', title: 'The blood of Christ', text: 'Jesus gives his disciples the chalice of his blood, which is shed to forgive.', source: 'Matthew 26:27–28', quote: 'shed for many unto remission of sins' },
    parallel: { by: 'Scripture', who: 'The Letter to the Hebrews', text: 'Abel’s blood called for justice. The blood of Jesus says something better.', source: 'Hebrews 12:24', quote: 'the sprinkling of blood which speaketh better than that of Abel' },
  },

  // The flood and the nations
  {
    id: 'ark', chapter: 'flood', rank: 1,
    type: { scene: 'noe-ark', title: 'Noe’s ark', text: 'The flood washes a violent world away, and eight people are carried through it in a ship of wood. A dove brings back an olive branch, and they know there is peace.', source: 'Genesis 7:23, 8:11', quote: 'carrying a bough of an olive tree, with green leaves, in her mouth' },
    fulfilment: { scene: 'baptism-christ', title: 'The Baptism of the Lord', text: 'Jesus goes down into the Jordan. The heavens open, the Spirit comes down like a dove, and the Father names his beloved Son.', source: 'Matthew 3:16–17', quote: 'he saw the Spirit of God descending as a dove' },
    parallel: { by: 'Scripture', who: 'Saint Peter', text: 'Saint Peter says that the water of the flood was like the water of baptism. Ambrose adds the rest: the wood is the wood of the Cross, and the dove is the Holy Spirit.', source: '1 Peter 3:20–21; Ambrose, On the Mysteries 3.10–11', quote: 'baptism, being of the like form, now saveth you also' },
    scholar: { who: 'John Bergsma', text: 'Bergsma calls the flood a new creation. Water covers the earth as at the beginning, the dry land appears again, and Noe is a new Adam. The ark has three levels, as Solomon’s temple would.', source: 'John Bergsma, “The New Creation”, The Sacred Page (2021)', link: 'https://thesacredpage.com/2021/02/16/the-new-creation-1st-sunday-of-lent/' },
  },
  {
    id: 'babel', chapter: 'flood', rank: 2,
    type: { scene: 'babel', title: 'The tower of Babel', text: 'People build a tower toward heaven to make themselves famous. God confuses their speech. They can no longer understand each other, and they scatter.', source: 'Genesis 11:4–9', quote: 'there the language of the whole earth was confounded' },
    fulfilment: { scene: 'pentecost', title: 'Pentecost', text: 'Fifty days after Easter the Holy Ghost fills the Apostles, and people from every nation hear them in their own languages.', source: 'Acts 2:1–6', quote: 'every man heard them speak in his own tongue' },
    parallel: { by: 'Father', who: 'Saint Cyril of Jerusalem', text: 'At Babel many languages divided minds that were set against God. Here, Cyril says, they bring minds together. Augustine adds another likeness: the law was given on Sinai fifty days after the first Passover.', source: 'Cyril of Jerusalem, Catechetical Lecture XVII.17; Augustine, Letter 55.16.29', quote: 'The means of falling were the means of recovery' },
    scholar: { who: 'Scott Hahn', text: 'Hahn sees two scatterings undone at Pentecost, that of all peoples at Babel and that of Israel in the exile. The breath of God that made Adam makes one people again.', source: 'Scott Hahn, “Christ, Kingdom, and Creation”, Letter & Spirit 3', link: 'https://www.scotthahn.com/s/07ls3hahn_christ_kingdom_and_creation.pdf' },
  },

  // Abraham and his children
  {
    id: 'melchisedech', chapter: 'fathers', rank: 1,
    type: { scene: 'melchisedech', title: 'Melchisedech’s offering', text: 'A priest who is also king of Salem comes out to meet Abraham. He brings bread and wine, and blesses him.', source: 'Genesis 14:18–19', quote: 'Melchisedech, the king of Salem, bringing forth bread and wine' },
    fulfilment: { scene: 'mass', title: 'The Mass', text: 'At the altar the priest does what Christ did at the Last Supper, as Christ told his Apostles to do. Under the forms of bread and wine, Jesus gives himself.', source: 'Luke 22:19–20', quote: 'This is my body, which is given for you. Do this for a commemoration of me.' },
    parallel: { by: 'Scripture', who: 'The Letter to the Hebrews', text: 'A Psalm promises a priest for ever in the line of Melchisedech, and Hebrews says that this priest is Christ. Hebrews itself does not mention the bread and wine.', source: 'Hebrews 7:1–3; Psalm 109:4', quote: 'likened unto the Son of God, continueth a priest for ever' },
    scholar: { who: 'John Bergsma', text: 'Bergsma argues that the bread and wine were an offering and not only a meal for tired men, because Genesis ties them to Melchisedech’s priesthood and his blessing. King David held the same throne in Jerusalem, and Jesus is his son.', source: 'John Bergsma, “Corpus Christi”, The Sacred Page (2022)', link: 'https://thesacredpage.com/2022/06/18/corpus-christi-2/' },
  },
  {
    id: 'promise', chapter: 'fathers', rank: 2,
    type: { scene: 'abraham-stars', title: 'Abraham counts the stars', text: 'Abraham is old and has no child. God takes him out under the night sky and promises him a family beyond counting. Abraham believes him.', source: 'Genesis 15:5–6', quote: 'Look up to heaven and number the stars if thou canst' },
    fulfilment: { scene: 'visitation', title: 'The Visitation', text: 'Mary, carrying Jesus, hurries to her cousin Elizabeth, who is old and is also with child. Mary sings that God has remembered his promise.', source: 'Luke 1:39–55', quote: 'Blessed art thou among women and blessed is the fruit of thy womb' },
    parallel: { by: 'Scripture', who: 'Our Lady, and Saint Paul', text: 'Mary’s song names Abraham. Saint Paul says that the child who was promised to him is Christ.', source: 'Luke 1:54–55; Galatians 3:16', quote: 'to Abraham and to his seed for ever' },
    scholar: { who: 'Scott Hahn', text: 'Hahn argues that when Saint Paul speaks of this promise he has in mind the oath God swore after Isaac was offered, that all nations would be blessed in Abraham’s seed. The Cross lets that blessing out to the world.', source: 'Scott Hahn, “Covenant Oath and the Aqedah”, Catholic Biblical Quarterly 67 (2005)', link: 'https://www.scotthahn.com/s/CovenantOathAqedah.pdf' },
  },
  {
    id: 'isaac', chapter: 'fathers', rank: 1,
    type: { scene: 'isaac-wood', title: 'Isaac carries the wood', text: 'Abraham is asked for the son he loves. Isaac climbs the mountain with the wood on his back and asks where the victim is. God stops Abraham’s hand and gives a ram, caught in the briers, in place of the boy.', source: 'Genesis 22:1–13', quote: 'God will provide himself a victim for an holocaust, my son' },
    fulfilment: { scene: 'way-of-cross', title: 'The way of the Cross', text: 'Jesus carries his Cross up to Calvary. This time the Father does not hold back his Son.', source: 'John 19:17; Romans 8:32', quote: 'bearing his own cross, he went forth to the place which is called Calvary' },
    parallel: { by: 'Father', who: 'Saint Augustine', text: 'Augustine sees the Cross in the wood, and Christ crowned with thorns in the ram among the briers. Hebrews says that Abraham received Isaac back as a parable, since he believed that God could raise the dead.', source: 'Augustine, City of God XVI.32; Hebrews 11:17–19', quote: 'just as the Lord Himself carried His own cross' },
    scholar: { who: 'John Bergsma', text: 'Bergsma notes that Isaac carried the heavy load, so he was strong enough to resist his aged father, and must have agreed. The temple was later built on Mount Moriah, a short walk from Calvary.', source: 'John Bergsma, “Premonition of Calvary”, The Sacred Page (2021)', link: 'https://thesacredpage.com/2021/02/26/premonition-of-calvary-2nd-sunday-of-lent/' },
  },
  {
    id: 'ladder', chapter: 'fathers', rank: 2,
    type: { scene: 'jacob-ladder', title: 'Jacob’s ladder', text: 'Jacob is running from his brother and sleeps with a stone for a pillow. He dreams of a ladder between earth and heaven, with angels going up and down.', source: 'Genesis 28:10–12', quote: 'a ladder standing upon the earth, and the top thereof touching heaven' },
    fulfilment: { scene: 'nathanael', title: 'Nathanael under the fig tree', text: 'Jesus tells Nathanael that he saw him under the fig tree. Nathanael calls him the Son of God, and Jesus promises that he will see far more.', source: 'John 1:47–50', quote: 'Thou art the Son of God. Thou art the King of Israel.' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'Jesus puts himself where the ladder stood. He is the way between heaven and earth.', source: 'John 1:51', quote: 'the angels of God ascending and descending upon the Son of man' },
    scholar: { who: 'Scott Hahn', text: 'Jacob named the place Bethel, the house of God. Hahn counts it, with the tabernacle, among the forerunners of the temple that Saint John sees fulfilled in Jesus himself.', source: 'Scott Hahn, “Temple, Sign, and Sacrament”, Letter & Spirit 4 (2008)', link: 'https://www.scotthahn.com/s/LS4-Temple-Sign-and-Sacrament.pdf' },
  },
  {
    id: 'joseph', chapter: 'fathers', rank: 2,
    type: { scene: 'joseph-sold', title: 'Joseph sold by his brothers', text: 'Joseph’s brothers envy him and sell him for twenty pieces of silver. In Egypt he rises to rule, and when famine comes he forgives them and saves their lives.', source: 'Genesis 37:28, 50:20', quote: 'You thought evil against me: but God turned it into good' },
    fulfilment: { scene: 'thirty-pieces', title: 'Thirty pieces of silver', text: 'Judas, one of the Twelve, sells Jesus to the chief priests.', source: 'Matthew 26:14–16', quote: 'they appointed him thirty pieces of silver' },
    parallel: { by: 'Writer', who: 'Tertullian', text: 'Tertullian, an early writer who broke with the Church in his later years, calls Joseph a type of Christ. He notes that both suffered from their brothers, but he rests the type on Jacob’s blessing of Joseph. The silver is a likeness we have set side by side, not one he draws.', source: 'Tertullian, Against Marcion III.18', quote: 'Joseph likewise was a type of Christ' },
  },

  // Out of Egypt
  {
    id: 'bush', chapter: 'exodus', rank: 3,
    type: { scene: 'burning-bush', title: 'The burning bush', text: 'Moses sees a bush on fire that does not burn up. God speaks from it, calls him by name, and sends him to free his people.', source: 'Exodus 3:2–10', quote: 'I am the God of thy father, the God of Abraham, the God of Isaac, and the God of Jacob' },
    fulfilment: { scene: 'lazarus', title: 'The raising of Lazarus', text: 'Lazarus has been dead four days. Jesus weeps at his tomb, calls him by name, and he comes out.', source: 'John 11:25–44', quote: 'I am the resurrection and the life' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'Jesus proves the resurrection from the burning bush. God calls himself the God of Abraham, Isaac and Jacob, so they are alive to him. Lazarus is chosen here to show it.', source: 'Mark 12:26–27', quote: 'He is not the God of the dead, but of the living' },
  },
  {
    id: 'passover', chapter: 'exodus', rank: 1,
    type: { scene: 'passover', title: 'The Passover', text: 'On the last night in Egypt each family kills a lamb without blemish, marks its door with the blood, and eats. Death passes over their houses. Not one bone of the lamb may be broken.', source: 'Exodus 12:5–13, 46', quote: 'I shall see the blood, and shall pass over you' },
    fulfilment: { scene: 'lamb', title: 'The Lamb of God', text: 'John the Baptist sees Jesus coming and tells everyone who he is.', source: 'John 1:29', quote: 'Behold the Lamb of God. Behold him who taketh away the sin of the world.' },
    parallel: { by: 'Scripture', who: 'Saint Paul, and Saint John', text: 'Saint Paul calls Christ our Passover. Saint John saw that the soldiers did not break his legs, and remembered the rule about the lamb.', source: '1 Corinthians 5:7; John 19:33–36', quote: 'Christ our pasch is sacrificed' },
    scholar: { who: 'John Bergsma', text: 'Israel put the lamb’s blood on the doorposts with a bunch of hyssop. Bergsma sees that night again when the soldiers lift wine to Jesus on hyssop.', source: 'John Bergsma, “Holy Thursday”, The Sacred Page (2021)', link: 'https://thesacredpage.com/2021/04/01/holy-thursday/' },
  },
  {
    id: 'sea', chapter: 'exodus', rank: 1,
    type: { scene: 'red-sea', title: 'Through the Red Sea', text: 'With Pharao’s army behind them, the people walk through the sea on dry ground. They go in as slaves and come out free.', source: 'Exodus 14:21–31', quote: 'the water was as a wall on their right hand and on their left' },
    fulfilment: { scene: 'font', title: 'Baptism', text: 'At the font a person is born again. Sin is drowned, and a child of God comes up out of the water.', source: 'John 3:5', quote: 'unless a man be born again of water and the Holy Ghost, he cannot enter into the kingdom of God' },
    parallel: { by: 'Scripture', who: 'Saint Paul', text: 'Saint Paul says that Israel was baptised in the cloud and in the sea. Augustine tells beginners that sins are left behind in baptism as the Egyptians were left in the water.', source: '1 Corinthians 10:1–2; Augustine, On the Catechising of the Uninstructed 20.34', quote: 'all in Moses were baptized, in the cloud and in the sea' },
    scholar: { who: 'John Bergsma', text: 'Bergsma says that baptism takes us into the story itself. Those who are baptised can say that they too came through the flood, crossed the Red Sea with Moses, and entered the promised land.', source: 'John Bergsma, “The New Creation”, The Sacred Page (2021)', link: 'https://thesacredpage.com/2021/02/16/the-new-creation-1st-sunday-of-lent/' },
  },
  {
    id: 'manna', chapter: 'exodus', rank: 1,
    type: { scene: 'manna', title: 'Manna in the desert', text: 'The people are hungry, and every morning God gives them bread from heaven. There is enough for the day.', source: 'Exodus 16:4, 15', quote: 'I will rain bread from heaven for you' },
    fulfilment: { scene: 'loaves', title: 'The loaves and fishes', text: 'Jesus takes five barley loaves and two fishes, gives thanks, and feeds five thousand. The next day he tells them about a better bread, which is his flesh.', source: 'John 6:9–13, 52', quote: 'the bread that I will give is my flesh, for the life of the world' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'Those who ate the manna died. Whoever eats this bread will live for ever.', source: 'John 6:49–52', quote: 'I am the living bread which came down from heaven' },
    scholar: { who: 'Brant Pitre', text: 'Pitre shows that some Jews expected the manna to come down again in the days of the Messiah. He hears that hope in the daily bread of the Our Father, and in what Jesus says of the Eucharist.', source: 'Brant Pitre, Jesus and the Jewish Roots of the Eucharist, chapter 4', link: 'https://irp.cdn-website.com/67f090be/files/uploaded/JJRE_Study_Guide.pdf' },
  },
  {
    id: 'rock', chapter: 'exodus', rank: 2,
    type: { scene: 'rock', title: 'Water from the rock', text: 'There is no water, and the people are ready to stone Moses. At God’s word he strikes the rock, and they drink.', source: 'Exodus 17:4–6', quote: 'thou shalt strike the rock, and water shall come out of it' },
    fulfilment: { scene: 'samaritan-woman', title: 'The woman at the well', text: 'Tired and thirsty, Jesus asks a Samaritan woman for a drink, and offers her living water.', source: 'John 4:6–14', quote: 'he that shall drink of the water that I will give him shall not thirst for ever' },
    parallel: { by: 'Scripture', who: 'Saint Paul', text: 'Saint Paul names the rock outright. The woman at the well is chosen here to show the water that Christ gives.', source: '1 Corinthians 10:4', quote: 'the rock was Christ' },
  },
  {
    id: 'law', chapter: 'exodus', rank: 2,
    type: { scene: 'sinai', title: 'The law on Sinai', text: 'The mountain smokes and trembles, and God gives Moses the Ten Commandments. He first reminds the people that he has set them free.', source: 'Exodus 19:18, 20:1–17', quote: 'I am the Lord thy God, who brought thee out of the land of Egypt, out of the house of bondage' },
    fulfilment: { scene: 'sermon-mount', title: 'The Sermon on the Mount', text: 'Jesus goes up a mountain, sits down, and teaches in his own name. He begins with who is blessed.', source: 'Matthew 5:1–12', quote: 'Blessed are the poor in spirit: for theirs is the kingdom of heaven' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'In that sermon Jesus takes up the commandments one by one and carries them into the heart.', source: 'Matthew 5:17–28', quote: 'I am not come to destroy, but to fulfil' },
    scholar: { who: 'Brant Pitre', text: 'Pitre shows that many Jews were waiting for a new exodus, with a new Moses, a new covenant, a new temple, and a new promised land.', source: 'Brant Pitre, Jesus and the Jewish Roots of the Eucharist, chapter 2', link: 'https://irp.cdn-website.com/67f090be/files/uploaded/JJRE_Study_Guide.pdf' },
  },
  {
    id: 'covenant', chapter: 'exodus', rank: 2,
    type: { scene: 'covenant-blood', title: 'The blood of the covenant', text: 'The people promise to do all that God has said. Moses sprinkles them with the blood of the sacrifice, and they belong to God.', source: 'Exodus 24:7–8', quote: 'This is the blood of the covenant' },
    fulfilment: { scene: 'last-supper', title: 'The Last Supper', text: 'On the night before he dies, Jesus eats the Passover with the Twelve and gives them his Body and Blood.', source: 'Luke 22:14–20', quote: 'This is the chalice, the new testament in my blood, which shall be shed for you' },
    parallel: { by: 'Scripture', who: 'Christ himself, and the Letter to the Hebrews', text: 'Jesus uses the words of Moses, and makes them his own. Hebrews sets the two side by side. Jeremias had promised this new covenant.', source: 'Matthew 26:28; Hebrews 9:19–24; Jeremias 31:31–33', quote: 'this is my blood of the new testament' },
    scholar: { who: 'Brant Pitre', text: 'The Passover meal had four cups of wine. Pitre thinks that Jesus left the last one undrunk at the Supper and took it on the Cross, so that the Supper and his death are one sacrifice.', source: 'Brant Pitre, Jesus and the Jewish Roots of the Eucharist, chapter 6', link: 'https://irp.cdn-website.com/67f090be/files/uploaded/JJRE_Study_Guide.pdf' },
  },
  {
    id: 'tabernacle', chapter: 'exodus', rank: 3,
    type: { scene: 'tabernacle', title: 'God’s tent', text: 'God asks for a tent, so that he can live among his people as they travel. When it is finished his glory fills it, and even Moses cannot go in.', source: 'Exodus 25:8, 40:32–33', quote: 'they shall make me a sanctuary, and I will dwell in the midst of them' },
    fulfilment: { scene: 'nativity', title: 'The Nativity', text: 'In Bethlehem there is no room at the inn. Mary lays her newborn son in a manger, and in him God lives among us.', source: 'Luke 2:7', quote: 'wrapped him up in swaddling clothes and laid him in a manger' },
    parallel: { by: 'Scripture', who: 'Saint John', text: 'Where our Bible says “dwelt”, Saint John’s Greek word means to pitch a tent. As at the tabernacle, he speaks at once of seeing the glory.', source: 'John 1:14', quote: 'the Word was made flesh and dwelt among us' },
    scholar: { who: 'Brant Pitre', text: 'Pitre sets the cloud that overshadowed the tabernacle beside the angel’s promise that the power of God would overshadow Mary. The Greek uses the same word. She is the new ark of the covenant.', source: 'Brant Pitre, Jesus and the Jewish Roots of Mary, course outline', link: 'https://www.brantpitre.com/excerpts' },
  },
  {
    id: 'veil', chapter: 'exodus', rank: 3,
    type: { scene: 'high-priest', title: 'Behind the veil', text: 'On one day each year the high priest goes alone behind the veil, into the holiest place, with blood for the sins of the people.', source: 'Leviticus 16:15–17, 34', quote: 'Let no man be in the tabernacle when the high priest goeth into the sanctuary' },
    fulfilment: { scene: 'veil-rent', title: 'The veil is torn', text: 'At the moment Jesus dies, the curtain in the temple tears from top to bottom.', source: 'Matthew 27:50–51', quote: 'the veil of the temple was rent in two from the top even to the bottom' },
    parallel: { by: 'Scripture', who: 'The Letter to the Hebrews', text: 'Christ is the true high priest. He goes into heaven itself with his own blood, once for all, and the way stays open for us.', source: 'Hebrews 9:11–12, 24, 10:19–20', quote: 'by his own blood, entered once into the Holies' },
  },
  {
    id: 'serpent', chapter: 'exodus', rank: 1,
    type: { scene: 'brazen-serpent', title: 'The bronze serpent', text: 'Snakes bite the people in the desert. God tells Moses to raise a serpent of bronze, and those who look at it live.', source: 'Numbers 21:6–9', quote: 'whosoever being struck shall look on it, shall live' },
    fulfilment: { scene: 'crucifixion', title: 'The Crucifixion', text: 'Jesus is raised on the Cross between two thieves, with his Mother and the beloved disciple beneath him. He gives his life for the whole world.', source: 'John 19:18–30', quote: 'It is consummated' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'Jesus told Nicodemus, long before, how he would die and why.', source: 'John 3:14–15', quote: 'as Moses lifted up the serpent in the desert, so must the Son of man be lifted up' },
  },
  {
    id: 'star', chapter: 'exodus', rank: 3,
    type: { scene: 'balaam-star', title: 'Balaam sees a star', text: 'A foreign prophet is hired to curse Israel, and can only bless. He sees someone far off, a star and a sceptre.', source: 'Numbers 24:10–17', quote: 'A STAR SHALL RISE out of Jacob' },
    fulfilment: { scene: 'magi', title: 'The wise men', text: 'Wise men come from the East to find a newborn king. They kneel to the child and give him gold, frankincense and myrrh.', source: 'Matthew 2:1–11', quote: 'we have seen his star in the East, and are come to adore him' },
    parallel: { by: 'Father', who: 'Saint Irenaeus', text: 'Irenaeus says that Balaam foretold the star the wise men followed. He reads their gifts too: gold for a king, frankincense for God, and myrrh for one who would die.', source: 'Irenaeus, Against Heresies III.9.2', quote: 'whose star also Balaam thus prophesied' },
  },

  // The kingdom
  {
    id: 'shepherd', chapter: 'kings', rank: 2,
    type: { scene: 'david-shepherd', title: 'David the shepherd', text: 'Samuel looks for a king among Jesse’s sons. God passes over the seven eldest and chooses the youngest, who is out with the sheep.', source: '1 Kings 16:10–13', quote: 'There remaineth yet a young one, who keepeth the sheep' },
    fulfilment: { scene: 'good-shepherd', title: 'The Good Shepherd', text: 'Jesus knows his sheep by name, goes after the lost one, and dies for them all.', source: 'John 10:3, 11–16; Luke 15:4–6', quote: 'The good shepherd giveth his life for his sheep' },
    parallel: { by: 'Scripture', who: 'Ezechiel, and Christ himself', text: 'Long after David died, God promised through Ezechiel to give his people one shepherd, his servant David. Jesus says that he is the shepherd, and that there will be one fold.', source: 'Ezechiel 34:23; John 10:11, 16', quote: 'I WILL SET UP ONE SHEPHERD OVER THEM' },
  },
  {
    id: 'goliath', chapter: 'kings', rank: 3,
    type: { scene: 'david-goliath', title: 'David and Goliath', text: 'A boy with a sling goes out against a giant in armour, trusting in God’s name. He fells him with one stone, and finishes the fight with the giant’s own sword.', source: '1 Kings 17:45–51', quote: 'I come to thee in the name of the Lord of hosts' },
    fulfilment: { scene: 'temptation', title: 'The temptation in the desert', text: 'After forty days without food, Jesus is tempted three times. Each time he answers from Scripture, and the devil leaves him.', source: 'Matthew 4:1–11', quote: 'The Lord thy God shalt thou adore, and him only shalt thou serve' },
    parallel: { by: 'Father', who: 'Saint Augustine', text: 'Augustine calls Christ our David, who beat the devil as David beat Goliath. He speaks of the whole victory of Christ. The desert is chosen here to show it.', source: 'Augustine, Exposition of Psalm 143.1', quote: 'He overthrew the devil with his own weapons' },
    scholar: { who: 'John Bergsma', text: 'Bergsma sets the desert beside Eden. Adam was tempted among the beasts in a garden, and fell. Jesus was tempted among the beasts in a wilderness, and stood firm.', source: 'John Bergsma, “The New Creation”, The Sacred Page (2021)', link: 'https://thesacredpage.com/2021/02/16/the-new-creation-1st-sunday-of-lent/' },
  },
  {
    id: 'temple', chapter: 'kings', rank: 1,
    type: { scene: 'solomon-temple', title: 'Solomon’s temple', text: 'Solomon builds God a house of stone, cedar and gold. Glory fills it like a cloud. Yet Solomon knows that even the heavens cannot hold God.', source: '3 Kings 8:10–13, 27', quote: 'the glory of the Lord had filled the house of the Lord' },
    fulfilment: { scene: 'temple-cleansed', title: 'Jesus clears the temple', text: 'Jesus drives the traders out of his Father’s house. Asked for a sign, he gives one nobody understands until he rises.', source: 'John 2:15–22', quote: 'Destroy this temple; and in three days I will raise it up' },
    parallel: { by: 'Scripture', who: 'Saint John', text: 'The true house of God is Christ’s own body. Those who belong to him are God’s temple too, and that is what a church of stone is built to show.', source: 'John 2:21; 1 Corinthians 3:16', quote: 'he spoke of the temple of his body' },
    scholar: { who: 'Scott Hahn', text: 'Hahn notes that Solomon was the Lord’s anointed, was called God’s son, and built the temple. Saint John shows Jesus as all three, and more.', source: 'Scott Hahn, “Temple, Sign, and Sacrament”, Letter & Spirit 4 (2008)', link: 'https://www.scotthahn.com/s/LS4-Temple-Sign-and-Sacrament.pdf' },
  },
  {
    id: 'wisdom', chapter: 'kings', rank: 3,
    type: { scene: 'saba', title: 'The Queen of Saba', text: 'A queen comes from far away with camels, gold and hard questions. Solomon answers them all, and she says that she had not been told the half of it.', source: '3 Kings 10:1–7', quote: 'the half hath not been told me' },
    fulfilment: { scene: 'among-doctors', title: 'The child among the teachers', text: 'Mary and Joseph look for Jesus for three days. They find him at twelve years old in the temple, listening to the teachers and asking them questions.', source: 'Luke 2:42–47', quote: 'all that heard him were astonished at his wisdom and his answers' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'Jesus praises the queen, who travelled so far to hear a wise man, and says that someone greater is here. The child in the temple is chosen here to show his wisdom.', source: 'Matthew 12:42', quote: 'behold a greater than Solomon here' },
  },
  {
    id: 'elias', chapter: 'kings', rank: 3,
    type: { scene: 'elias', title: 'Elias the prophet', text: 'Elias, in his leather belt, stands almost alone and calls Israel back to the living God. Malachias says that he will be sent again before the day of the Lord.', source: '4 Kings 1:8; 3 Kings 18:21–39; Malachias 4:5–6', quote: 'I will send you Elias the prophet' },
    fulfilment: { scene: 'john-baptist', title: 'John the Baptist', text: 'John, in camel’s hair and a leather belt, calls Israel to repent at the Jordan and makes the way ready for Jesus.', source: 'Matthew 3:1–6', quote: 'a leathern girdle about his loins' },
    parallel: { by: 'Scripture', who: 'Christ himself, and the angel Gabriel', text: 'Gabriel says that John will come in the spirit and power of Elias. Jesus says that Elias has already come, and the disciples understand that he means John.', source: 'Luke 1:17; Matthew 17:12–13', quote: 'he shall go before him in the spirit and power of Elias' },
  },
  {
    id: 'chariot', chapter: 'kings', rank: 2,
    type: { scene: 'elias-chariot', title: 'The chariot of fire', text: 'As Elias walks and talks with Eliseus, a chariot and horses of fire come between them, and Elias goes up in a whirlwind.', source: '4 Kings 2:11', quote: 'Elias went up by a whirlwind into heaven' },
    fulfilment: { scene: 'ascension', title: 'The Ascension', text: 'Forty days after Easter, Jesus is lifted up while his disciples watch. Two men in white say that he will come back the same way.', source: 'Acts 1:3, 9–11', quote: 'he was raised up: and a cloud received him out of their sight' },
    parallel: { by: 'Father', who: 'Saint Cyril of Jerusalem', text: 'Cyril compares the two so that no one will think them equal. Elias was carried. Christ rose by his own power.', source: 'Cyril of Jerusalem, Catechetical Lecture XIV.25', quote: 'the others were borne up, but He bears up all things' },
  },

  // Exile, return and hope, in the order of what the prophets foretold
  {
    id: 'emmanuel', chapter: 'prophets', rank: 1,
    type: { scene: 'isaias-virgin', title: 'Isaias foretells the Virgin', text: 'Jerusalem is in danger and its king is afraid. God gives him a sign through Isaias, a virgin with a son whose name means God with us.', source: 'Isaias 7:1–14', quote: 'Behold a virgin shall conceive, and bear a son' },
    fulfilment: { scene: 'virgin-child', title: 'The Virgin and Child', text: 'Mary holds her son. He is God with us, and she is the Mother of God.', source: 'Matthew 1:20–25', quote: 'Emmanuel, which being interpreted is, God with us' },
    parallel: { by: 'Scripture', who: 'Saint Matthew', text: 'Saint Matthew quotes Isaias as he tells of the birth of Jesus.', source: 'Matthew 1:22–23', quote: 'that it might be fulfilled which the Lord spoke by the prophet' },
    scholar: { who: 'Brant Pitre', text: 'In Israel the queen was the king’s mother, who sat at his right hand and spoke to him for others. Pitre sees Mary, the mother of Emmanuel, in that place.', source: 'Brant Pitre, Jesus and the Jewish Roots of Mary, course outline', link: 'https://www.brantpitre.com/excerpts' },
  },
  {
    id: 'second-temple', chapter: 'prophets', rank: 3,
    type: { scene: 'second-temple', title: 'The temple built again', text: 'Home from Babylon, the people rebuild. The old, who remember Solomon’s temple, weep to see this one. The prophet Malachias promises that the Lord himself will come to it.', source: '1 Esdras 3:10–13; Malachias 3:1', quote: 'presently the Lord, whom you seek, and the angel of the testament, whom you desire, shall come to his temple' },
    fulfilment: { scene: 'presentation', title: 'The Presentation', text: 'Mary and Joseph bring the child to the temple with the offering of the poor. Old Simeon has waited all his life for this, and takes him in his arms.', source: 'Luke 2:22–32', quote: 'my eyes have seen thy salvation' },
    parallel: { by: 'Father', who: 'Saint Augustine', text: 'Augustine says that Malachias foretold the first coming of Christ, and takes the temple to be his flesh. The Presentation is chosen here because on that day he was carried into the temple of stone as well.', source: 'Augustine, City of God XVIII.35', quote: 'He shall come suddenly into His temple; that is, into His flesh' },
  },
  {
    id: 'king', chapter: 'prophets', rank: 2,
    type: { scene: 'zacharias-king', title: 'Zacharias sees the king', text: 'Zacharias tells Jerusalem to shout for joy. Her king is coming, and he is poor and riding on an ass.', source: 'Zacharias 9:9', quote: 'BEHOLD THY KING will come to thee, the just and saviour' },
    fulfilment: { scene: 'palm-entry', title: 'Palm Sunday', text: 'Jesus rides into Jerusalem. The crowd spreads cloaks and branches on the road and sings to the son of David.', source: 'Matthew 21:6–9', quote: 'Blessed is he that cometh in the name of the Lord' },
    parallel: { by: 'Scripture', who: 'Saint Matthew', text: 'Saint Matthew tells us that this was what the prophet had said.', source: 'Matthew 21:4–5', quote: 'Behold thy king cometh to thee, meek' },
    scholar: { who: 'Scott Hahn', text: 'Hahn hears an older ride behind the prophecy. Solomon rode to his crowning on King David’s own mule.', source: 'Scott Hahn, “Christ, Kingdom, and Creation”, Letter & Spirit 3', link: 'https://www.scotthahn.com/s/07ls3hahn_christ_kingdom_and_creation.pdf' },
  },
  {
    id: 'servant', chapter: 'prophets', rank: 1,
    type: { scene: 'suffering-servant', title: 'The suffering servant', text: 'Isaias sees a man despised and struck, as silent as a lamb. The wounds are his, and the sins are ours.', source: 'Isaias 53:3–7', quote: 'he was wounded for our iniquities, he was bruised for our sins' },
    fulfilment: { scene: 'scourging', title: 'The scourging', text: 'Pilate finds no guilt in Jesus and has him whipped all the same.', source: 'John 18:38–19:1', quote: 'Pilate took Jesus and scourged him' },
    parallel: { by: 'Scripture', who: 'Saint Peter, and Philip', text: 'Saint Peter, who knew him, uses the words of Isaias about Jesus. When a traveller asked whom the prophet meant, Philip began from that page and told him about Jesus.', source: '1 Peter 2:24; Acts 8:32–35', quote: 'by whose stripes you were healed' },
  },
  {
    id: 'jonas', chapter: 'prophets', rank: 1,
    type: { scene: 'jonas', title: 'Jonas and the great fish', text: 'Jonas runs from God, is thrown into the sea, and is swallowed. On the third day the fish gives him back to the land, and he goes to preach to Ninive.', source: 'Jonas 2:1, 11, 3:1–3', quote: 'in the belly of a fish for three days and three nights' },
    fulfilment: { scene: 'resurrection', title: 'The Resurrection', text: 'On the third day the tomb is empty. Christ has risen, and death has lost.', source: 'Matthew 28:1–6', quote: 'He is not here. For he is risen, as he said.' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'Asked for a sign, Jesus gives only this one.', source: 'Matthew 12:39–40', quote: 'as Jonas was in the whale’s belly three days and three nights: so shall the Son of man be in the heart of the earth' },
  },
  {
    id: 'bones', chapter: 'prophets', rank: 3,
    type: { scene: 'dry-bones', title: 'The valley of dry bones', text: 'In exile the people say that their hope is lost. God shows Ezechiel a valley of dry bones that rise and live at his word. It is first a promise that Israel will go home.', source: 'Ezechiel 37:1–14', quote: 'they lived: and they stood up upon their feet, an exceeding great army' },
    fulfilment: { scene: 'dead-rise', title: 'The dead shall rise', text: 'On the last day all who are in their graves will hear the voice of the Son of God, and will rise to be judged by him.', source: 'John 5:25–29', quote: 'all that are in the graves shall hear the voice of the Son of God' },
    parallel: { by: 'Father', who: 'Saint Cyril of Jerusalem', text: 'Cyril teaches those about to be baptised that the prophet speaks plainly here of the resurrection of the body.', source: 'Cyril of Jerusalem, Catechetical Lecture XVIII.15', quote: 'the Prophet Ezekiel now before us, says most plainly, Behold I will open your graves' },
  },
  {
    id: 'son-of-man', chapter: 'prophets', rank: 2,
    type: { scene: 'daniel-son-of-man', title: 'Daniel sees the Son of man', text: 'In Babylon, Daniel dreams of kingdoms like beasts that rise and fall. Then one like a son of man comes on the clouds, and his kingdom has no end.', source: 'Daniel 7:3–14', quote: 'one like the Son of man came with the clouds of heaven' },
    fulfilment: { scene: 'majesty', title: 'Christ in glory', text: 'He will come again in glory to judge the living and the dead, and every eye will see him. God will wipe away every tear, and make all things new.', source: 'Apocalypse 1:7, 21:4–5', quote: 'Behold, he cometh with the clouds, and every eye shall see him' },
    parallel: { by: 'Scripture', who: 'Christ himself', text: 'On trial for his life, Jesus is asked if he is the Christ. He answers with Daniel’s words.', source: 'Matthew 26:63–64', quote: 'you shall see the Son of man sitting on the right hand of the power of God' },
  },
]

/** The fulfilments in the order of the life of Christ and his Church, for telling the Gospel on its own. */
export const LIFE_ORDER: readonly string[] = [
  'annunciation', 'visitation', 'nativity', 'virgin-child', 'presentation', 'magi', 'among-doctors',
  'john-baptist', 'baptism-christ', 'temptation', 'lamb', 'nathanael', 'temple-cleansed', 'samaritan-woman', 'sermon-mount', 'loaves', 'transfiguration', 'good-shepherd', 'lazarus',
  'palm-entry', 'thirty-pieces', 'last-supper', 'chalice', 'scourging', 'way-of-cross', 'crucifixion', 'good-thief', 'veil-rent', 'pierced-side',
  'resurrection', 'breath', 'ascension', 'pentecost', 'font', 'mass', 'dead-rise', 'majesty',
]

/** The pair a picture belongs to, whichever side it is on. */
export const pairOfScene = (scene: string) => STORY.find(p => p.type.scene === scene || p.fulfilment.scene === scene)

/** The `count` most important pairs, still in the order of the story. */
export function pickStory(count: number): StoryPair[] {
  const kept = new Set([...STORY].sort((a, b) => a.rank - b.rank).slice(0, Math.max(0, count)))
  return STORY.filter(p => kept.has(p))
}
