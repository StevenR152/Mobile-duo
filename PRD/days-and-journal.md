# PRD: Days, Journal and Polish

**Goal** — Turn the sandbox into a complete game: a title screen, a day-by-day goal with gentle pressure from nightfall, a Rabbit Journal that rewards discovering behaviours (and teaches real rabbit facts), a guided first day, and sound.

**Context**
- `river-and-rocks` is built: field, river, stones, log, rocks, burrow (banks a carrot stash), weather, 4-minute dusk cycle, many rabbit interactions. Play starts straight into the field, is endless and silent.
- Nothing is at stake: carrots never expire, nothing ends, nothing is remembered between visits.

**Scope** — title screen, day loop with goal + "home by dark", end-of-day card with stars, Rabbit Journal (achievements + facts), first-day tutorial, synthesised sound + music, pause, saved progress.
**Out of scope** — online leaderboards, new creatures/enemies, purchases, new areas or maps.

**Flow**
1. Title: ink-drawn "Two Rabbits" lettering over the two rabbits napping by the burrow; **Play**, **Journal**, sound toggle. Tap Play → the rabbits wake.
2. Day 1 is guided: short ink speech-bubble prompts appear one at a time (move → sniff out a carrot → take it home → swap → call your partner → cross the stones) and each disappears once done.
3. Each day shows a goal: "Day 3 — bring home 10 carrots". A sun icon in the HUD slowly sinks.
4. At dusk, "Get home before dark!": the wash thickens and the view shrinks to an ink vignette around the rabbits; rain or a far-off river crossing adds risk.
5. Both rabbits in the burrow → the day ends: card with carrots banked, ★ goal met, ★ both home before dark, ★ the day's bonus (e.g. pull a giant carrot / leapfrog 3 times). Then they sleep and the next day dawns.
6. Caught out at full dark → the unbanked stash is lost ("the carrots rolled away in the dark") and the rabbits trudge home; no game over.
7. New behaviours seen for the first time pop a Journal stamp ("New page: Binky!") with a real rabbit fact; the Journal on the title screen shows found and unfound pages.

**Requirements**
1. Title screen: lettering, sleeping rabbits, Play / Journal / sound; Play shows "Continue day N" once there's a save.
2. Day loop reuses the dusk clock: day 0–150s, dusk 150–175s, dark at 175s; goal = 5 + 2×(day−1) banked carrots, capped at 21.
3. Night pressure: from dusk the screen vignettes down to ~45% visible radius; at full dark any unbanked stash is lost and both rabbits auto-walk home.
4. End-of-day card: carrots, up to 3 stars, best day, Next Day; days get harder (fewer carrots on the field, more rain).
5. A daily bonus objective drawn from: giant carrot, 3 leapfrogs, a boop, cross the river 3 times, snuggle nap, lookout spot.
6. Rabbit Journal: ~16 pages (binky, nose boop, grooming, flop, zoomies-leapfrog, thumping when nope, sniffing, burrow, shake-dry, snuggle, reunion, giant carrot, lookout, puddle splash, dandelion, river crossing). Each unlocks on first occurrence with a stamp toast and a 1–2 sentence true rabbit fact.
7. Tutorial: 6 sequential prompts on day 1 only; each completes on the real action; skippable.
8. Sound (WebAudio, no files): hop pats (big rabbit lower), munch crunch, binky chime, boop "pip", leap whoosh, splash, nope huff, banking jingle, rain and wind noise beds, soft generative pentatonic music that slows at dusk. Starts on first tap; mute toggle remembered.
9. Pause button: resume, sound, journal, quit to title.
10. Save: day, best score, stars, journal pages and mute in localStorage (wrapped in try/catch; the game works without it).
11. Still 60fps, still monochrome, still playable one-handed in portrait.

**Acceptance criteria**
- [x] Title shows; Play starts day 1 with the tutorial; reload shows "Continue day N" (R1, R10).
- [x] Goal text matches the formula; the sun sinks; dusk shows "Get home before dark!" (R2).
- [x] Vignette shrinks at dusk; at dark the stash is lost if not banked and the rabbits head home (R3).
- [x] Both home → card with correct stars; Next Day raises the goal (R4, R5).
- [x] Forcing each behaviour unlocks its Journal page once, with a toast and a fact (R6).
- [x] Tutorial steps advance on the real actions and can be skipped (R7).
- [x] Each listed sound plays on its event; mute silences everything and persists (R8).
- [x] Pause stops time; quit returns to title (R9).
- [x] No console errors with localStorage blocked; 60fps; monochrome (R10, R11).

**Constraints** — `index.html`, `game.js`, `README.md`; no libraries, no audio or image files.

**Open questions** — None.

**Tasks**
- [x] Game states (title / playing / paused / day-end) and save/load.
- [x] Title screen and pause menu.
- [x] Day loop, goal HUD, sun, dusk warning, vignette, dark rules, end-of-day card, scaling.
- [x] Daily bonus objectives.
- [x] Journal pages, unlock hooks, toasts, journal screen.
- [x] Tutorial prompts.
- [x] Sound engine and music.
- [x] README; verify; republish.

## Decisions
- Pressure → lose the unbanked stash at full dark (default).
- Day ends → only when both rabbits are home (default); before dusk only if the goal is met.
- Journal tone → gentle and factual (default).
- Once one rabbit is home and the goal is met (or it's dusk), the partner makes its own way home; the active rabbit stays yours to steer (found in testing).
- A rabbit sent to the burrow pops in as it hops over it rather than having to stop exactly on it (found in testing).
- Verified in headless Chromium with iPhone 13 emulation, not on a real device; sounds checked by event wiring, not by ear.
