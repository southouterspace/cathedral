# Where the chapels and niches come from

Read 27 December 2026. "Ours" marks a size chosen for the game, not measured anywhere.

| What | Where it was read | Used for |
| --- | --- | --- |
| No niches in Romanesque work; the first about 1200, at the heads of buttresses. Until about 1300 statues stood on brackets inside frames of small columns and a canopy, then niches were cut into the wall. Figures seldom stood alone | E. Viollet-le-Duc, *Dictionnaire raisonné*, ["Niche"](https://fr.wikisource.org/wiki/Dictionnaire_raisonn%C3%A9_de_l%E2%80%99architecture_fran%C3%A7aise_du_XIe_au_XVIe_si%C3%A8cle/Niche) | The two kinds of niche, their dates, and saints set in pairs |
| Two basins south of the altar, within an arch of the wall arcade, Amiens, about 1240; the cupboard facing them | The same, ["Piscine"](https://fr.wikisource.org/wiki/Dictionnaire_raisonn%C3%A9_de_l%E2%80%99architecture_fran%C3%A7aise_du_XIe_au_XVIe_si%C3%A8cle/Piscine) | Piscina and aumbry |
| A tomb under an arch and gable in the wall, Amiens, about 1257 | [Tomb held to be Bishop Gérard de Conchy's, Inventaire Hauts-de-France](https://inventaire-qualif.hautsdefrance.fr/dossier/pdf/e65c4cd1-d372-4648-a215-b952051915a5/tombeau-presume-de-l-eveque-gerard-de-conchy-enfeu-et-dalle-funeraire.pdf) | Wall tomb |
| Chapels built between the buttresses of nave and choir, in the second quarter of the 13th century; accounts differ on the year they began | [Notre-Dame de Paris, key dates, Wikipedia](https://en.wikipedia.org/wiki/Notre-Dame_de_Paris) | Side chapels |
| Two stairs on either side of the sanctuary, so that pilgrims went down by one and up by the other; a raised choir with the crypt's doors in sight of the nave; hardly any new crypts after the late 12th century, when the saints were moved to the altars above; the old one kept at Chartres | The same, ["Crypte"](https://fr.wikisource.org/wiki/Dictionnaire_raisonn%C3%A9_de_l%E2%80%99architecture_fran%C3%A7aise_du_XIe_au_XVIe_si%C3%A8cle/Crypte) | Both crypts, their stairs, and the note that they are out of period |
| Two parallel galleries some 5 m wide under the aisles, with flat pilasters and groined vaults, joined under the ambulatory in a U over 220 m long, built between 1020 and 1024; three original deep chapels with barrel vaults at the turn | [The crypt, Cathédrale Notre-Dame de Chartres](https://www.cathedrale-chartres.org/en/cathedrale/monument/an-exceptional-place/the-crypt/) | The galleries |

Ours: a saint of 2.2 m in a frame of 3.5 m, hollows up to 0.5 m deep, arches along the wall about 0.7 m apart, a tomb 2.4 m wide, which saint stands where, the skin of 0.44 m laid against each buttress so that niches can be cut, the bays of a longer Lady chapel at 1.3 times its half width, and leaving out the bays beside the transepts and under the west towers. Of the galleries: the height of 3.3 m, the depth, the stairs in the aisles, the length of the chapels and the lack of windows, since ours lie wholly below ground. Of the crypts: a choir raised 12 steps, floors 2.1 m and 2.7 m down, columns 0.36 m thick, stairs beside the steps up, the carving of the heads and the casket. 

## The strength of a crypt and of hollowed walls

`src/structure/crypt.ts` weighs these by the same hand methods as the rest of the church, and every figure in it is ours: people at 5 kN a square metre, an altar of solid stone at 23 kN a square metre, rubble over the vaults at 1900 kg a cubic metre, walls 1 m thick round the galleries and the shrine, usual footings 1.7 m deep, and the share of its own pressure that each soil passes sideways (none for rock, 0.22 gravel, 0.30 sand, 0.45 clay). A footing left above the floor beside it presses on the earth, and the earth on the wall, spreading two down for one across.

Not weighed: water in the ground; whether the walls of the chapels round the apse hold against the push of their own vaults; the crossing piers and the outer walls beside the dig, when footings are left high; the building of the crypt itself. A niche between the buttresses is cut into stone added for it and takes nothing from the buttress.

## Meaning

Durandus, *Rationale* I.1.39, on the piscina, and I.5.12, on who may be buried in a church, in Neale and Webb's translation ([Project Gutenberg](https://www.gutenberg.org/ebooks/43319)). Durandus I.1.19 and Apocalypse 6:9 (Douay-Rheims, read at [drbo.org](https://www.drbo.org/chapter/73006.htm)) speak of the crypt. All are kept in `src/model/symbols.passages.json`. His first book and Suger are silent on niches, cupboards and side chapels, and the game says so.
