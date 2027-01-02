# Statues

The saints in `public/statues` are carved by script. Each figure is written in the modelling language of [Bob](https://github.com/bndrwe/bob) (MIT licence, version 1.3.1), so the art is our own and can be changed and rebuilt.

- `figure.pipe` is the workshop: heads, hair, beards, hands, folds, robes and attributes.
- `saints.mjs` is the list of figures, one entry each.
- `letters.mjs` cuts the names on the plinths.
- `build.mjs` carves a figure, bakes the light in its hollows, and writes three levels of detail.
- `scan.mjs` turns a scan of a real sculpture (a binary STL) into the same kind of file, in `public/statues/masters`. It does not need Bob.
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

## Scans of real sculptures

`src/model/masters.ts` lists each one with its sculptor, its true size, where the scan came from and its licence. Only take scans that may be published, of works that are out of copyright.

    node scan.mjs pieta KAS115.stl height=1.76 up=y

Load one with `loadStatue('masters/pieta')`. They are true to size and not 2.2 m tall, so do not scale them by `STATUE_HEIGHT`. They are all one stone, so give them a bare finish: marble, limestone, alabaster, bronze or oak.

## Christ on the Cross

`src/model/crucified.ts` lists the three figures, and `src/build/crucifix.ts` builds the crosses they hang on. Bob is not needed: `corpus.py` carves the body, and `corpus.mjs` bakes the light and writes the levels of detail.

    pip install numpy scikit-image numba
    python3 corpus.py suffering /tmp/suffering.bin && node corpus.mjs suffering /tmp/suffering.bin

Each takes about three minutes. Add `cell=0.006` to the first and `draft` to the second for a quick look.
They are life size. They face +z, the lowest toe is at y = 0, and z = 0 is the face of the cross. If a pose changes, copy the heights that `corpus.py` prints into `crucified.ts`.
