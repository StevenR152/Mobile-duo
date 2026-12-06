# PRD: River and Rocks

**Goal** — Give the ink field a living landscape: a winding river crossed by stepping stones or a log, boulders and lookout rocks, a burrow home, and weather and time of day, all in the same black-pen style.

**Context**
- `rabbit-life` is built and committed: open 1800×1800 field of pre-rendered ink tiles (grass, tall-grass patches, pebbles, flowers), two rabbits with a keyframed hop, carrots, giant carrot, rabbit interactions.
- Nothing blocks movement today except the world fence; the call-over errand walks in a straight line.

**Scope** — river (banks, water, reeds, lily pads), stepping stones + tap-to-leap, a log bridge, boulders, lookout rocks, footprints, burrow home, wind gusts, dandelion clocks, rain showers, dusk.
**Out of scope** — swimming or falling in, a pond, new creatures, sound.

**Flow**
1. A river meanders top-to-bottom through the field, splitting it about 55/45; the rabbits start on the larger side. Water lines drift downstream, reeds line the banks, lily pads bob.
2. Hop to the bank: the rabbit stops at the edge, peers in, and a ripple spreads. Swiping or tapping out into open water makes it refuse with a little paw shake.
3. Three crossings of 3–4 flat stepping stones. Tap a stone within reach → the rabbit makes a big arcing leap onto it; the stone dips and rings ripple out. Tap the next stone, then the far bank.
4. Swiping towards a stone that's in reach also leaps, so swipe players can cross too.
5. Carrots, and sometimes the giant carrot, are on both sides; call your partner from across the river and it makes its own way over the nearest crossing.
6. Boulders dot the field: rabbits hop around them and pass behind or in front with correct depth. Flat lookout rocks lift a rabbit up so it spots carrots twice as far away.
7. Fading ink paw prints trail behind each hop. A fallen log is a second way across.
8. A burrow: carrots you eat are "to take home"; pop into the burrow to bank them as a bonus; both inside → hearts.
9. Every so often a wind gust streaks across (ears blow, dandelion seeds fly); hopping through a dandelion clock pops it too.
10. Rain showers: ink rain, puddles that splash, ripples on the river, droopy ears, then a big shake-dry.
11. Dusk: after a few minutes an ink wash falls over the field; the rabbits get sleepy and snuggle sooner; dawn brings it back.

**Requirements**
1. River: a 90–120px-wide band along a smooth meandering centreline crossing the whole world height; banks drawn as wobbly double ink lines in the tiles; no grass, flowers or carrots spawn in water.
2. Water life: animated downstream dash strokes drawn only in view; 10–15 lily pads (outline ink) that bob; reed/cattail clumps along both banks.
3. Water blocks: rabbit ground positions never end inside water unless on a stone; a tap target in water is clamped to the nearest bank point.
4. Stepping stones: 3 crossings (upper, middle, lower third), 3–4 stones each, ≤65px apart, first/last within 55px of their bank; stones are ink ovals with hatched shading.
5. Leap: tapping a stone or bank point within 80px of the rabbit triggers a 0.45s leap (1.6× normal hop height) that lands exactly on it; the stone dips 2px and spawns ripple rings. A stone out of reach sends the rabbit to the nearest bank point beside that crossing.
6. Swipe/keys into water: if a stone or the far bank lies within 80px inside a ±35° cone ahead, auto-leap to it; otherwise stop at the edge and play a "nope" (ears droop, paw shake, ripple).
7. One rabbit per stone; leaping onto an occupied stone is refused (nope).
8. Partner errands (call-over, groom, snuggle) path across the river via the nearest crossing, leaping stone to stone.
9. Boulders: ~25 rocks (radius 18–40) away from the river and the start, drawn with ink outline + hatched shadow side; circle collision slides rabbits around them; depth-sorted with rabbits and carrots.
10. Carrot and giant-carrot spawns avoid water and boulders and appear on both sides of the river.
11. Lookout rocks: 5 flat slabs (walkable); standing on one raises the rabbit ~7px, perks its ears and doubles carrot reveal distance (120→264px).
12. Footprints: front prints on landing, hind prints at the end of each hop; fade over 14s; none in water.
13. Log bridge: one fallen log across the river, walkable along its length; routing may use it.
14. Burrow: one hole on the start side. Each carrot adds 1 (giant adds 2) to "take home", shown in the HUD; a rabbit stopping on the hole pops in (ear tips stay visible), banks the stash as points, and pops out on input or call. Both inside → hearts. An edge pointer shows the burrow when there's a stash.
15. Wind: a gust every 25–40s for ~4s: streak lines, ears pushed downwind, lily pads drift, some dandelions in view pop.
16. Dandelions: ~40 seed clocks; a rabbit passing within 18px or a gust pops them into drifting seeds (rabbit glances up); regrow after 60s.
17. Rain: a shower every 80–110s (first ~70s) lasting ~25s: ink rain, ground splash ticks, river ripples, puddles that grow then dry and splash when hopped in, ears droop; when it ends each awake rabbit shakes dry with flying drops.
18. Dusk: a 4-minute cycle (day 150s → dusk → night → dawn); a hatched ink wash fades in up to full night; while dark, rabbits fall asleep sooner and the partner snuggles from up to 400px.
19. Tap a point across the river: the rabbit routes itself via the nearest crossing.
20. Still 60fps on a mid-range phone; still monochrome.

**Acceptance criteria**
- [x] River crosses the full world height; no tufts, flowers, carrots or rabbits inside it (R1, R3, R10).
- [x] Water strokes move, lily pads bob, reeds visible (R2).
- [x] Holding a direction into the river never puts a rabbit in water; "nope" plays (R3, R6).
- [x] 3 crossings with stone spacing ≤65px and bank gaps ≤55px (R4).
- [x] Tapping stones in turn crosses the river; each landing dips the stone and ripples; out-of-reach tap goes to the bank (R5).
- [x] Swiping/keys across at a crossing auto-leaps to the far bank (R6).
- [x] Leap onto the partner's stone is refused (R7).
- [x] Call the partner from across the river: it crosses via stones and boops (R8).
- [x] Rabbits can't pass through boulders and are drawn behind/in front correctly (R9).
- [x] Carrots seen on both sides; none in water or rocks (R10).
- [x] Standing on a lookout rock lifts the rabbit and reveals a carrot at ~200px (R11).
- [x] Footprints appear after hops and fade; none in water (R12).
- [x] A rabbit can walk across the log (R13).
- [x] Carrot raises the stash; entering the burrow banks it as points and hides the rabbit; input pops it out (R14).
- [x] Forced gust: ears shift, streaks, nearby dandelion pops (R15, R16).
- [x] Forced rain: puddles appear, ears droop, shake-dry after (R17).
- [x] Forced dusk: wash visible; active rabbit sleeps sooner (R18).
- [x] Tap across the river: rabbit crosses on its own (R19).
- [x] No console errors; 60fps in emulation; pixel check monochrome (R20).

**Constraints** — `index.html`, `game.js`, `README.md` only; no libraries or image files; all drawn in code.

**Open questions** — None.

**Tasks**
- [x] River centreline + bank geometry, water tests, keep generation out of water.
- [x] Bank/reed/stone rendering in tiles; per-frame water strokes, lily pads, ripples.
- [x] Water blocking, tap clamping, "nope" action.
- [x] Leap action, tap-a-stone, swipe auto-leap, occupied-stone refusal.
- [x] Partner pathing via crossings.
- [x] Boulders: generation, sprites, collision, depth sort.
- [x] Lookout rocks, footprints, log bridge, tap-across routing.
- [x] Burrow + stash HUD + pointer.
- [x] Wind gusts, dandelions.
- [x] Rain, puddles, shake-dry.
- [x] Dusk cycle.
- [x] Spawn rules for carrots/giant; README update; verify (headless Chromium, iPhone 13 emulation; not on a real device); republish.

## Decisions
- Rabbits steer round boulders instead of stopping dead (found in testing).
- At night the rabbit skips its self-groom and naps straight away (found in testing).
- Falling in → never; water is a wall (default).
- Pond → no, one river (default).
- Later ideas → all in: lookout rocks, footprints, burrow, log bridge, wind, dandelions, rain, dusk (user).
