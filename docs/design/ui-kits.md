# UI kits

Each warband's screens are made of its own materials: sheets to read, buttons and seals, such as Mad Meg's bone parchment held by rusted nails (the "nailed edict", Michal's pick of eight, 2026-12-25). Nobody draws them by hand: a factory makes them, and improving the look means improving one step of it.

- **A look of its own, in words.** The first kit was drawn in the concept art's style and recoloured to its palette, and Michal didn't like it: a comic's bright inks make bright frames. So a warband says in words what its UI is made of: its sheets, its buttons, its seal, and the mood they all share. One that says nothing gets plain materials in its concept art's style. The concept art itself is never the reference.
- **Generic components, each warband's pieces.** The game's interface needs a fixed set of generic, unstyled components (a card, a note, a button, a round token…), each made of one of those materials. They are added with the game code that uses them, so the editor shows only each one's name and plain sketch; how each is made (what the AI is told, its size, how it stretches) stays in code and its file, never on screen (Michal, 2026-12-18). Every warband gets its own piece of each, and its page shows its UI kit: what is made, missing or out of date, with one Generate. A new component shows as missing for every warband. Changing a warband's materials, a component or the steps only marks its pieces out of date: they are used as they are until made again. Generate only writes files; Michal commits a kit when he likes it, so git keeps only the versions he chose (Michal, 2026-12-18).
- **Not right?** A made piece can be tried again: a note on what to change goes into what AI is told, and each try gets a seed of its own, so four more tries come out differently. Every piece made is kept as a version in the user's cache, never committed, and any one is put back in use with a click; a note on the whole kit makes every piece again with it (Michal, 2026-12-19). The same works on every grid: where a note means nothing (kit fighters), a try only varies the cell.
- **Any size.** A piece is cut into nine parts whose corners stay and whose edges and middle stretch (CSS `border-image`), or scaled whole (tokens), or kept at its own size (cursors). Layout and sizes stay the same for every warband; only the look changes, so screens stay readable.
- **Torn edges.** A piece keeps the outline it was drawn with, and its picture reaches a little past the edge of what wears it, with its shadow painted in. Whatever cuts off what sticks out of it (a list that scrolls) needs that much room inside.
- **Steps, not one AI picture.** A piece is made by a list of steps, each leaving its picture so a bad result shows which step to fix. AI draws the thing alone on a plain ground, which it does far better than filling in a guide; the rest is code: cutting it out along its outline, fitting it to its size, dyeing it where its component names a colour, choosing the inks that can be read on it, its other looks (hover, pressed, disabled) and its shadow. Raising the recipe's number after changing a step marks every piece to be made again.
- **In the game.** Kits are bundled with the game. A screen never names a file: it wears the kit of the player's warband by the classes it shares with other screens (`.card`, `.button`, `.box`…), and a piece the kit lacks keeps the game's own look; only the buttons are never without a piece, as below. What is written on a piece takes the piece's two inks, so words stay readable on pale sheets and dark ones. A battle's boxes wear it too; there a warband without a kit wears the one the battle's titles were drawn with, so title and box always match.

## Signs

A warband's numbers are told by signs of its own in place of words (Michal, 2026-12-28), so that a card is read at a glance; the word shows to whoever points at one.

- **The thing itself, as this band would make it.** For Mad Meg's mob that is a loose thing, stuffed and sewn from rags, with no patch or plate behind it. Swords, helmets, flags and stars were turned down as they could be any fantasy game's, and so were things only this band would understand (a pan, a cowbell): a sign has to explain itself, so it is the one everybody knows, made their way.
- **His picks:** the letters XP for experience, the only one of letters; an arrow up for a fighter's level; a boot for Move; an anvil for Toughness, as armour or a shield would say defence; a heart for HP (the rules' wounds, a word he found unclear); a dagger for Fight, a bow for Shoot, a fist for Strength, drops of blood for Damage. An hourglass for action points is Claude's stand-in, which he let stay for now (2026-12-30). A building has a house for each level it can reach, those yet to come greyed out.
- **As grim as the people beside them.** The first ones were too much like sweets for the figures in 3D, so they are filthy, faded and bloodstained now.
- **Drawn twice.** In pixel art a sign is drawn anew, by hand, 13 pixels square, never a painting made smaller. The drawings and their prompts are in `pipeline/sources/signs/`. A warband without signs keeps the words.

## Buttons

Buttons used to look as each screen had them: paper, red or black, whatever they did. Now a button's colour says what a click does, the same on every screen (Michal, 2026-12-26, his pick of three sets):

- **Yellow leads on**, to what the screen is for (Continue, Take it, Through the gate, End activation). It is the largest and brightest, and one a screen, unless the screen offers equal choices, such as which warband to lead.
- **Blue makes or mends** (New game, Build, Upgrade, Hire, Heal, Save).
- **Red destroys**, and no other button is red: Delete, Tear down, Retreat.
- **Dark is all the rest**: back, cancel, details, skipping.

The words on a button always say what it does, so the colour is never the only sign (some players see no difference between red and brown). One that can't be pressed keeps its colour, faded, as what it would do is still worth knowing. What is clicked in the world (a parchment, a fighter), switches and an admin's tools aren't such buttons and keep looks of their own.

All four are one strip of the warband's material, drawn by AI once and dyed by code, so they differ in nothing but the colour, and the colours mean the same whatever the warband: they belong to the components, not to a warband's words. A warband without a kit, and the pages before any warband is chosen, wear the strips of the kit the battle's titles were drawn with, so no screen is left with buttons of another kind.

### Where buttons stand

They used to stand wherever a screen had room: far left, far right or in the middle. Michal picked one place for all of them, "always at the sides", for now (2026-12-27; bottom middle and a mix of both were the other two shown, https://claude.ai/artifact/8sYishF5Jpuu3nh1VHVDSf):

- **The way back is in the bottom left corner** of the window, and after it whatever else there is, such as details or a tool to read by.
- **The way on is in the bottom right corner**, the last thing there and the largest on the screen; a shorter way to the same place (Quick battle) stands before it.
- **In a battle** the bottom right corner holds the action of the moment: End activation, or Pause while the band walks freely. Retreat stands alone at the top, so nobody ends a battle by a slip. On a phone the band's portraits have the foot of the screen, and the button stands on them.
- **What belongs to one of several things** stays with it (Continue under its band, Take it on its parchment), and so does the button of a box that asks for nothing else (Count the losses). Cards keep the same order along their own foot: back at the left, on at the right.
- **Nothing that is pressed repeatedly to hurry** (Skip) stands where the next screen's way on will be: after a battle Skip and the two speeds are at the left, and what is to be done is told in the middle, without a button.

One component lays them out (`presentation/ui/parts/ways.ts`), and every screen that is checked for its size is checked for this too (`tests/e2e/buttonPlaces.ts`).

## Hover texts

Everything that shows as the mouse rests on something is on one small sheet of the game's own (Michal, 2026-12-28: "all hovers should be styled, not such browser-like ones"). It is the warband's own note, held over a fire until nearly black: the same nails and torn edges as the cards, but pale words on dark, so it stands out from the parchment it mostly lies on and is read over the picture as well. In pixel art it is pixel art, and before a warband is chosen a plain dark sheet.

- **It stands over what it tells of**, or under it where there is no room, and never leaves the window. On something as large as a 3D view it is by the mouse.
- **It comes after a third of a second**, at once for whoever goes on along a row of signs, and stays silent after a press, as that one has read enough.
- **It has no numbers or buttons to go to**: whatever a player must have read to decide is on the screen itself.

The names over people, buildings and things pointed at in a 3D scene are another thing, plates of that scene. The editor uses the same mechanism with a plain sheet.

## The mouse cursor

The cursor is a piece of the kit as well: an ordinary arrow made of what the warband is made of, so nobody has to learn how to point with it. Mad Meg's is an old plank with a nail in it (Michal, 2026-12-27, "for now", his pick out of eleven arrows). A warband without one, and the pages that are no warband's, wear hers.

- **Its edge says what can be clicked**: dark usually, glowing gold over whatever a click does something to, as things light up in gold in the camp. A field to type in keeps the browser's own sign.
- **Over things in a mission it is a hand** (Michal, 2026-12-28: what one can do something with there should have another cursor), sawn out of the same plank and always with the gold edge: over what can be taken up, what the band came for, and doors, by their signs as well. The way out and one's own fighters keep the arrow, as neither is a thing one lays hands on.
- **Over an enemy a click would attack it is a weapon** (Michal, 2026-12-28: so that he knows that he is aiming at somebody, and one for blows by hand, another for shots): a sword or a crosshair, of the same plank, its edge pale as bone. Whoever is pointed at lights up in red themselves, and a red edge was lost on them. It is the weapon that very click would use. Where a click attacks nobody, as with nobody picked or an enemy out of reach in a fight, it stays an arrow.
- **Its size is the player's choice**, in the options, as screens and eyes differ.
- **In pixel art it is drawn anew by hand**, never the painted one made smaller, and every size on offer gives each art pixel a whole number of the screen's.
- **At the window's edges the game draws it itself**, on the page: a browser shows a page's cursor only while all of its picture is inside the window, and would change it for the system's arrow there.
