# Cathedral

Design cathedrals by the geometry, craft and engineering of their builders. Step 1 is one High Gothic bay: reshape it, see where its forces run, test it, walk under it, and render a still.

```bash
bun install
bun run dev      # then open http://localhost:5173/?flags=bay
bun run test
bun run build
```

Needs a browser with WebGPU.

## Feature flags

Work lands on `main` switched off. Without a flag the site shows a placeholder.

| Flag | Turns on |
| --- | --- |
| `bay` | Step 1, the Gothic bay |
| `masonry` | The stonework itself: a library of stones from real quarries, stones mixed by hand, two stones laid in stripes or by turns, coursing, bond, joints, lime, tooling, the heart of walls and piers, arches and ribs cut into stones, moulding templates to draw and print full size, and a bill of stones (brings `church` and `bay`) |
| `waves` | Waved walls: the outer walls of the aisles swell between their buttresses, with a curve at the foot and another at the top, each with its own size, number of waves and place of its crests; narrow or broad crests, swells one way or by turns, a bow in the uprights, a plan to drag, and a check of whether the leaning crest stands (brings `church` and `bay`) |
| `tracery` | The rose windows drawn by hand: one stroke of the compass or the rule, repeated round the wheel, after R. W. Billings. Designs to begin from, tools to draw, bend and rub out, bars that stand before one another with worked edges, and variations on the same lines (brings `church` and `bay`) |
| `columns` | Piers that taper from foot to top and carry flutes, with one count at the foot and another at the top (brings `bay`) |
| `land` | The shape of the ground under the church, or the ground of a real place from measured heights, and tools to dig, raise, level, ramp and terrace it (brings `church` and `bay`) |
| `seating` | Places for the people, the singers and the clergy: counts, sight of the altar, ways out, benches, chairs, sedilia and the bishop’s seat (brings `church` and `bay`) |
| `sanctuary` | The altar and everything round it: steps, curtains or canopy, altarpiece, cross and candles, where the Sacrament is kept, relics, ambo, rail, floor, an altar for the people, and a guide for someone who is no liturgist (brings `church` and `bay`) |
| `labyrinth` | The labyrinth in the floor: begin from Chartres, Amiens, Auxerre, Reims, Otfrid’s Gospel book or the ancient one, turn the way by hand so that it stays one way, look through others, choose its outline, stones, heart and place, and walk it with the Miserere (brings `church` and `bay`) |
| `quiet` | The calmer interface: explanations wait behind a small (i), and what a part has meant is a page of its own (brings `bay`) |
| `drawings` | Plans, sections and elevations cut wherever you like: as many section lines as you need, each moved, turned and named by hand, plans at any height, all four sides, with the cut stone filled in, heights and a scale bar, and a picture to save (brings `church` and `bay`) |
| `dome` | Domes over the crossing: round or with eight, twelve or sixteen sides, one shell or two, a low curve or a steep one, a bulb; ribs, gores, coffers or a star of arches inside; drum, windows, columns, lantern, spirelets and hidden chain, each with its own sliders; seven real domes to begin from, and a check of whether the shell and its drum stand (brings `church` and `bay`) |
| `lighting` | Electric light within and without: uplights for the vaults, lanterns, altar and outside lights, in groups and scenes, with measured levels, glare and light lost to the sky (brings `church` and `bay`) |
| `organ` | Organs to design, see in the church and hear (brings `church` and `bay`) |

`?flags=bay` turns it on in that browser and is remembered. `?flags=` turns everything off.

## How it fits together

- `src/model`: the design (lengths in pieds du roi, 0.3248 m), presets, saved files, and what the numbers have meant, each with a checked source.
- `src/structure`: limit analysis of masonry. It searches for a line of thrust that stays inside the stone, in calm and in a storm. A margin of 1 is the edge of collapse.
- `src/build`: turns a design into stone. Everything is generated except the scanned sculptures listed in `src/model/masters.ts`.
- `src/view`: the live view (three.js on WebGPU), the inked drawings, the collapse, and the path-traced still.
- `src/dome`: the dome over the crossing. `dome.ts` holds its measures, which everything else asks for, `build.ts` draws it, `stand.ts` weighs its slices and its push. `sources.md` says what was read and what is estimated.
- `src/drawings`: plans, sections and elevations. `design.ts` is what is saved: cuts are counted in bays and storeys, so they keep their place when the church grows. `slice.ts` finds the cut stone in a worker, `ink.ts` draws the sheet, and `Marks.tsx` writes on it.
- `src/mosaic`: mosaics for walls, vaults, apses and floors. A cartoon is laid stone by stone in a worker, and the shader draws and tilts each stone. The library gives every design a source and the work it follows.
- `src/organ`: organs. A design of stops, pipe scales, wind and case is checked against the church, carved and set in it, and played by an audio worklet from recorded pipes. `src/sound/credits.ts` names the recordings. `src/organ/guide` leads a newcomer from the first idea to a finished organ, on the shared layout in `src/guide`. `src/organ/office` is the drawing office for an organ designer: specification, scale curves, mixture breaks, tuning by bearings, pallets and key weight, chests in section and plan, balance in the room, and papers to take away (pipe list, drawings, dossier, Scala).
- `src/lighting`: electric light. `place.ts` stands every fitting in the church, `trace.ts` follows its light in a worker, `figures.ts` judges it, and `light.ts` puts it on the stones of the live view. Each group is traced once at full, so dimmers and scenes change at once. Sources, estimates and limits are in `sources.md`.
- `src/masonry`: the stonework. One design of courses, joints, mortar, tooling and moulding templates is cut into the meshes, painted on the stone and weighed in `src/structure`. The lodge draws every joint and counts the stones. `sources.md` says what was read and what is estimated.
- `src/wave`: waved walls. `wave.ts` is the ruled surface that bends the aisle, `stand.ts` weighs its crest. `sources.md` says what was read and what is estimated.
- `src/tracery`: the rose windows. `design.ts` is what is saved, `solve.ts` finds the openings between the lines and carves them, `relief.ts` says how far each bar stands forward and how it is cut, `moves.ts` has the moves by name that the screen and agents share, `vary.ts` grows others, and `plan.ts` hands the stone to the church. `sources.md` says what comes from Billings.
- `src/labyrinth`: the labyrinth. A design says only what happens where the rings meet an axis. `way.ts` follows the way and mends it, `shape.ts` turns it into stones, `vary.ts` finds others, `place.ts` lays it in the church, and `walk.ts` leads through it. `sources.md` says which plans and facts were read.
- `src/ui`: the interface. DialKit holds the controls of the selected part, UI SDK the rest.
- `src/ui/kit`: the shared parts, which dress DialKit and UI SDK once for every panel. See below.

## Building a panel

Build it from `src/ui/kit` and add no buttons, menus, fields or notes of its own. `kit.test.ts` fails when one is made by hand.

| Need | Use |
| --- | --- |
| The frame, with its name, tools and page of meanings | `Panel` |
| A named control | `Row` around `Segmented` (up to five short choices), `Pick` (more), `Chips` (many short ones) |
| On or off | `SwitchRow` |
| The sliders of a part | `Dials`, then one `DialSheet` in the panel |
| One number | `NumberField` to type it, `Slider` to drag it |
| Words | `TextField` |
| Choices known by their look | `Tiles` and `Tile`, or `OptionCard` where each needs a line of words |
| An action | `Button`, `IconButton`; `Menu` for several that are seldom used |
| Figures | `Facts` |
| Something wrong, and its cure | `Notice`, `Status` |
| Details few need | `Disclosure` |
| A window or a whole screen | `Modal`, `Screen`, `Popover` |
| Scripture and the Fathers | `Quote`, in the panel's `meaning` |

Rules that keep it quiet:

1. Say what a control is, not how it works. Explanations go in `hint` or `about`, and wait behind an (i).
2. Show a figure as a figure, in `Facts`, never in a sentence.
3. What is well needs no mark. Only what is at risk or failing takes a colour and words.
4. One primary button on a screen. Gold is for the governing lines and for Scripture.
5. Say at once what the hand needs now: what the tool it holds does, and why something would fall.

## What the structural model is, and is not

It treats a bay as a plane frame of masonry without tension, with roof, vault, flyers, buttress and pier under self weight and wind, on a soil with a bearing limit. It is calibrated against Robert Mark's published figures for Chartres and Beauvais. Preset dimensions are approximate readings of published sections, not surveys. It does not model settlement over time, mortar, earthquakes, or construction stages, and it is not a tool for judging real buildings.

`src/view/still.ts` reaches into the pinned version of `three-gpu-pathtracer` to colour sunlight through glass. Check a still when upgrading it.

The denoiser weights in `public/oidn` come from Intel Open Image Denoise (Apache 2.0, licence alongside).

## Where it runs

Cloudflare builds every push to `main` and serves it at https://cathedral.southouterspace.workers.dev. The settings are in `wrangler.jsonc`.
