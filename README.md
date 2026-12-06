# Two Rabbits Ink

Two silhouette rabbits hop through a black-ink grass field looking for carrots. No build step: open `index.html`, or serve the folder (`python3 -m http.server 8765`) and visit it on your phone.

## How to play
- **Swipe / drag** anywhere: the active rabbit hops that way while you hold. A quick flick sends it a short way.
- **Tap / click** a spot: the active rabbit hops there.
- **Swap button** (bottom right) or **Space**: switch rabbits. The big one makes long, slow hops; the little floppy-eared one makes quick, bouncy ones.
- **Tap the other rabbit** (or **C**): call it over.
- Desktop: **arrow keys / WASD** to move.

**Carrots** hide in the grass. When you're close, the rabbit's nose twitches faster and scent squiggles rise from the ground. Touch one with either rabbit to munch it for +1. Find carrots within 5 s of each other for a streak (×2, ×3, …).

**Giant carrot** (a pointer shows where): one rabbit can't budge it. Park one rabbit beside it, swap, bring the other: together they pull it out for +5.

**Rabbit life**
- Stop beside each other: they **boop** noses.
- Stay still together: the waiting rabbit **grooms** the other.
- Doze off near your partner and it hops over to **snuggle**.
- Hop clean over your partner: **leapfrog** +1.
- Munch a carrot right next to your partner and you **share** it (+1). From a bit further away, it catches the joy and leaps too.
- Spend a long time apart, then meet again: a happy **reunion**.

Files: `index.html` (page, HUD, swap button) and `game.js` (everything else, drawn procedurally on a canvas).
