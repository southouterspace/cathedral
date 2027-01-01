# What stands inside the stone: sources, choices and limits

The player chooses what is inside each part. The face stays stone or wood, and the drawing of the church does not change by a corner (`bay.test.ts` checks). A check's safety is dependable strength over the load as it really is: 1.5 and up "stands".

## Rules
- Steel EN 1993-1-1, concrete EN 1992-1-1, timber EN 1995-1-1 and EN 14080. Each material names its own source in `hidden.materials.ts`.
- Steel towers are laced frames. Tubes buckle by EN 1993-1-1, 6.3.1.
- A solid stone pier is now also checked for bowing under its load. Without that, stone of any slenderness would have stood.

## Real buildings
- Reims: the roof frame lost in the First World War was rebuilt under Henri Deneux in reinforced concrete, made as short boards joined with keys, finished in 1927 (French Ministry of Culture, DRAC Grand Est).
- Riverside Church, New York: Indiana limestone on a steel structure, tower 392 ft (6tocelebrate.org).
- St Mary the Virgin, New York: Gothic in look, on a steel frame (Fordham, Medieval New York).

## Facing
- PCI Designer's Notebook DN-7, stone veneer-faced precast: limestone at least 2 in thick, a bond breaker behind it and stainless anchors. The default here, 0.4 pied (13 cm), is well above that.
- The facing is weighed and given no strength.

## Our own estimates
- Concrete C50, steel S355, bars of 500 MPa. A steel box fills four fifths of the room inside the facing.
- A hidden beam above the aisle vault, good for 2 MN, joins the nave pier to the buttress. The strength of the roof's tie is set in `core.ts`.
- Piles are 0.9 m across and 24 m deep. Soil strengths are broad typical values, not a survey.
- An ornamental flying buttress is a hollow-hearted beam, built in at both ends. It carries itself and the wind on it, and holds up nothing else.
- Stone to cut and pieces to set: a block is 0.15 m³. A casting is at most 12 m² of face or 20 t. These compare two ways of building and are not a schedule. No money is reckoned.
- "Highest vault" and "Widest nave" move that one figure and leave every thickness as drawn, until some part falls below 1.5.

## Not checked
- Building stages, fatigue, shear, and the joints between castings. Earthquake, fire, rust and heat are judged by hand in `trials.ts`, and only when they are asked for; see `trials.sources.md`.
- The roof's own timbers, whichever frame is chosen.
- This is a design tool for a game. It is not a basis for building.
