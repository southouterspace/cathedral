# What a church is asked to come through: sources, estimates and limits

`trials.ts` judges an earthquake, a fire, the years, and heat and cold. Each is judged only when the design asks for it (`quake`, `fireFor`, `lasts`), so a church that asks for nothing is judged as before. A safety of 1.5 and up "stands". For fire, the years, and heat and cold, 1.6 means exactly what was asked or advised.

## Earthquake
- The stones are pulled sideways by a steady share of their own weight, with no wind, and the same search for a line of force as in `analyse.ts` is run. This is the linear kinematic idea of the Italian code: stone is taken to rock, so the ground's shaking is halved (behaviour factor 2).
- Parts with a core, or held by tendons, sway instead. They take the design spectrum of EN 1998-1, 3.2.2.5, with a behaviour factor of 1.5. Their own time is 0.05 H^0.75 s (4.3.3.2.2).
- Ground: EN 1998-1, Table 3.2, type 1. Rock, gravel, sand and clay are read as ground types A to D. That reading is ours.
- Bearings swing once in 3 s and soak up 15% of critical, which are ordinary figures for such bearings and our choice.
- Check: the model's plain stone church goes over at a steady pull between 5% and 10% of its weight, which is a shaking of 10 to 15% of gravity. A published study of a large Gothic cathedral found cracks from 7.5% and collapse at about 14% (doi S1350630716307567).
- Real churches on bearings: Our Lady of the Angels, Los Angeles (149 isolators and 47 sliders, 500 years of service asked; leoadaly.com). Christ the Light, Oakland (doi.org/10.1061/41168(399)39).

## Fire
- Timber chars at 0.55 mm a minute for oak and 0.7 for laminated timber, and loses 7 mm more (EN 1995-1-2, Table 3.1 and 4.2.2). A main timber is taken as 250 mm square and loaded to three tenths, which is our estimate.
- Bare steel is heated by the standard fire (EN 1993-1-2, 4.2.5.1) until 550 °C.
- Stone round a core: 2½ in (64 mm) of concrete guards a steel column for four hours (IBC 2024, Table 721.1(1)). Stone is read as doing the same, which is our estimate.
- Fire walls, mist and detectors are taken as worth 120 minutes, which is our estimate. Notre-Dame's new roof has all three: trusses rated against fire, mist, and over 300 points of detection (aleteia.org, 4 November 2024; buildingconservation.com, Historic Churches 2026).

## The years
- Ordinary steel: 100 years, the longest life that EN 1992-1-1 (4.4.1.2) sets a cover for.
- Stainless steel: 500 years is our own estimate. No code gives a figure.
- Stone and oak alone: 800 years, because churches of that age stand.

## Heat and cold
- Growth for each degree: EN 1991-1-5, Table C.1. A swing of 30 °C is our estimate for stone out of doors.
- EN 1992-1-1, 2.3.3 advises a joint about every 30 m in a concrete frame. That is used for every church with a core or tendons. Plain stone in lime mortar is not judged.

## Light and sound
- Daylight is the average daylight factor of CIBSE LG10. What painted glass lets through is our estimate, because no measurement of medieval glass by colour was found in numbers. Use the figure to compare designs.
- Echo is Sabine's rule as in `src/sound/echo.ts`, which is set by Notre-Dame.

## Stone held by tendons
- EN 1996-1-1, 3.6.1, with the partial factor for the best workmanship (2.4.3, class 1). Precedent: the central towers of the Sagrada Família (Ingenia; cedinox.es; worldstainless.org).
- Tendons lose some of their pull over the years. `squeeze` is what is left.

## Not checked
- How an earthquake grows with height in the towers, the crossing in an earthquake, and the ground failing under it.
- Movement along the length of the church, twisting, and aftershocks.
- Shear between stones, the anchors of tendons, and the stages of building.
- Spalling of stone in a fire, smoke, and the way out for people.
- This is a design tool for a game. It is not a basis for building.
