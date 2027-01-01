---
name: cathedral-craft
description: Designs a cathedral with the game's own tools, or builds a new design tool (a cloister, a pulpit, a font) from the same behaviors. Use when asked to design, change, judge or mend a church, or to add an instrument of design to this repository.
---

# Cathedral craft

`src/craft` holds the behaviors that every design tool here is made of, and a workshop that people and agents work through in the same way.

## Design with the tools

The work is a file that the app can open. Every call answers in JSON.

```sh
npx vite-node tools/craft.ts -- church.json look                                   # the whole: grade, tools, facts
npx vite-node tools/craft.ts -- church.json look '{"tool":"church","section":"pier"}'   # measures of one part; also models, lines and parts
npx vite-node tools/craft.ts -- church.json look '{"find":"spire"}'                # measures by word
npx vite-node tools/craft.ts -- church.json look '{"tool":"church","section":"pier","apart":true}'  # names of parts that can be shaped alone
npx vite-node tools/craft.ts -- church.json try '[{"tool":"church","action":"set","values":{"naveSpan":50}}]'   # what it would do; keeps nothing
npx vite-node tools/craft.ts -- church.json act '[...]'                            # the same steps, kept: all of them or none
npx vite-node tools/craft.ts -- church.json reach '{"tool":"church","measure":"vaultHeight"}'  # how far it can go and still stand
npx vite-node tools/craft.ts -- church.json weigh '{"tool":"church","measure":"pierCore"}'    # every option side by side: margins, stone to cut, pieces to lift, light, echo. Give "values" for a number
npx vite-node tools/craft.ts -- church.json weigh '{"ways":[{"name":"granite","steps":[...]},{"name":"marble","steps":[...]}]}'  # whole ways of building side by side
npx vite-node tools/craft.ts -- church.json matter                                 # everything it may be made of; with a word, all about one: strength, where it may go, who built with it
npx vite-node tools/craft.ts -- church.json meaning '12'                           # what a number, part or word has meant, with sources
npx vite-node tools/craft.ts -- church.json see nave nave.png                      # west, front, side, choir, east, porch, towers, nave, bay, altar, up, section, plan
npx vite-node tools/craft.ts -- church.json see 'aisle nave 3 south' w.png         # stands before a window, a statue or a surface, by its id
npx vite-node tools/craft.ts -- church.json see '{"from":[0,1.7,40],"to":[0,20,0],"wide":60}' e.png   # an eye of your own: metres, x south, y up, z west, from the crossing
npx vite-node tools/craft.ts -- church.json look '{"tool":"glass"}'                # every window and what it tells, and the library. Also "saints" and "mosaic"
npx vite-node tools/craft.ts -- church.json look '{"tool":"glass","find":"baptism"}'  # subjects and places by word, with text and source
npx vite-node tools/craft.ts -- church.json act '[{"tool":"tracery","action":"place","at":"west rose","what":"xi","with":{"repeats":8,"variation":3}}]'   # the stone of a rose. "look" at "tracery" lists the designs, and "see" shows one from inside
npx vite-node tools/craft.ts -- church.json look '{"tool":"tracery","on":"west rose"}'   # what is drawn there: lines, named places, crossings, pieces, openings, and what hangs loose
npx vite-node tools/craft.ts -- church.json trace 'west rose' rose.png             # the same as a picture: the carved stone, and beside it every line and crossing by name
npx vite-node tools/craft.ts -- church.json teaches                                # what the church already says: pairs told, half told and untold, saints, mosaics, numbers
npx vite-node tools/craft.ts -- church.json walk                                   # the church as met on foot, west door to altar: what is on either hand, and whether a stranger would learn the story
npx vite-node tools/craft.ts -- church.json look '{"tool":"seating"}'              # how many it holds, what they see of the altar, ways between the rows and ways out. Open floor is the period's way; benches and chairs are later
npx vite-node tools/craft.ts -- church.json look '{"tool":"sanctuary"}'            # the altar and what stands round it, and whether Mass can be said there. Steps and candles are altarSteps and altarCandles in the tool church
npx vite-node tools/craft.ts -- church.json walk 'nave 9'                          # one stop, with every text and source
```

| Step | What it does |
| --- | --- |
| `{"tool","action":"begin","model"}` | Starts from a scheme or a church on record |
| `{"tool","action":"set","values":{…}}` | Sets measures, by key or label. `"only":"frame: nave, pier 3, north side"` shapes one part alone |
| `{"tool","action":"alike","only"}` | Makes that part like its neighbours again |
| `{"tool","action":"draw","line","to"}` | Moves a line of the geometry to one of its `rests`, or to a number. What hangs from it follows |
| `{"tool","action":"aim","measure","fact","to","times"}` | Changes one measure until a fact is that number, or that many times another: `"fact":"lengthMetres","to":6,"times":"insideWidthMetres"` |
| `{"tool","action":"place","at","what","with"}` | Puts subjects in a window, a saint in a niche, or mosaic on a surface. `what` may be a list for a window, from the ground up |
| `{"tool":"story","action":"lay","course","with"}` | Lays a whole course: `nave`, `choir`, `walls`, `altar`, or `whole` for all four |
| `{"tool","action":"clear","at"}` | Gives the place back what it holds by custom |
| `{"tool","action":"trace","on","move","with"}` | Makes one move on something drawn line by line, such as a rose: `circle`, `curve`, `change`, `rub`, `cusp`. `look` at the tool lists every move and what it takes |
| `{"tool","action":"mend","keep":[…]}` | Finds the least thickening that makes everything stand, and leaves `keep` alone |

Work in this order.

1. Write down what the brief fixes, and what it stands on: soil and storm wind decide how high and how slender it may be. If nobody names them, choose, and say so. List measures, proportions, meanings. Those go in `keep` when you mend.
2. Begin from the nearest model, then set the plan and draw the proportions. Put many changes in one call.
3. Judge. A margin of 1 is the edge of collapse and 1.5 is safe. `trouble` lists what does not stand, with why and what helps.
4. Mend, then look again at what it changed.
5. Put `meaning` beside each number you choose. The pictures show shape and colour, without the fall of light.
6. See it, from outside and from the nave, and look at the picture before you call it done. Proportion is judged by eye.
7. Report the final numbers from `look`, and anything that is beyond the period or does not stand. Never claim more than it says.

## Choose what it is made of

Beauty of stone and wood comes first. Engineering is there to let them go higher, and no one should see it.

1. Ask the place what it must bear, and set it: `soil`, `wind`, `quake` (hundredths of gravity), `fireFor` (minutes) and `lasts` (years). The last three are 0 until you set them, and then nothing is judged. If nobody names the place, choose one and say so.
2. Ask `matter` for what there is. Choose the stone for its colour and carving, then `weigh` it against the others.
3. `weigh` what stands inside each part. `tendons` leave the stone itself as the structure, so try them before `concrete` or `steel`, which turn the stone into a face.
4. `weigh` the squeeze of the tendons too. They help where something bends the stone, and use up strength where it already bears much, such as the legs of a tower.
5. Each trouble has its own remedy: bearings for the ground (`foundation: isolated`), `roofGuard` for fire, `hiddenSteel: stainless` for the years, `moveJoints` for heat and cold.
6. Report these as estimates by hand. `src/structure/trials.sources.md` says what they leave out.

## Furnish it

Settle the stone first: bays decide how many windows there are.

1. Ask `teaches`. A church begins with a whole programme already in its glass, so change it for a reason, and say the reason.
2. Choose one thread for the church, such as its patron or a mystery of the faith, and give it the places that matter most: the west door, the rose, and the axis window, which is the one whose place says "on the axis".
3. Keep promise and fulfilment together, in one window or straight across the nave. After each round ask `teaches` again and mend what is half told.
4. Windows have room for more than custom gives them. Repeat a subject only where the repeating says something. Subjects fill a window from the foot of its first light upwards; `leaf` leaves a space, so that a subject can be lifted to the height or the light where it belongs.
5. Mosaic is out of period on northern walls. Use it where it carries the thread, and report the note that comes with it.
6. Look at every place you changed with `see`, by its id, and then from the nave with your own eye: `{"from":[x,y,z],"to":[x,y,z],"wide":50}`.

A meaning is given only with its source. Where `meaning` finds nothing, say that the sources are silent.

## Draw a rose

1. Settle how the rose will be read: how many repeats, and what that number means (`meaning`). Begin from `blank`, or `place` a design from the library and change it.
2. Draw by what things touch, never by numbers worked out by hand: `{"move":"circle","with":{"middle":"nook","touching":"rim"}}`. Places have names (`ring`, `touch`, `nook`), and every crossing that `look` lists can be named as it is written.
3. Draw whole lines first and rub parts out afterwards. A line that ends on nothing is left out of the stone, and the findings say where it could go.
4. Give it relief last. `{"move":"wheel","with":{"relief":0.8,"edge":"roll"}}` shapes the whole, and `forward` on a line sets its bar before or behind the others. Let what frames stand before what it frames: the rim, then the great circles, then the rays, with the cusps at the back.
5. Look at it with `trace` after each few moves, and with `see 'rose 1'` in its place. To see the relief, stand to one side with an eye of your own.
6. Settle the stone before its glass: new openings change how many pictures there is room for.

## Teach the whole story

For a church that leads someone from Genesis to Jesus as they walk from the west door to the altar.

1. Ask `walk` first. Its findings are about teaching, not about stone, and have margins of their own. The limits are our own measures. `look '{"tool":"story"}'` gives the courses, and the sources behind their rules.
2. Shape the windows for the story before you lay it. One broad light to a window (`lights: 1`) gives three or four great pictures, readable from the middle of the nave. Four narrow lights give forty small rounds, of which three tell anything. 37 pairs in windows of three need 13 bays, which is `naveBays: 13`.
3. Lay `whole`. The nave has each promise facing its answer, in the order of Scripture. The answers therefore cannot be in the order of the Gospel, so the walls above the arches tell the life of Christ straight through, and the choir has the days from Palm Sunday to Pentecost, and the Mass.
4. Then change what this church asks for, place by place, and ask `walk` again after each round.
5. Look at a bay from the middle of the nave at the height of a person's eye. What cannot be told there teaches nobody.
6. Israel is spoken of with respect: fulfilled does not mean thrown away (Romans 11). Keep to the words in `src/model/story.ts`, which have been checked.

## Build a new tool

Do not write ranges, clamps, readers, undo, part-by-part overrides or a fix search by hand. Compose them.

| Need | Behavior |
| --- | --- |
| Numbers and choices: names, period, limits, units, reading a damaged file | `createMeasures(fields, base)` |
| Findings in one form, and what changed between two | `finding(id, label, margin, why, fix)`, `compare`, `need` in `judge.ts` |
| The least change that makes it sound | `mend`, or `knobs` on the tool |
| How far a measure can go | `reach` |
| Undo | `createHistory` |
| One part unlike the rest | `apart` on the tool |
| Lines that rest at simple ratios | `lines` on the tool |
| Shapes to begin from, with sources | `models` on the tool |
| What it has meant | `meanings` on the tool |
| What it may be made of, with sources | `matter` on the tool |
| Choices side by side | `weigh`, which every tool has once it has `judge` and `facts` |
| Places that hold things from a library | `places` on the tool: spots, shelf, put, clear. `furnish.ts` has three |
| Something drawn line by line, by moves that have names | `board` on the tool: sheets, moves, read, make, and the step `trace`. `tracery.ts` has one |
| A whole course of things laid by one rule | `courses` on the tool, and the step `lay`. `journey.ts` has five |
| All of it, for people and agents alike | `defineTool`, then `createWorkshop({ tools, start })` |

1. Write the measures first. `period` is what builders did and needs a source; `hard` is where the shape stops making sense; `idle` says when a measure has no effect.
2. Write `judge` from statics, and give each finding a margin where 1 is the edge. Say why in plain words, and what helps.
3. `defineTool({ name, title, about, measures, get, put, judge, knobs, … })`. `church.ts` has three to copy.
4. Test what the tool adds: that its judgement is right at the edge, that every model stands or says why it does not, and that `act`, `try` and `mend` work through a workshop.
5. Say what it does not model.
