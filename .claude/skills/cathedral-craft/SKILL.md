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
npx vite-node tools/craft.ts -- church.json meaning '12'                           # what a number, part or word has meant, with sources
npx vite-node tools/craft.ts -- church.json see nave nave.png                      # west, front, side, choir, east, porch, towers, nave, bay, altar, up, section, plan
```

| Step | What it does |
| --- | --- |
| `{"tool","action":"begin","model"}` | Starts from a scheme or a church on record |
| `{"tool","action":"set","values":{…}}` | Sets measures, by key or label. `"only":"frame: nave, pier 3, north side"` shapes one part alone |
| `{"tool","action":"alike","only"}` | Makes that part like its neighbours again |
| `{"tool","action":"draw","line","to"}` | Moves a line of the geometry to one of its `rests`, or to a number. What hangs from it follows |
| `{"tool","action":"aim","measure","fact","to","times"}` | Changes one measure until a fact is that number, or that many times another: `"fact":"lengthMetres","to":6,"times":"insideWidthMetres"` |
| `{"tool","action":"mend","keep":[…]}` | Finds the least thickening that makes everything stand, and leaves `keep` alone |

Work in this order.

1. Write down what the brief fixes, and what it stands on: soil and storm wind decide how high and how slender it may be. If nobody names them, choose, and say so. List measures, proportions, meanings. Those go in `keep` when you mend.
2. Begin from the nearest model, then set the plan and draw the proportions. Put many changes in one call.
3. Judge. A margin of 1 is the edge of collapse and 1.5 is safe. `trouble` lists what does not stand, with why and what helps.
4. Mend, then look again at what it changed.
5. Put `meaning` beside each number you choose. The pictures show shape, without the light or the colour of the glass.
6. See it, from outside and from the nave, and look at the picture before you call it done. Proportion is judged by eye.
7. Report the final numbers from `look`, and anything that is beyond the period or does not stand. Never claim more than it says.

A meaning is given only with its source. Where `meaning` finds nothing, say that the sources are silent.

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
| All of it, for people and agents alike | `defineTool`, then `createWorkshop({ tools, start })` |

1. Write the measures first. `period` is what builders did and needs a source; `hard` is where the shape stops making sense; `idle` says when a measure has no effect.
2. Write `judge` from statics, and give each finding a margin where 1 is the edge. Say why in plain words, and what helps.
3. `defineTool({ name, title, about, measures, get, put, judge, knobs, … })`. `church.ts` has three to copy.
4. Test what the tool adds: that its judgement is right at the edge, that every model stands or says why it does not, and that `act`, `try` and `mend` work through a workshop.
5. Say what it does not model.
