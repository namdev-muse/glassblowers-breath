# The Glassblower's Breath

A 2D vessel-shaping puzzle, built with vanilla Canvas 2D (no build
step). Furnace light, a gather of molten glass on the blowpipe, and
a commission card pinned to the bench.

**Play:** https://namdev-muse.github.io/glassblowers-breath/

![The commission cards](docs/screenshots/menu-1280x720.png)
![Shaping the first gather](docs/screenshots/commission1-shaped-1280x720.png)
![The Retort by lamplight](docs/screenshots/commission6-1280x720.png)
![The Master's Vase on kiln watch](docs/screenshots/commission12-1280x720.png)

## How to play

One verb: **shape**. The vessel hangs in six bands, foot to lip,
each with a radius. **Blow** (1, or click the vessel) and every
band but the lip swells. The **jacks** (2, then click a band)
narrow one band. The **paddle** (3, from commission III) pushes
glass from one band into the band above. Every shaping move cools
the glass: four moves of heat, then it stiffens and refuses tools
until you reheat it in the glory hole (**H**) — and reheating costs
a move too.

Match the commission card's silhouette exactly, then **anneal**
(Enter). Rank is graded against par — the fewest moves that can
shape the vessel, certified by a solver in the tests: **S** at par,
**A** within three, **B** beyond, inside the move budget. Every
refusal is named and free; shaping again is always free (**R**).
Arrow keys choose a band, **Space** applies the tool, **P** pauses,
**M** mutes.

## The commissions (v0.3.0)

| # | Name | Par | Budget |
| --- | --- | --- | --- |
| I | First Gather | 7 | 14 |
| II | The Bottle | 8 | 15 |
| III | The Amphora | 11 | 18 |
| IV | The Decanter | 9 | 16 |
| V | The Alembic | 12 | 17 |
| VI | The Retort | 13 | 19 |
| VII | The Ewer | 11 | 17 |
| VIII | The Flagon | 14 | 20 |
| IX | The Urn | 16 | 22 |
| X | The Chalice | 13 | 19 |
| XI | The Pilgrim Flask | 17 | 23 |
| XII | The Master's Vase | 18 | 25 |

The workshop is relit for every commission — first light through
lamplight, then a second day from second dawn to kiln watch — and
finished vessels fill the shelf as their cards are stamped. From
IV the lip itself must be fed: blowing never widens it, so the
paddle has to push glass up from the collar. The second day turns
the screw: a waist one breath wide (IX), a chalice stem (X), a
flask that is almost nothing below and everything above (XI), and
the Master's Vase (XII), whose neck, collar and lip all sit at
full width.

Seeded random bots clear these at 0.13% / 0.25%, then 0.00% on
every commission from III to XII (4000 trials each); blow-only,
pinch-only, paddle-only and no-input bots fail everywhere. Only
planning the heat against the profile works.

## The depth systems (sealed until M4)

Defined and ablation-tested in the sim from M1, shown as "?" chips:
**sag** (reheating lets the widest band slump wider, so the glory
hole is no longer free of consequence), **pigment** (commissions
specify a colour stripe per band), and **annealing** (neighbouring
bands differing too sharply crack in the lehr). They unseal one at
a time, then combine.

## Development

Static files, no build step. `npm test` runs the sim smoke tests,
solver/bot gates and the shipped-file tail check;
`node tests/render-check.js` drives the real game headlessly and
refreshes the screenshots. The sim (`physics.js`) is pure and
deterministic — no DOM, no randomness; the browser only animates
what the sim decides.
