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
