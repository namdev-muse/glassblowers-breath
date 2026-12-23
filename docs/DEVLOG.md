# Devlog — The Glassblower's Breath

## v0.1.0 — M1: first gather (2026-12-23)

The chain's sixty-second game opens at the furnace bench. One
readable verb — shape: blow and every band but the lip swells, the
jacks narrow one band, the paddle (commission III) pushes glass
upward. Heat is the clock that is not a clock: four shaping moves,
then the glass stiffens and the glory hole costs a move of its own.
Three commissions, solver pars 7/8/11, seeded random bots at
0.13%/0.25%/0.00%, one-strategy bots failing everywhere.

Depth is seeded, not bolted on: sag, pigment and annealing are
defined and ablation-tested in the pure sim, sealed behind "?"
chips until M4 unseals them one at a time.

Identity: furnace charcoal and brick, molten amber cooling toward
teal glass, pinned commission cards with silhouette sketches, an
iron tool rack and a heat gauge like a glory-hole mouth.

Next: M2 deploys to GitHub Pages, live FUN playtest, commissions
IV–VI and relit workshops.

## v0.2.0 — M2: the day turns (2026-12-23)

Commissions IV–VI: The Decanter (par 9, a breather after the
Amphora), The Alembic (par 12, the tightest budget yet) and The
Retort (par 13). Sawtooth pacing, and a new idea taught at first
contact: the lip can grow, but only the paddle feeding it from the
collar — blowing never widens it, so every late commission ends
with glass pushed upward by hand. Random bots clear IV–VI at
0.00% (4000 trials each); one-strategy bots still fail everywhere.

The workshop is relit per commission — first light, morning,
midday, afternoon, dusk, lamplight — wall and glory-hole glow
turning with the day, and the shelf fills with each annealed
vessel's true silhouette (ghost outlines wait for the rest).
M1 polish notes fixed: cooling glass stays saturated teal instead
of washing out pale, and band names/numbers sit on dark pills.

Next: M3, the full twelve commissions and a baseline scorecard.

## v0.3.0 — M3: the second day (2026-12-23)

The board is full: commissions VII–XII complete the twelve.
Sawtooth pacing across the whole run — pars
7/8/11/9/12/13/11/14/16/13/17/18, breathers at IV, VII and X,
the Master's Vase closing at par 18 with neck, collar and lip all
at full width. The Ewer opens the second day; the Flagon is
top-heavy with a narrow foot; the Urn's waist is a single breath
of glass; the Chalice stands on a stem; the Pilgrim Flask is
almost nothing below and everything above, every wide band pushed
up by hand. Random bots clear VII–XII at 0.00% (4000 trials each);
one-strategy bots still fail everywhere.

The workshop turns a second day — second dawn, bright morning,
noon glare, long afternoon, ember dusk, kiln watch — and the
shelf now holds all twelve silhouettes across four shelves. The
commission board fits all twelve real cards without scrolling at
1280×720, 2560×1080 and 1080×2340 (asserted in the render check).

Baseline visual scorecard (active play, commission XII): art
direction 2, vessel/pieces 2, obstacles/constraints 2,
rewards/interactables 2, world/background 2, materials/textures 1,
lighting/glow 2, VFX/motion 2, UI/HUD 2, performance 2 — average
1.9. Honest gaps for the M5 PEAK pass: brick wall flat, vessel
body a smooth cylinder with seams rather than authored glass,
shelf vessels small, portrait scene sparse.

Next: M4 unseals sag, pigment and annealing — taught alone, then
combined.

## v0.4.0 — M4: the bench binds harder (2026-12-23)

The depth systems unseal, one at a time, then combined. VII The
Ewer teaches **sag**: reheating slumps the widest band wider and
thins the band above — the glory hole is a tool with a price, and
the readout names the slump (and previews it while the glass
stiffens). VIII The Flagon teaches **pigment**: the card specifies
a stripe per band, the pigment rod (4) cycles clear → teal →
amber, and stripes cost heat like shaping, so colour and
silhouette compete for the same four moves of heat. IX The Urn
teaches the **annealing law**: neighbouring bands differing by
three or more are a sharp step the glory hole refuses by name —
smooth first, or finish inside the heat; the seam glows red on the
vessel. X binds sag + pigment, XI pigment + annealing, XII The
Master's Vase all three.

Second-day commissions were retuned around the systems (solver
search over vessel-shaped silhouettes): pars now
7/8/11/9/12/13/12/16/14/14/17/19, sawtooth kept, the Master's
Vase closing at par 19. Ablation is the gate: ignore-rules bots —
paths solved with a system removed, replayed with it live — fail
on every commission carrying that system (9/9). Random bots still
clear 0.00% from III on; pigment-only joins the one-strategy bots
that fail everywhere.

Next: M5, the PEAK graphics + menu max-out and the scorecard gate.

## v0.5.0 — M5: the workshop, authored (2026-12-23)

The PEAK pass. The vessel is drawn as glass now: smooth authored
silhouette, rim opening with the blowpipe seated in it, foot ring,
inner wall, bubbles drifting up through hot glass, spring overshoot
when a band changes, caustic pool on the marver plate. Pigment
stripes are patterned — teal diamonds, amber hatching — on the
vessel, the card sketch, the menu miniatures and a new card legend,
so colour reads against molten clear glass.

The room is layered: per-brick variation with soot around the
furnace mouth, a brick-by-brick furnace with voussoir arch, iron
riveted frame, coals, flame tongues and chimney smoke; timber
beams, a swaying enamel lamp with a cone of light, an arched window
whose sky tracks each commission's hour, a shelf of finished work
with wax seals, and bench props — marver, resting jacks, cullet
bin, steaming water bucket. Film grain and a vignette finish the
frame. The menu board is a showpiece: twelve cards each carrying a
sketch of its vessel (chalk-dashed while sealed), over the live
workshop. Tools carry hand-drawn icons; every action has its own
FX — breath rings, closing jack blades, the sliding paddle, the
dipping pigment rod, a heat ring rolling from the glory hole.

Legibility fixes from the M4 playtest: annealing early names the
disagreeing bands (silhouette and stripes); the annealing deadlock
(sharp step + stiff glass) is warned about one move of heat ahead
and named as a free restart when it lands. Rules and pars are
unchanged — the solver still certifies 7/8/11/9/12/13/12/16/14/14/
17/19.

Next: M6, the finale release gate.

## v1.0.0 — M6: release (2026-12-23)

Release-only bump from the playtested v0.5.0 build: no gameplay,
feel or UI code changes. Twelve commissions (pars
7/8/11/9/12/13/12/16/14/14/17/19), sag/pigment/annealing depth
systems binding by ablation (9/9), random bots at 0.00% from
commission III on, one-strategy bots failing everywhere. Visual
scorecard 2.75 average, no category below 2 (PEAK bar met).
Final live playthrough on the pushed v1.0.0 build gates the
release tag.
