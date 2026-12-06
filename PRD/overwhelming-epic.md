# PRD: Overwhelming Epic

**Goal** — Keep the gentle ink-pen heart, but make every day feel like a small legend: danger from the sky, explosive joy, a boss root to pull, falling stars, and a growing family of baby rabbits trailing behind you.

**Context**
- `days-and-journal` is built: title, day loop with goal and nightfall, stars, 16-page journal, tutorial, WebAudio sound, pause, save.
- Days feel samey once learned; nothing threatens you during the day; success has no lasting visible reward in the field.

**Scope** — game feel (shake, slow-mo, zoom punch, day title cards), Binky Frenzy, the Hawk, shooting stars, the Great Turnip boss, kits (baby rabbits), 4 new journal pages, sound for all of it.
**Out of scope** — new maps, combat, rabbits dying or game over, colour, butterflies.

**Flow**
1. Each day opens on a brush-stroke title card: "Day 4" with a subtitle that promises the day's drama ("The Great Turnip stirs…", "A hawk circles…").
2. Carrots found quickly build a streak; the third in a row triggers **BINKY FRENZY**: the camera punches in, ink speed lines frame the screen, carrots erupt from the ground around the rabbit, the rabbits hop faster, every carrot is worth double, the music races. 9 seconds.
3. From day 2, **the Hawk**: a screech, both rabbits thump ("!"), and a huge winged ink shadow sweeps in. Hide in tall grass, tuck against a boulder, pop into the burrow, or **freeze** (stop moving). Caught in the open → a tumble and half the stash scatters on the ground (pick it back up). Dodge → slow-mo "Close call! +3".
4. At dusk, **shooting stars** streak down and land near the rabbits as star-carrots worth 3: a reason to stay out just a bit too long.
5. Every third day the **Great Turnip** heaves up out of the field. Bring both rabbits to it and they grip on; then **tap tap tap** to heave while the screen shakes; it bursts free in slow motion and showers a fountain of carrots.
6. End a day with 2+ stars and a **kit** is born. Kits follow you in a wobbly conga line, binky when you binky, nap in a heap on the title screen, and each one adds +1 to every carrot haul you bank. Up to 8.

**Requirements**
1. Juice: trauma-based screen shake, short slow-mo (time scale ≈0.3) for big moments, camera zoom punches (≤1.1×), big ink splat bursts; taps still map to the right world point.
2. Day title card on each new day (CSS overlay, ~2.4s, doesn't block input).
3. Frenzy: triggers on a 3-carrot streak (each within 5s); 9s; 6 revealed carrots burst out within 90–200px of the active rabbit (walkable, not in rocks); hop speed ×1.3; carrot points ×2; speed-line frame; faster music; banner "BINKY FRENZY!"; leftover frenzy carrots vanish at the end.
4. Hawk: from day 2, every 40–65s while it's light; 2.6s warning (screech, both rabbits thump with "!", growing shadow at the screen edge) then a 1.3s sweep of a 70px-radius shadow through where the active rabbit was at the end of the warning. A rabbit under the sweep is safe if in the burrow, in a tall-grass patch, within 26px of a boulder's edge, or has not moved for 0.6s; otherwise it tumbles and floor(stash/2) carrots scatter as revealed carrots nearby. Dodges award +3 with slow-mo.
5. Shooting stars: after dusk starts, every 2.5–4.5s, a streak lands 80–240px from the active rabbit on walkable ground as a star-carrot (3 to stash, sparkle outline); max 4 on the field; gone at the day's end.
6. Great Turnip: on days divisible by 3, appears 12s in (pointer shows it). When both rabbits tug, taps pump it (+7% each) against decay; it can't be pulled by standing still. On success: slow-mo, big shake, 12 carrots fountain out revealed, +15 points, counts as the giant for the bonus.
7. Kits: born at day end with ≥2 stars (max 8, saved). They follow the active rabbit's trail (so they cross stones and logs with it), bob-hop, binky in a ripple after the parent's binky, freeze when the hawk comes, and disappear into the burrow with the parents. Banking adds +kits points. Day-end card announces births.
8. Journal adds: Thump, Freeze, Kits, Popcorning (frenzy), for 20 pages.
9. Sounds: frenzy fanfare + fast music, hawk screech + thump, dodge whoosh, star twinkle, turnip rumble and pop, kit squeak.
10. Still 60fps, monochrome, one-handed portrait.

**Acceptance criteria**
- [x] Day card shows each day with the right subtitle (R2).
- [x] 3 quick carrots start a frenzy: 6 carrots appear, double points, banner, it ends after 9s (R3).
- [x] Forced hawk: a frozen rabbit is safe and gets +3; a moving rabbit in the open tumbles and drops half its stash as carrots (R4).
- [x] Forced dusk: star-carrots land near the rabbit and give 3 (R5).
- [x] Day 3: turnip appears; both tugging + taps pull it; carrots fountain out (R6).
- [x] 2-star day adds a kit that follows the rabbit, persists after reload (R7).
- [x] New journal pages unlock (R8); sounds fire on their events (R9).
- [x] No console errors; ~60fps with 8 kits during a frenzy; monochrome (R1, R10).

**Constraints** — `index.html`, `game.js`, `README.md`; no libraries, image or audio files.

**Open questions** — None (user: "use your imagination").

## Decisions
- Kits follow the big rabbit's trail (their mother) whichever rabbit you control, so they cross stones and the log where she did.
- The turnip can be pumped by tapping anywhere while both rabbits grip it; taps then don't move the rabbit.
- Verified in headless Chromium with iPhone 13 emulation, not on a real device; sounds checked by event wiring, not by ear.

**Tasks**
- [x] Juice layer: shake, slow-mo, zoom, splats, day card.
- [x] Frenzy.
- [x] Hawk.
- [x] Shooting stars.
- [x] Great Turnip.
- [x] Kits + save.
- [x] Journal pages, sounds, README; verify; push.
