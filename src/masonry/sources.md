# Where the masonry comes from

What was read, what it says, and what is this game's own estimate. Nothing here has been checked by a mason or an engineer.

## Read
- **Joints.** Viollet-le-Duc, *Dictionnaire*, "Joint" (fr.wikisource.org): very thick until the 11th century, then very thin, and thicker again from the middle of the 12th. "Mieux vaut un joint épais qu'un joint mince." "Construction": beds and joints of 1 to 2 cm let a building settle, and fat lime hardened slowly.
- **Walls.** "Construction": blockwork enclosed between facings of ashlar, and tall shafts of hard stone set *en délit*, on end.
- **Tooling.** "Taille" (archive.org, raisonnedelarchi09viol): the toothed bretture spread in the north about 1140; in the 13th century the Île-de-France used only that, with finer teeth for finer profiles.
- **Tas-de-charge.** "Tas de charge": level courses placed on a point of support. It gives no number of courses. Tracing the Past (tracingthepast.org.uk, 2021/04/11): bonded into the wall.
- **Webs.** The same page: French webs end in a course parallel to the ridge, with tapered courses; English ones are not tapered, and meet at Westminster in a serrated line.
- **Mouldings.** "Profil": drawn by 30, 45 and 60 degree lines and circles; drips slope at 45 or 60 degrees. Paley, *A Manual of Gothic Moldings*, for the names keel, scroll, ogee, wave, casement and chamfer.
- **Cranes.** Wikipedia, "Treadwheel crane": harbour cranes lifted 2 to 3 tonnes.
- **Lime.** Materials and Structures 55 (2022), 10.1617/s11527-022-02052-1: fat lime 0.5 to 2 MPa at 28 days, hydraulic (NHL 3.5) 3.5 to 8, lime with pozzolan 3 to 5.5.
- **Scripture.** 1 Peter 2:5, Douay-Rheims (Challoner).

## Strength
Everything is set against solid ashlar in fat lime with 10 mm joints, which counts as 1. That is what the church was checked as before, so the plain choice changes nothing.
- Good lime gives 1.2, and thin joints up to 1.2: the corrections for squared blocks in the Italian Circolare 617/2009. Eurocode 6's rule (mortar strength to the power 0.3) would give good lime about 1.45; the lower figure is used.
- Joints thicker than 10 mm take off 1.5% for each millimetre, down to 0.7. **Estimate.** Nothing is gained below 5 mm.
- Three-leaf work: Egermann and Neuwald-Burg, in core.ac.uk/download/55604463.pdf. The facings count at 0.7 of their strength and the heart at 1.3 of its own, by their shares of the thickness. Through-stones add 10% (keyed leaves were about that much stronger in tests; the Italian table gives 1.2).
- The heart is taken at 2 MPa in fat lime. **Estimate.** Cores tested in a laboratory reached about 4.
- Stone pressed by tendons is cut and set in thin joints of its own (`src/structure/hidden.materials.ts`), so the lime and the heart chosen here do not touch it.
- In a round pier the facing counts by its share of the area.
- The crushing checks use this, and not the paths of force in the vault and the flyers, which hang on shape alone. The weight is not changed by a rubble heart.
- A stone set on end and a coursed pier shorten by different amounts. That is told in words and not counted.

## Drawn for this game
- The measures of the templates, the sizes the sliders span, and the sizes they start from. Typical Gothic course heights were not found in a source.
- Tool marks are drawn about twice as coarse as life, or they would not be seen.
- The joints of the tracery are one sound way to cut it, drawn in the lodge only. Joints of the arches stand as drawn, but a picture of stones is bent along each arch, so its joints widen a little with larger stones.
- The bill counts from the measures of one bay. It leaves out the gallery, the tracery, the foundations and the waste in cutting.

## The stone library (`quarries.ts`)
- Each of the stones carries the address of the page its history was read on. That page backs the place it comes from, the building named beside it and the words about its look.
- **Estimates.** Every colour, and the size and number of veins, crystals, shells and holes, is mixed by us from those words. No stone was measured or photographed. Quarries vary from bed to bed.
- **Weight and strength** are those of the plain material of its kind (`src/structure/materials.ts`), save for these. Tuffeau: about 1300 kg/m³ and 10 MPa for the stone, from its page, taken as 3 MPa in a wall. Drachenfels trachyte: 2300 kg/m³, inside the 2100 to 2520 of its source, and 9 MPa, an estimate. Volvic and Etna lava: 2300 kg/m³ and 10 MPa, estimates kept low. Exeter trap: 2000 kg/m³ and the strength of tufa, an estimate.
- Ribs and webs are checked together, at the strength of the weaker. Shafts add nothing to the strength, as before. Fire, and the wearing of a surface over centuries, go by the kind of stone and not the quarry.
- For Paris limestone, Berchères, pink granite, giallo antico and porphyry, the colour or the church is not in the source, or no church is claimed. Paris limestone is not claimed for Notre-Dame.
- **Two stones together.** Siena: white and greenish-black marble in alternating stripes, without and within, on walls and columns (Wikipedia, "Siena Cathedral"). Orvieto: layers of white travertine and blue-grey basalt on the side walls, and the columns in the same (Wikipedia, "Orvieto Cathedral"). Vézelay: bands of light and dark limestone (thegeographicalcure.com); that they fall on the arches is our own choice. The churches in "Begin from a church" use the nearest stones of the library and copy no measured pattern. For Salisbury, Caen stone stands in for the real walling.
- Bands follow the courses. Two stones weigh by their shares and bear what the weaker bears. That they may take water, heat and load differently, and part at the joint, is **not checked**.
- Mouldings, strings and tracery are cut in the main stone only. In a still picture, bands that do not divide the painted length of wall evenly may fall a little unevenly.
- Stones mixed by hand have whatever weight and strength they are given. Nothing here checks that such a stone exists.
- Shafts and floors are shown polished where the stone takes a polish. In the church a dark stone is shown a little lighter than its sample, or it would go black in the shade.
