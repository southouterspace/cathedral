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

## Our own choices
- Sagrada Família: the tower's 20 m width, 0.45 m wall and 2 MPa squeeze, and the 100 t of its cross, are estimates. So is everything about its ground.
- Stone in thin joints takes the code's 0.45 factor. Damping of a tower that rises out of a church is 0.08. A taper limits the stretch of a tower that vortices can shake.
- Swaying is judged for comfort in a ten-year storm.
- Soil strengths are broad typical values, not a survey.

## Not checked
- Temperature, building stages, fatigue, fire, cracks around openings, and the joints between parts.
- The outer walls' stiffness, their gables and spirelets, and the bell that gathers the columns under the tower. The columns are taken as joined rigidly there.
- The apse's trees are taken to be no worse than the nave's.
- This is a design tool for a game. It is not a basis for building.
