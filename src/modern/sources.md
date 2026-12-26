# Modern engineering: sources, choices and limits

All lengths are metres. A check's safety is dependable strength over the load as it really is: 1.5 and up "stands".

## Rules
- Wind: EN 1991-1-4, open country (terrain II), Annexes B, E and F.
- Earthquake: EN 1998-1, type 1 spectrum, ground B, eased by 1.5.
- Steel EN 1993-1-1, concrete EN 1992-1-1, stone EN 1996-1-1, timber EN 1995-1-1 and EN 14080. Each material names its own source in `materials.ts`.
- Shapes: force density method (Schek, 1974), the computed form of Gaudí's hanging model.

## Real buildings
- Sagrada Família: module 7.5 m, nave 15 m, vaults at 45, 30, 60 and 75 m, columns of 6, 8, 10 and 12 points at 1.05, 1.40, 1.75 and 2.10 m, and the double twist (the basilica's booklets 04 and 09, and its blog, "Double twist columns"). Tower 172.5 m, cross 17 × 13.5 m (Arup). Panels, about 300 mm thick on this tower (Ingenia, "Completing the Sagrada Família"). 80 MPa concrete, tower from 80 m (Concrete International).
- Stuttgart television tower: section from Archives of Civil Engineering, 2021. Our sway is 0.197 Hz; 0.193 was measured in 1959 and 0.195 in 2011. The head's weight is inferred from the published 3000 t, and concrete is taken at 37 GPa.
- Gateway Arch: the published equation of its centre line. Our hung chain follows it to within 1% when given the load that equation implies. This tests the shape, not its strength.
- Padre Pio church, San Giovanni Rotondo: 50 m stone arch, 16 m high (Structurae; Pedreschi).

## Steel
- Arches are open trusses of four tubes and spires are rings of twelve, laced on every face. Tubes buckle by EN 1993-1-1, 6.3.1, curve a. `steel.test.ts` builds both tube by tube and finds the same bending and forces.
- A glass roof is a net of steel bars. It snaps as a shell of the same stiffness would, cut to a sixth as concrete shells are.
- The spire widens towards its foot as Eiffel's tower does, to follow the wind (Weidman and Pinelis, Comptes Rendus Mécanique, 2004). We do not claim a match with that tower: its legs stand apart below the second platform, and ours are laced all the way.

## Precast ornament and building time
- Buttresses, gables, spirelets and tracery are hollow precast and carry only themselves. A test removes them and finds every other part exactly as safe.
- "As high as Beauvais" refers to its choir, whose vaults, about 48 m high, fell in 1284.
- Rates: a ring of 12 stone panels of 25 t is set in about a day at the Sagrada Família (Ingenia). PCI's Designer's Notebook 11 gives about 10 pieces a day, pieces of 100 to 125 square feet, lorries of 20 to 22 US tons, and 20 to 30 castings to a mould.
- One crane for every 2500 m² of floor, up to eight, and one for the tower, five days a week, are our guesses. The weeks are lifting time alone, without design, foundations, weather, fitting out or artists. No money is reckoned.

## Our own choices
- Sagrada Família: the tower's 20 m width, 0.45 m wall and 2 MPa squeeze, and the 100 t of its cross, are estimates. So is everything about its ground.
- Stone in thin joints takes the code's 0.45 factor. Damping of a tower that rises out of a church is 0.08. A taper limits the stretch of a tower that vortices can shake.
- Swaying is judged for comfort in a ten-year storm.
- Soil strengths are broad typical values, not a survey.

## Not checked
- Temperature, building stages, fatigue, fire, cracks around openings, and the joints between parts.
- The outer walls' stiffness, their gables and spirelets, and the bell that gathers the columns under the tower. The columns are taken as joined rigidly there.
- The lantern over a crossing without a tower, whose weight on the vault is left out. The welds and knots of steelwork, ice on open spires, and rust.
- The apse's trees are taken to be no worse than the nave's.
- This is a design tool for a game. It is not a basis for building.
