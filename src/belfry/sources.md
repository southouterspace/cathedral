# Where the belfry's numbers come from

Read and used:

- DIN 4178 (1978), table of bells: weight, strokes a minute and swing of medium bells; wear factor 2.5; 3 mm/s for historic towers.
- F. Eusani, *Glockentürme*, University of Wuppertal: the pull of a swinging bell and its beats at 1, 3 and 5 times the swing. `beats()` agrees with its chart.
- S. Ivorra, F. Pallarés, J. Adam, *Masonry bell towers: dynamic considerations*: how fast real towers sway, and how little Spanish bells pull.
- E. Viollet-le-Duc, *Dictionnaire raisonné*, "Beffroi": free frames on ledges, posts and braces before the 1400s, St Andrew's crosses from the end of that century, and a frame head that moves about 5 cm under Emmanuel.
- C. Rumley, *Timber bell frames* (buildingconservation.com).
- Bells of Notre-Dame de Paris (Wikipedia): width, weight and note of ten bells.
- Durandus, *Rationale divinorum officiorum* I.4, translated by Neale and Webb: every quotation in `uses.ts`.
- EN 338 (oak, class D30) and EN 1995-1-1 for the timber.
- E. Viollet-le-Duc, *Dictionnaire raisonné*, "Abat-sons": louvres of wood under lead or slate, only from the 13th century, with saw teeth, piercings and embossed lead.
- B. Plitzner and A. Rupp, DAGA 2025, paper 389: shapes of old bells. Lullus (1038, 1.12 m, about 1000 kg) for the beehive; Altingen (0.762 m, about 270 kg) and Überlingen (0.547 m, 90 kg) for the sugarloaf, whose note is heard only roughly.
- dzwony.com: how tall bells were against their width, above 1 at first and about 0.75 from the 15th century.
- Inscriptions: "O rex gloriae veni cum pace" (Radboud repository 204770); "Ave Maria gratia plena" and "Missi de coelis nomen habeo Gabrielis" (Wikipedia, "Angelus").
- Freiburg: visit.freiburg.de, and R. Bork, *Art Bulletin* 85 (2003), for the first openwork spire, finished about 1330.
- Chartres: the south spire about 1165; the north one rebuilt in stone 1507-13 after lightning burnt its timber and lead in 1506.
- Laon: open corner turrets, and Villard de Honnecourt's drawing and praise (fr. patrimoine-religieux, undetour.fr).
- Saddleback towers with gables to the west and east as the custom near Paris: fr.wikipedia, "Église de Viarmes".

Our own estimates, not measured:

- Iron straps hold twice what pegs hold.
- A spire of tracery weighs 0.55 of a closed one and catches 0.7 of its wind.
- How much sound the stone bars and lobes of an opening hold back.
- The five towers to start from are after the real ones. Their proportions were judged by eye, not surveyed.

- The balanced yoke (axle and counterweight), set so that it pulls about as little as the Spanish bells that Ivorra measured.
- What oak pegs hold, and how much the joints of a frame give (tied to the 5 cm above).
- Masonry of 5 GPa for quick sway. Against five published towers the reckoned sway comes out between about 0.65 and 1.3 times the real one.
- Rain blown to fall at 1 in 3.

Left out: the tower is taken as equally stiff both ways and held by the church up to three quarters of the height where it stands clear. Storm wind on the tower belongs to the check of the tower itself. This is a design guide, not a substitute for an engineer.

## How far bells carry

`carry.ts` reckons this, and `lessons.ts` teaches it.

- J. Bassett, *ACOUSTICS 2005* (Sydney): 110 to 117 dB(A) in bell chambers, 64 to 76 outside at 15 to 50 m; bells blend when they hang below the openings. The loudness of a bell of ours is set from these.
- Valencia Cathedral (PMC6540155): eleven bells of 209 to 1980 kg, 110 to 116 dB(A) in the chamber and 72 to 83 outside.
- ISO 9613-2: what air takes from each pitch (10 °C, 70% damp), and the loss over soft ground.
- *Outdoor Sound* (Wiley, 10.1002/9781118863848.ch3): by day sound bends upward and leaves a shadow on the ground. Height postpones it.
- S. Wamsiedler, "Schallläden": the slope of the boards steers the sound.
- Psalms 18:5 and 150:5: Douay-Rheims (drbo.org).

Our own estimates: the strength of each partial, what a harder stroke adds, how sharply boards aim, 0.03 of the sound taken by stone and 0.1 by timber, and that a bell is heard above 45 dB(A) by day and 20 on a still evening. Wind, hills and noise are left out.

A check that does not agree: the Gloriosa of Erfurt (2.57 m, 1497) is said to be heard 20 km off on quiet days. Ours reckons about 9 km for it, so the distances here are more likely short than long.
