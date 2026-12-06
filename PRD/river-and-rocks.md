# PRD: River and Rocks

**Goal** — Give the ink field some landscape: a winding river crossed by tapping stepping stones, plus boulders to hop around, all in the same black-pen style.

**Context**
- `rabbit-life` is built and committed: open 1800×1800 field of pre-rendered ink tiles (grass, tall-grass patches, pebbles, flowers), two rabbits with a keyframed hop, carrots, giant carrot, rabbit interactions.
- Nothing blocks movement today except the world fence; the call-over errand walks in a straight line.

**Scope** — river (banks, flowing water, reeds, lily pads), stepping-stone crossings with tap-to-leap, boulders as obstacles, rabbits refusing water, partner pathing across the river.
**Out of scope** — swimming or falling in, bridges/logs, new creatures, sound, the ideas listed under "Later" in chat.

**Flow**
1. A river meanders top-to-bottom through the field, splitting it about 55/45; the rabbits start on the larger side. Water lines drift downstream, reeds line the banks, lily pads bob.
2. Hop to the bank: the rabbit stops at the edge, peers in, and a ripple spreads. Swiping or tapping out into open water makes it refuse with a little paw shake.
3. Three crossings of 3–4 flat stepping stones. Tap a stone within reach → the rabbit makes a big arcing leap onto it; the stone dips and rings ripple out. Tap the next stone, then the far bank.
4. Swiping towards a stone that's in reach also leaps, so swipe players can cross too.
5. Carrots, and sometimes the giant carrot, are on both sides; call your partner from across the river and it makes its own way over the nearest crossing.
6. Boulders dot the field: rabbits hop around them and pass behind or in front with correct depth.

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
11. Still 60fps on a mid-range phone; still monochrome.

**Acceptance criteria**
- [ ] River crosses the full world height; no tufts, flowers, carrots or rabbits inside it (R1, R3, R10).
- [ ] Water strokes move, lily pads bob, reeds visible (R2).
- [ ] Holding a direction into the river never puts a rabbit in water; "nope" plays (R3, R6).
- [ ] 3 crossings with stone spacing ≤65px and bank gaps ≤55px (R4).
- [ ] Tapping stones in turn crosses the river; each landing dips the stone and ripples; out-of-reach tap goes to the bank (R5).
- [ ] Swiping/keys across at a crossing auto-leaps to the far bank (R6).
- [ ] Leap onto the partner's stone is refused (R7).
- [ ] Call the partner from across the river: it crosses via stones and boops (R8).
- [ ] Rabbits can't pass through boulders and are drawn behind/in front correctly (R9).
- [ ] Carrots seen on both sides; none in water or rocks (R10).
- [ ] No console errors; 60fps in emulation; pixel check monochrome (R11).

**Constraints** — `index.html`, `game.js`, `README.md` only; no libraries or image files; all drawn in code.

**Open questions**
- Should a rabbit ever fall in (splash, paddle back, shake dry), or is water simply a wall? Default: never falls in.
- Is one river enough, or do you want a pond too? Default: one river.

**Tasks**
- [ ] River centreline + bank geometry, water tests, keep generation out of water.
- [ ] Bank/reed/stone rendering in tiles; per-frame water strokes, lily pads, ripples.
- [ ] Water blocking, tap clamping, "nope" action.
- [ ] Leap action, tap-a-stone, swipe auto-leap, occupied-stone refusal.
- [ ] Partner pathing via crossings.
- [ ] Boulders: generation, sprites, collision, depth sort.
- [ ] Spawn rules for carrots/giant; README update; verify; republish.
