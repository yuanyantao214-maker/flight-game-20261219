# Emberpost Dawn Run — make.fun flight game entry

![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/yuanyantao214-maker/flight-game-20261219/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/yuanyantao214-maker/flight-game-20261219/reward.svg)

Entry for [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

One mail plane, one valley, first light. Thread the amber rings in order —
dead centre pays best, combos stack, a miss costs 40 — while fuel burns
with the throttle and gusts shove you off the line. Snag fuel cans, dodge
the lookout tower, storm cells and bird flocks, then put her down on the
strip at the far end of the valley: centred, low, and under 128 knots.
Each sortie adds rings, wind and hazards.

Controls: arrow keys or A/D to bank, up/down to climb and sink,
Shift/Ctrl for throttle, or hold the mouse / touch to steer. P pauses.

`game/` is plain static files, no build step, no network, everything drawn
in code: `src/world.js` lays out the course, `src/flight.js` flies it,
`src/render.js` draws the valley and instruments, `src/main.js` runs input
and screens. Open `game/index.html` in a desktop browser or serve `game/`
with any static server. `main.ts` (Node 22+) hands it in:

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

MIT licensed — see LICENSE.
