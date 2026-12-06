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

**The river** winds through the field. Rabbits won't swim: tap a stepping stone to leap onto it, then the next, then the far bank. Swiping towards a stone in reach leaps too, and tapping anywhere across the river makes the rabbit find its own way over. There's also a fallen log to walk across.

**The land**
- Boulders: hop around them.
- Flat lookout rocks: stand on one to spot carrots twice as far away.
- The burrow: every carrot you eat is one "to take home". Stop on the burrow to pop inside and bank them as points; move to pop back out. Both rabbits home together gets hearts.
- Dandelion clocks burst into seeds when you hop through them.

**Weather and time**
- Wind gusts blow the ears about.
- Rain showers bring puddles that splash, and the rabbits shake themselves dry afterwards.
- Every few minutes dusk falls in an ink wash, and the rabbits get sleepy and snuggle sooner.

**Rabbit life**
- Stop beside each other: they **boop** noses.
- Stay still together: the waiting rabbit **grooms** the other.
- Doze off near your partner and it hops over to **snuggle**.
- Hop clean over your partner: **leapfrog** +1.
- Munch a carrot right next to your partner and you **share** it (+1). From a bit further away, it catches the joy and leaps too.
- Spend a long time apart, then meet again: a happy **reunion**.

Files: `index.html` (page, HUD, swap button) and `game.js` (everything else, drawn procedurally on a canvas).
