# Where the shape of the land comes from

Read 31 December 2026. "Ours" marks a size chosen for the game, not measured anywhere.

| What | Where it was read | Used for |
| --- | --- | --- |
| Angles at which a cut can stand: gravel about 35 to 45°, dense sand 35 to 40° and loose sand 28 to 32°, stiff clay 20 to 28°, blocky rock 60 to 65° | Grading guide at gradelog.com; the railway manual GHRM at dirtbert.com, [ch. 7.3](https://dirtbert.com/GHRM/Chapter%2008%20-%20Slope%20Stability%20Analysis); FAO and US Forest Service road prism tables (gravel cut 1.5:1 loose, 0.85:1 dense) | 62° in rock, 37° in gravel, 33° in sand, 22° in clay. Banks made for the church lie flatter, by a quarter |
| A choir carried out past the old Roman rampart, where the ground falls about six metres, over a lower church finished about 1200 | [Bourges Cathedral, Wikipedia](https://en.wikipedia.org/wiki/Bourges_Cathedral); bourges.fr | The land that drops away at an edge |
| The push of loose earth on a wall (Rankine) | Standard soil mechanics, worked by hand | The least thickness at the foot of a wall, with twice the weight it needs so as not to tip |

Ours: the shapes of the land and their sizes, a clear strip of 4 m, a kerb of 12 cm, walls that lean back 1 in 14, a parapet where the drop is over 1.2 m, buttresses on walls over 3 m, the steps, terraces 3 m apart, and the speed of every tool. The load of the church on the walls is left out, and none of this is part of the statics. The lower church itself is not built.

## Meaning

Matthew 5:14, Matthew 7:24–25 and Psalm 23:3–4, in the Douay-Rheims, kept in `src/model/symbols.passages.json`. None of them speaks of where to build a church, and the game does not say that they do.

## Ground of real places

Heights are fetched when a place is chosen and are then kept inside the design. The credit in the panel names whose they are.

- Worldwide: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), 'terrarium' squares. Each square says in a header which surveys it was cut from. The wording of the credits follows the [list kept by its makers](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Much of Europe comes from EU-DEM, about 25 m between heights. That is a model of the surface, so roofs and trees may have raised it.
- France: IGN, bare ground, from the [Géoplateforme](https://geoservices.ign.fr/rgealti), Licence Ouverte 2.0. LiDAR HD, 1 m, where it reaches. On 2027-01-01 it answered at Bourges, Vézelay, Le Puy, Amiens and Annecy, and not at Chartres or Laon. RGE ALTI fills in. It is described as 1 m, but at all seven it was served in steps of 5 m, so it is read as 5 m.
- United States: [USGS 3DEP](https://www.usgs.gov/3d-elevation-program), bare ground, public domain.
- Streets on the map and the search for places: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Searches go to Nominatim only when the button is pressed, as its [rules](https://operations.osmfoundation.org/policies/nominatim/) ask.
- The ten starting spots were checked against Mapbox's place search on 2027-01-01. How the real churches there are turned was not looked up, so every one starts with its altar due east.
