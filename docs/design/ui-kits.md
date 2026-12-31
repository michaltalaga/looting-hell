# UI kits

Each warband's screens are made of its own materials: sheets to read, buttons and seals, such as Mad Meg's bone parchment held by rusted nails (the "nailed edict", Michal's pick of eight, 2026-12-25). Nobody draws them by hand: a factory makes them, and improving the look means improving one step of it.

- **A look of its own, in words.** The first kit was drawn in the concept art's style and recoloured to its palette, and Michal didn't like it: a comic's bright inks make bright frames. So a warband says in words what its UI is made of, and the concept art itself is never the reference.
- **Generic components, each warband's pieces.** The editor shows only each component's name and plain sketch; how each is made stays in code and its file, never on screen (Michal, 2026-12-18). Generate only writes files; Michal commits a kit when he likes it, so git keeps only the versions he chose (Michal, 2026-12-18).
- **Not right?** A made piece can be tried again with a note and a seed of its own; every version is kept in the user's cache, never committed (Michal, 2026-12-19).
- **Steps, not one AI picture.** AI draws the thing alone on a plain ground, which it does far better than filling in a guide; the rest is code. Each step leaves its picture so a bad result shows which step to fix.
- **Torn edges.** A piece's picture reaches a little past the edge of what wears it, so whatever cuts off what sticks out of it (a list that scrolls) needs that much room inside.

## Signs

A warband's numbers are told by signs of its own in place of words (Michal, 2026-12-28), so that a card is read at a glance; the word shows to whoever points at one.

- **The thing itself, as this band would make it.** For Mad Meg's mob that is a loose thing, stuffed and sewn from rags, with no patch or plate behind it. Swords, helmets, flags and stars were turned down as they could be any fantasy game's, and so were things only this band would understand (a pan, a cowbell): a sign has to explain itself.
- **His picks:** the letters XP for experience, the only one of letters; an arrow up for a fighter's level; a boot for Move; an anvil for Toughness, as armour or a shield would say defence; a heart for HP (the rules' wounds, a word he found unclear); a dagger for Fight, a bow for Shoot, a fist for Strength, drops of blood for Damage. An hourglass for action points is Claude's stand-in, which he let stay for now (2026-12-30).
- **As grim as the people beside them.** The first ones were too much like sweets, so they are filthy, faded and bloodstained now.
- **Pixel art** draws each sign anew by hand, never a painting made smaller. The drawings and their prompts are in `pipeline/sources/signs/`.

## Buttons

Buttons used to look as each screen had them: paper, red or black, whatever they did. Now a button's colour says what a click does, the same on every screen (Michal, 2026-12-26, his pick of three sets):

- **Yellow leads on**, to what the screen is for. One a screen, unless the screen offers equal choices, such as which warband to lead.
- **Blue makes or mends** (New game, Build, Upgrade, Hire, Heal, Save).
- **Red destroys**, and no other button is red: Delete, Tear down, Retreat.
- **Dark is all the rest**: back, cancel, details, skipping.

The words on a button always say what it does, so the colour is never the only sign (some players see no difference between red and brown). All four are one strip of the warband's material dyed by code, so the colours mean the same whatever the warband.

### Where buttons stand

They used to stand wherever a screen had room: far left, far right or in the middle. Michal picked one place for all of them, "always at the sides", for now (2026-12-27; bottom middle and a mix of both were the other two shown, https://claude.ai/artifact/8sYishF5Jpuu3nh1VHVDSf):

- **The way back is in the bottom left corner**, and after it whatever else there is.
- **The way on is in the bottom right corner**, the last thing there and the largest on the screen.
- **In a battle** the bottom right corner holds the action of the moment. Retreat stands alone at the top, so nobody ends a battle by a slip.
- **What belongs to one of several things** stays with it.
- **Nothing that is pressed repeatedly to hurry** (Skip) stands where the next screen's way on will be.

## Hover texts

Everything that shows as the mouse rests on something is on one small sheet of the game's own (Michal, 2026-12-28: "all hovers should be styled, not such browser-like ones"). The editor uses the same mechanism with a plain sheet. It has no numbers or buttons to go to: whatever a player must have read to decide is on the screen itself.

## The mouse cursor

The cursor is a piece of the kit as well: an ordinary arrow made of what the warband is made of, so nobody has to learn how to point with it. Mad Meg's is an old plank with a nail in it (Michal, 2026-12-27, "for now", his pick out of eleven arrows).

- **Over things in a mission it is a hand** (Michal, 2026-12-28: what one can do something with there should have another cursor), over what can be taken up, what the band came for, and doors. The way out and one's own fighters keep the arrow.
- **Over an enemy a click would attack it is a weapon** (Michal, 2026-12-28: so that he knows that he is aiming at somebody, and one for blows by hand, another for shots): a sword or a crosshair. Whoever is pointed at lights up in red themselves, so the weapon's edge is pale as bone.
- **Its size is the player's choice**, in the options.
- **At the window's edges the game draws it itself**, as a browser shows a page's cursor only while all of its picture is inside the window.
