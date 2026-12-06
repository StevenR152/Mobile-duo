# PRD: Two Rabbits Ink

**Goal** — A mobile-first browser game where you swap between two silhouette rabbits hopping through a black-ink grass field, finding carrots for points.

**Context**
- Repo is empty apart from Claude skills and `.claude/launch.json` (static server on 8765). Greenfield; all of it is mine.
- No engine or build step: plain HTML + Canvas 2D + vanilla JS.

**Scope** — one playable scene: scrolling field, two rabbits, swap button, touch + keyboard controls, carrots, score.
**Out of scope** — sound, menus/levels, enemies, saving, PWA/offline install, multiplayer.

**Flow**
1. Open page on a phone (portrait or landscape): white paper field with ink-hatched grass tufts, two black rabbits, score `0`, a swap button bottom-right.
2. Swipe/drag anywhere → active rabbit hops in the drag direction while held; or tap/click a spot → it hops to that spot. Ears and body flutter/stretch with each hop; camera follows it.
3. Hop through tall grass; a carrot partly hidden in the grass is revealed as you near it; touch it → it pops, score +1, a new carrot appears elsewhere.
4. Tap swap → control and camera glide to the other rabbit; the first one sits idle (ear twitches, nibbles).
5. Swap back and forth to cover the field faster. Desktop: arrows/WASD move, Space swaps.

**Requirements**
1. Full-viewport canvas, DPR-aware, resizes on rotate; no page scroll, zoom, or text-selection on touch.
2. Palette strictly black ink on off-white paper; rabbits are solid black silhouettes; world drawn in pen-like strokes (slightly jittered lines, hatching).
3. Rabbit animation: hop cycle with squash/stretch, ears lagging/flapping with velocity, tail bob; idle state with ear twitch. Rabbits are visibly distinguishable (one has a floppy ear and is ~15% smaller).
4. Swipe-to-move (drag direction steers while held) and tap/click-to-move (hop to tapped world point, stop on arrival; <10px/<250ms touch = tap); keyboard fallback. World view: slightly top-down, rabbits drawn side-on, flipping to face travel, hop lifts them.
5. Swap button (≥56px tap target) and Space toggle the active rabbit; active rabbit marked by a small ink arrow/ring.
6. World is larger than the screen (~3×3 screens) and bounded; camera eases to the active rabbit.
7. Field has grass tufts and darker tall-grass patches; ~6 carrots on the field at once, leafy tops faintly visible in grass, full carrot revealed within ~120px.
8. Either rabbit touching a carrot collects it (+1 score, ink-splash pop), and a replacement spawns away from both rabbits.
9. Steady 60fps on a mid-range phone (no per-frame allocations of large paths; static grass pre-rendered).

**Acceptance criteria**
- [x] Loads with no console errors; canvas fills viewport at 390×844 and 844×390 without scrollbars.
- [x] Only black/off-white (and grey tints of black) appear on screen.
- [x] Swipe moves active rabbit; tap/click sends it to that spot; hop squash/stretch and ear flutter visible.
- [x] Arrow/WASD keys move the rabbit on desktop.
- [x] Swap button and Space switch control + camera; idle rabbit stays put and twitches.
- [x] Rabbits can't leave the world bounds.
- [x] Carrots hidden until near, collecting adds 1 to score and spawns a replacement; carrot count stays at 6.
- [x] The inactive rabbit can also collect a carrot if one is under it after a swap.

**Constraints** — `index.html`, `game.js`, `README.md` only; no libraries, no images (everything drawn procedurally); runs from the static server in `launch.json`.

**Open questions** — None.

**Tasks**
- [x] `index.html`: viewport meta, full-screen canvas, swap button, touch-action none.
- [x] Game loop, resize/DPR, camera, world bounds, input (swipe + tap-to-move + keys + swap).
- [x] Ink world: pre-rendered paper, jittered-stroke grass tufts and hatched tall-grass patches.
- [x] Rabbit silhouette drawing + hop/idle animation (squash, ear lag, tail), two variants, active marker.
- [x] Carrots: spawn, proximity reveal, collect pop, score display.
- [x] README with How to play.
- [x] Verify acceptance criteria in browser at phone sizes (headless Chromium, iPhone 13 emulation, from file://; not tested on a real device).

## Decisions
- Idle rabbit → sits still, twitches/nibbles (default).
- Game length → endless, no end screen (default).
- View → slightly top-down world, side-on rabbits that flip to face travel (default).
- Controls → swipe to move + tap/click to move to a location (user).
- Carrot visibility → leafy tops faint, full reveal within ~120px (default).
- Distinguishing → floppy ear + ~15% smaller rabbit (default).
