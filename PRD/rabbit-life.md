# PRD: Rabbit Life — cuteness and a reason to swap

**Goal** — Turn the working prototype into a small, polished game where both rabbits feel alive and swapping between them is the heart of the fun.

**Context**
- `two-rabbits-ink` is built: ink field, two silhouette rabbits (big + small floppy-eared), swipe/tap/keys, swap, 6 hidden carrots, endless score.
- Rabbits only hop, twitch and nibble; swapping has no purpose beyond covering ground; carrots are found by stumbling on them.

**Scope** — rabbit personality and expressions; many rabbit-to-rabbit interactions; sniffing; a two-rabbit giant carrot; grass/dust juice.
**Out of scope** — butterflies or other creatures (user: none), sound (user: not yet), new colours, levels/menus, online scores.

**Flow**
1. The two rabbits wake in the field: a stretch, a yawn, a shake of the ears.
2. You hop around. The active rabbit's nose twitches faster and ink "scent" squiggles drift from the ground as it nears a hidden carrot.
3. Find one: the rabbit munches it (cheeks puff, crumbs fly), then does a happy twisting leap (a "binky").
4. A giant carrot appears now and then, too deep for one rabbit. Bring one rabbit beside it, swap, bring the other: both tug, it pops out for +5.
5. Leave a rabbit idle and it watches the other one, grooms its face, and eventually flops over to nap with tiny "z"s.
6. Hop the two rabbits together and they bump noses; a heart rises. Stay still beside each other and the waiting one grooms the other; stay longer and they nap snuggled up.
7. Tap the other rabbit to call it over; hop clean over it for a leapfrog; find a carrot next to each other and they share it.

**Requirements**
1. Personality: the big rabbit makes slower, longer hops (2.2/s); the small one makes quicker, shorter, bouncier hops (3.2/s).
2. Face: random blinks (2–6s); the eye tracks a point of interest (the other rabbit, a sniffed carrot, a tap spot).
3. Idle ladder for any still rabbit: 0–4s twitch/nibble → 4s groom (paws over face) → 10s flop on its side asleep with drifting "z"s; any input or swap wakes it with an ear-perk.
4. Swap feel: the newly active rabbit perks up, does a small hop and turns towards the camera; the other turns its head to watch it.
5. Sniffing: within 220px of a hidden carrot the active rabbit's nose-twitch rate and scent squiggles scale with closeness (warmer/colder).
6. Collecting: 0.5s munch (puffed cheeks, crumb dots) then a binky (mid-air twist + double ear flap); +1.
7. Streak: carrots collected within 5s of each other show ×2, ×3… on the "+" popup and score that many points.
8. Giant carrot: at most one at a time, roughly every 45s; needs both rabbits within 40px of it at once; both tug for 1s, then +5 with a bigger ink burst.
9. Interactions (each logged to `game.log`): **boop** — both stopped and touching → face each other, noses touch, heart (5s cooldown); **groom** — both still 2.5s → the waiting rabbit grooms the active one's head for 3s (eyes closed, hearts; 12s cooldown); **snuggle** — active falls asleep, partner within 220px hops over and naps against it, occasional shared heart, both wake together; **leapfrog** — active hops over the partner mid-air → partner ducks, +1; **share** — collect with partner within 110px → both munch, +1 bonus; partner within 240px catches the joy and binkies too; **call** — tap the other rabbit (or C) → it perks up, hops to you and boops; **reunion** — apart >600px for 12s then together → both binky + hearts.
10. Juice: landings puff ink dust; landing in tall grass flicks up swaying blades; score pulses.
11. Still 60fps on a mid-range phone; everything still black ink on paper.

**Acceptance criteria**
- [x] Measured hop rates match R1 (±10%); blinks occur; eye points at the target in R2.
- [x] An idle rabbit shows groom by 4s and sleep by 10s; input wakes it (R3).
- [x] Swap triggers the perk-up hop; the inactive rabbit's head faces the active one (R4).
- [x] Twitch rate rises as the distance to a carrot falls; nothing shows beyond 220px (R5).
- [x] Collect plays munch then binky; score +1 (R6). Two carrots within 5s → ×2 (R7).
- [x] Giant carrot: one rabbit alone never pulls it; both together → +5 (R8).
- [x] Boop, groom, snuggle, leapfrog, share/catch-joy, call and reunion each trigger under their condition (R9).
- [x] Dust on landing; blades in tall grass (R10).
- [x] No console errors; 60fps in emulation; canvas pixel check is still monochrome (R11).

**Constraints** — `index.html`, `game.js`, `README.md` only; no libraries, no image or audio files; all drawn in code.

**Open questions** — None.

**Tasks**
- [x] Rabbit refactor: per-rabbit personality params, a state machine (move/idle/groom/sleep/munch/binky/tug), a face (blink, eye target).
- [x] Swap perk-up, watching, and the interactions in R9.
- [x] Sniffing: scent squiggles and twitch scaling.
- [x] Munch + binky + streak popups.
- [x] Giant carrot spawn, two-rabbit tug, +5 burst.
- [x] Landing dust, grass flicks.
- [x] README how-to-play update; verify acceptance criteria (headless Chromium, iPhone 13 emulation; not on a real device); republish the artifact.

## Decisions
- Waiting rabbit naps only after 20s with you >300px away, and wakes when you come back (found in testing: otherwise it slept through every interaction).
- Butterflies → none (user).
- Sound → not yet (user).
- More rabbit interactions like the boop → groom, snuggle, leapfrog, share, call, reunion (user ask; specifics mine).
- Game length → endless, as in two-rabbits-ink (default).
