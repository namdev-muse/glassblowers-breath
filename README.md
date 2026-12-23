# The Glassblower's Breath

A 2D vessel-shaping puzzle, built with vanilla Canvas 2D (no build
step). Furnace light, a gather of molten glass on the blowpipe, and
a commission card pinned to the bench.

**Play:** https://namdev-muse.github.io/glassblowers-breath/  
**Release:** v1.0.0 — twelve commissions, sag/pigment/annealing depth systems, PEAK presentation pass.

![The commission cards](docs/screenshots/menu-1280x720.png)
![Shaping the first gather](docs/screenshots/commission1-shaped-1280x720.png)
![The Retort by lamplight](docs/screenshots/commission6-1280x720.png)
![Stripes on the Master's Vase](docs/screenshots/commission12-shaped-1280x720.png)
![A sharp step under the annealing law](docs/screenshots/commission9-sharp-1280x720.png)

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

## The commissions (v1.0.0)

| # | Name | Par | Budget | Systems |
| --- | --- | --- | --- | --- |
| I | First Gather | 7 | 14 | — |
| II | The Bottle | 8 | 15 | — |
| III | The Amphora | 11 | 18 | — |
| IV | The Decanter | 9 | 16 | — |
| V | The Alembic | 12 | 17 | — |
| VI | The Retort | 13 | 19 | — |
| VII | The Ewer | 12 | 18 | sag |
| VIII | The Flagon | 16 | 22 | pigment |
| IX | The Urn | 14 | 20 | annealing |
| X | The Chalice | 14 | 20 | sag + pigment |
| XI | The Pilgrim Flask | 17 | 23 | pigment + annealing |
| XII | The Master's Vase | 19 | 26 | sag + pigment + annealing |

The workshop is relit for every commission — first light through
lamplight, then a second day from second dawn to kiln watch — and
finished vessels fill the shelf as their cards are stamped. From
IV the lip itself must be fed: blowing never widens it, so the
paddle has to push glass up from the collar.

## The depth systems (unsealed at v0.4.0)

On the second day the bench binds harder, one system at a time,
then combined. **Sag** (VII): reheating slumps the widest band
wider and thins the band above it as glass flows down — the glory
hole stops being a free reset; plan the slump, or use it.
**Pigment** (VIII): the card specifies a colour stripe per band
and the **pigment rod** (4) cycles a band clear → teal → amber;
stripes cost heat like shaping, so colour competes with silhouette
for the heat. **Annealing** (IX): neighbouring bands differing by
three or more are a sharp step that would crack in the glory hole
— the reheat is refused by name until you smooth it, so sharp
steps must be timed around the heat. X combines sag with stripes,
XI stripes with the annealing law, and XII binds all three.

Stripes are patterned, not just coloured — teal carries diamonds,
amber carries hatching — on the vessel, on the card sketch and in
the card's legend, so they read against hot clear glass. Annealing
early names the bands that disagree; a sharp step left in stiff
glass is named as a dead end with a free restart, and warned about
one move of heat before it can happen.

Seeded random bots clear these at 0.13% / 0.25%, then 0.00% on
every commission from III to XII (4000 trials each); blow-only,
pinch-only, paddle-only, pigment-only and no-input bots fail
everywhere. Ignore-rules bots — solver paths computed with a
system ablated, replayed with it live — fail on every commission
that carries the system: each rule binds, none is decoration.

## The workshop (v1.0.0)

The M5 presentation pass: an authored vessel with a rim opening,
foot ring, suspended bubbles and springy glass; a brick-by-brick
furnace with voussoir arch, coals and living flame; timber beams,
a hanging enamel lamp, an arched window that tracks the day's
light, bench props (marver plate, resting jacks, cullet bin, water
bucket), and commission cards that carry a sketch of every vessel
— chalk-dashed while sealed, stamped with a wax seal once annealed.

## Development

Static files, no build step. `npm test` runs the sim smoke tests,
solver/bot gates and the shipped-file tail check;
`node tests/render-check.js` drives the real game headlessly and
refreshes the screenshots. The sim (`physics.js`) is pure and
deterministic — no DOM, no randomness; the browser only animates
what the sim decides.
