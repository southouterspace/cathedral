# Statues

The saints in `public/statues` are carved by script. Each figure is written in the modelling language of [Bob](https://github.com/bndrwe/bob) (MIT licence, version 1.3.1), so the art is our own and can be changed and rebuilt.

- `figure.pipe` is the workshop: heads, hair, beards, hands, folds, robes and attributes.
- `saints.mjs` is the list of figures, one entry each.
- `letters.mjs` cuts the names on the plinths.
- `build.mjs` carves a figure, bakes the light in its hollows, and writes three levels of detail.
- `look.mjs` and `shots.sh` make quick pictures while carving. They need `ffmpeg`.
- `preview.html` shows finished files with the app's own materials. It is not part of the published site.

## Rebuild

Download the Bob release for your machine and check it against the published checksum. Then:

    cd tools/statues
    npm install
    BOB=/path/to/bob node build.mjs            # all of them, about three minutes
    BOB=/path/to/bob node build.mjs peter paul # some of them

To look at the result, run `npx vite` in the repository root and open
`/tools/statues/preview.html?s=peter,paul&f=limestone,paintedWood&cam=0,1.6,5&aim=0,1.1,0&exp=0.7`.

## Use

`src/model/statues.ts` lists who each figure is, where it belongs, its paint, and the source for everything it carries.
`loadStatue(id)` in `src/view/statues.ts` gives the near, middle and far geometry. `statueMaterial(finish, { age, paint })` in `src/view/statueMaterials.ts` gives the surface.
Figures face +z and stand on y = 0. They are about 2.2 m tall with the plinth.
