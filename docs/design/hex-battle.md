# Hex battle: the turn-based board

Status: built 20 December 2026 as a prototype beside a real-time skirmish, which Michal had removed on 24 December 2026, being quite unlike the game's battles. Its numbers are placeholders.

Michal asked for a battle like XCOM or Jagged Alliance, but mostly melee, as in Mordheim 2015, on hexes. The camp stays the strategic layer: the muster's "Through the gate" opens it, and its report goes to the same aftermath as the quick simulated battle, which stays as the other button.

## A mission is fought here (Michal, 24 December 2026)

Starting a mission opens this battle as the trial battle has it, grimdark and laid out for a phone too, drawn in the look chosen for the whole game (`camps.md`). The band meets the mission's own guards, not a rival band, on one of the battlefields of hell that the mission names, and success pays the mission's prize in the aftermath, so nothing is paid here for each enemy felled.

- Guards are foes (`content/foes.json`): kinds of fighter nobody hires, each with its numbers, its gear and a dressed figure. A mission only says how many of which foe stand guard.
- A fighter type or a foe names the dressed figure it is drawn as (`assets.md`), so what the rules know of a fighter never depends on its model; a type without one is drawn from its look.
- The Landsknechts' figures, and all the foes' but the goat cantor's and the horned warden's, are put together from pieces made for Mad Meg's band: stand-ins, until they get pieces of their own.

## How it opens (Michal, 25 December 2026)

A battle opens as a film would: dark while the board loads, then the name of the place slams down over the whole field, seen from its side with the edge the band comes in at on the left, and the camera sweeps round and down to the band. It takes about seven seconds, and any click or key skips it, as Michal starts many battles to test. "Battle begins" waits for a fight to begin, and takes a moment only then, over the two through whom it began.

- The titles are written on parchments nailed up like edicts, in cold smoke and falling ash: grimdark in the way of Trench Crusade. Michal found the first ones, in the logo's molten gold among fire and embers, "more Diablo, power fantasy". They are the same for every battle, but for the place's name. The words are real text on empty parchments, in the font of all that is printed.
- The panels wait until it is over, and no click or key reaches the battle meanwhile. A player whose system asks for less motion gets the title and a cut instead of the flight.
- It is a part of the screen, not of the battle: no rule waits for it, and it rolls dice of its own. It announces its moments to a listener that the composition root gives it, so sounds go along with it without either knowing the other.

## How it ends (Michal, 25 December 2026)

A battle doesn't stop at its last blow. The camera closes in on the last fighter as it falls, from a side where nothing stands before them, and rests on them lying there, for he found the title came too suddenly. Only then does "Victory" slam down, or "Defeat" in a deeper dark, while the camera draws back over the whole field. The words of how it ended and the button that leaves come last; the field is the player's to look over meanwhile, and goes dark as they leave, so that whatever comes next can rise out of the dark.

- A click or a key goes on to the next part, but never cuts the fall short or passes the outcome: a player still clicking at the last blow misses nothing.
- When a side leaves the field nobody falls, so the title comes at once.
- It is made of the same splash as the opening, and announces its moments to a listener in the same way.

## The flow

A mission is a place the band breaks into, as in Jagged Alliance, UFO and XCOM, not one band marching against another (Michal, 26 December 2026, who agreed the whole plan: https://claude.ai/artifact/DnYrDUNigg6Xr3mWPEstWx). It is built in four steps, each to be played before the next: walking, meeting and fighting (built), sneaking, noise, goals.

1. **Walking freely.** The band comes in together at the south edge, set down by nobody, and walks about in real time, without hexes: moving ten fighters hex by hex before anybody is met would be a massacre (Michal). One click sends all who are picked; a click picks one, Shift adds one, and Shift with a drag draws a box round several. Time can be stopped to give orders. Everybody goes straight where the ground is open, round what stands there and never through anybody, and they stop on cells of their own.
2. **Guards** stand in groups of two or three near what they guard, away from the entrance, and don't know that anybody is there. They notice less than the band sees, and less still behind their backs.
3. **A fight begins** when a guard notices somebody, and that group begins; or when the player attacks, who strikes one blow first. Everybody stops and steps onto the nearest free hex, never through a wall, and nobody ends up beside an enemy they weren't beside already. The view goes to the two it began with. Only guards who know take part; the others stand where they are until they notice somebody too.
4. **It ends** once no guard who knows is left: the hexes go, and the band walks freely again, until all are felled.

In a fight:

1. **Alternating activations.** One fighter acts at a time, the sides taking turns; whoever noticed or was attacked begins, and the side that opens alternates each round. A fighter walks up to their Move in hexes and strikes one enemy, which ends their activation.
2. **Line of sight.** An enemy shows only while one of the player's fighters sees them: within sight range, and with no tall heavy cover (a rock, a house, of one to go into its walls and closed doors) in between. Unseen moves are skipped through quickly. Whoever is struck down still sees until something else happens, or whoever struck them would vanish in mid-blow; so once the last of the band has fallen, the enemies in sight stay to the end (Michal, 26 December 2026: they all vanished). Those nobody had in sight stay hidden even then.
3. The battle ends when a side has nobody standing, or when the player retreats.

Whose a fighter is, and whether they have acted this round, is seen by the light at their feet (Michal, 26 December 2026, choosing out of six ways: the coloured rings under fighters broke the immersion, and so would greying or darkening whoever has moved). The player's own stand in a soft yellow light, the enemy in a soft red one; it sinks low once somebody has acted, comes up again with the next round and goes out as they fall. While the band walks freely, those picked stand in the full light and the others in the low one, and a light lies where each is bound. It lies on the ground alone, so fighters keep their colours, and it is one light worked out in one place (`FootLights`) for 3D and pixel art, each of which only draws it. Nothing is drawn round the one chosen or acting: their hex is lit.

The band is always at hand as a list of small portraits, each fighter in the same place all battle long (Michal, 27 December 2026: small icons to click through quickly). A click picks one, Shift adds one, a double click takes the view to them; Tab picks the next and Shift+Tab the one before, in a fight passing over whoever has acted. Picked this way the view moves only if they stand near the picture's edge or past it, as in Baldur's Gate 3 and XCOM. A gold frame is on those picked, a portrait is dimmed once its fighter has acted and grey once they have fallen, and one line under the list names whoever is pointed at. The portraits are taken of the figure the look draws, so a pixel-art battle has pixel-art faces.

Whoever makes the game may end a battle as they like (Michal, 25 December 2026), to see what comes after without fighting for it: a wrench beside the band picks who wins, and for each fighter whether they stand, which injury they fall to or that the dice tell. The battle waits meanwhile, and it can be ended before any fight too. Everything after is what a battle that came out so would bring; the report only names the injuries that are settled, and the rules roll the rest.

The camera is moved as in the camp, with the same buttons (`camps.md`, "The player looks about freely"), but turns all the way round, as nothing on a battlefield has a bare back. Only the left button gives orders, so none is given by a press meant to turn the view.

Holding left Alt shows the ground: hexes free to walk on in green, closed ones in red, under the lights of the moment. A fighter's own hex stays unlit, and one where an unseen enemy stands shows as free, so the key gives nobody away. Alt is Michal's choice (25 December 2026); Tab is for the next fighter and M for a map (27 December 2026). The page keeps Alt, and Alt with the camera's keys, from the browser, whose menu, back and address bar they also are; Firefox may open its menu bar all the same.

## Pixel art (Michal, 22 December 2026: choosing the size)

The game's options switch, in the middle of a battle too, between ordinary 3D and pixel art with pixels 2 or 3 page pixels wide, for the whole game at once (`camps.md`). Michal picks the size by playing; the others then go, as 4 did first (27 December 2026). Changing the look keeps the camera (Michal, 23 December 2026: to compare them one to one): every look has the same limits of zoom and tilt. A mission's pixel art has perspective, as 3D and the camp have it; the trial battle's has none: there, the picture matches 3D's at its middle and drifts apart toward its edges.

- **Real 3D, drawn as pixels.** The board, scenery and fighters are the same models, seen by a camera with parallel rays that moves by whole art pixels, so still things keep their pixels while it pans. With perspective, which campaigns use, near things pass faster than far ones, so no such step holds them all, and the camera moves evenly. Each art pixel of a figure takes the commonest colour of the points in it, never a mix, then outlines, inner folds and shadows are added pixel by pixel. Ground and scenery take the mean of what lies in the art pixel instead: seen aslant, a road's joints are thinner than an art pixel, and by the commonest point they came and went, or jumped from row to row, with every step of the viewer (Michal, 2026-12-25). So the camera turns and zooms freely, and any prop of the editor's collection can stand on the board: its materials' names choose the pixel tiles it is painted with, or it brings a picture of its own. The content editor's pixel art is drawn by the same code, so a figure looks there as it does in battle.
- **Few colours, hard light.** Two or three tones a surface, shadows cool, rings of light round lamps and fires, each in its own colour, so a soul's fire lights the ground green. The sun stays where it is however the camera turns, and so do the shadows (Michal, 2026-12-26); before, it turned along, so as to light every view well, and now it is only placed well for the view a scene opens with. A shadow is drawn only where the ground it falls on is in sight. Everything lies on a slab of ground over a glowing pit; cells past the grid are darker and have no lines. Hell has grounds of its own: ash, brimstone with lava in its cracks, dark flagstones, ice and flesh.
- **Pixel fighters.** Each fighter type has a small model of its own (`models/pixel-fighters/`, a big head, flat colours, eyes put on whole pixels), and holds the parts its look names, drawn a little bigger. They are recoloured copies of two figures from the pixel fighter experiments, standing in until the fighter pipeline makes each its own; a type without one is drawn with its plain body.
- Cheap: 89 draw calls with a band of each side on the board.

## The trial battle (Michal, 23 December 2026: pixel art or ordinary 3D)

`/trial` is the same battle on a page of its own, apart from any campaign: ordinary places (cottages, a farm, a town street, a market square, a graveyard, woods, and open country, twice as large, for walking about and exploring before anybody gets in the way, which Michal asked for on 26 December 2026; its Place button, `?place=` in the address), ordinary 3D from the start, and two bands of figures sculpted in code. The first twelve are the content's dressed figures (`assets.md`), Mad Meg's band, the men and two skeletons, each as ordinary 3D and as pixel art made from it by script, so that switching the Look compares the two in the same battle from the same spot (Michal, 23 December 2026). All of them are also sculpted for pixel art from the start, since the script's came out muddy (Michal, 23 December 2026: pixel art needs models of its own); the pixel looks draw those, and "Pixel 3 old figures" keeps the script's beside them. The next two are hell's own (a flayer demon and a hellhound), in the same grim style and sculpted twice from the start, for ordinary 3D and for pixel art (Michal, 24 December 2026); they aren't dressed from the wardrobe, as they have no human body to dress. The other four, older and kept beside them to compare, fielded at 20 a side, Michal had made in another chat, three of them (the three-armed man, the dog and the worm) light and blocky for pixel art; those three were sculpted again for ordinary 3D, at about 8,000 triangles (Michal, 23 December 2026: he didn't want to judge 3D by figures made for pixels). The 3D look draws the new ones, with the game's own weapons in their hands, and the pixel looks the old ones. It is there to judge whether such figures are good enough to go back from pixel art to ordinary 3D, and whether they run smoothly: the frame rate shows, and a side can be 14 or 20. It is laid out for a phone too. Its figures' numbers are placeholders. In 3D its board is a slab cut out along its hexes over hell's smoke, the same cells and covers as the pixel looks' (Michal, 23 December 2026: it should look as theirs does). Its 3D fighters have a light of their own that follows the camera, and surroundings for metal to mirror, since the board's sun may stand behind them. Its Look button is its own, apart from the game's look, as there is more to compare here. Its pixel art has no perspective: each size was offered with it too, to compare (Michal, 23 December 2026), until he had that taken out (27 December 2026). With it, the pixels show just what 3D does, near things larger, but since things at different depths move by different shares of a pixel, about a tenth of the art pixels flicker at each step of a pan, against next to none (0.02%) without. In 3D its scenery is the grim one, made to go with the figures (`assets.md`, "Props"). Its places can be shown in two moods, changed in the middle of a battle (`?mood=`; remembered per browser): grimdark, which it opens in (dead grass, bloody mud, dusk, mist, the grim scenery in the pixel looks too), as they were too colourful for the figures, and bright, as they were, because details show better there (Michal, 24 December 2026: keep both). A mood is only a way to draw: the same board is given other ground and light, so the battle and the camera stay. Its places are its own content, apart from the game's terrains and so not in the editor. Missions are drawn in its looks since 24 December 2026; once Michal decides between them, the page goes.

## Boards from terrain types

A terrain type (content, edited in the editor) names a layout, which plans the board's shape and where the sides set up, and for each prop a count and a placement (scatter, rows, edges, clusters). Both are providers registered in the composition root. The board the generator makes carries its own geometric twin (obstacles with their footprint, height and cover), which the rules read; the view only draws it, from the pipeline's models where they exist and simple stand-ins where they don't.

Every board can be crossed (Michal, 24 December 2026, after he met one that couldn't: up to one board in five with a river had its only gap closed by a rock). What every board must keep is a list of requirements the generator asks before it puts each piece down, whatever the terrain asks for, and a piece that would break one isn't put there. The first is ways across: the board's west, middle and east each keep a way of their own from one side to the other, and no cell is walled in, so an enemy can always be reached. It counts them in the cells the battle is fought on.

What blocks fighters stands on whole hexes (Michal, 26 December 2026: things on the ground took up more than they looked like they should). It is turned along the hexes, in sixths of a turn, and moved from the spot rolled to where it fills the hexes it closes and leaves the others free: the middle of one, or evenly on two or three. A hex is closed when a fighter in its middle would stand in the thing itself, so a tree closes the hex of its trunk alone, and there is room to walk under the crown; small things of a group share a hex. What is low or gives way (reeds, bones, a snow drift, a bush) closes none and lies anywhere. The rules know what a thing stands on from its content, never from its model; `propsStandOnTheirHexes.test.ts` checks that the two agree, for every prop.

**A hex is 1.2 m across** (Michal, 27 December 2026; 1.65 m before, which nobody had chosen for a reason). He wanted fighters to stand closer. People in their clothes are 0.6 to 0.75 m wide, so two neighbours have about half a metre between them, a third doesn't fit in, and a weapon of 2 hexes reaches 2.4 m, as a halberd does. At 1 m two swings in three would go through the friend beside. Whatever is far away stayed as far in metres: fields are as large as they were, so Move, sight, how near guards notice and an arquebus's Range are more hexes. They are no longer on Warcry's scale, a hex for its inch: Move 4 there is 6 here.

**Three sizes, by mission** (Michal, 26 December 2026). In Warcry, Mordheim, Necromunda, Frostgrave and Trench Crusade an ordinary fighter crosses the table in 4 to 6 turns at full speed. A mission names its size (`fieldSizes.json`, in hexes); one that names none is fought on its battlefield's own ground, the small one: 36 m a side, 34 by 29 hexes, a cave 30 m. On a larger one the props' counts grow with the ground, so it is as full, but what a battlefield has one of stays the only one. Which mission got which size is Claude's call: the more guards, the larger. A fighter still walks once a turn, so today crossing takes 6, 7 and 9 turns; the sizes are meant for two actions a turn (3, 4 and 5), which Michal expects to come sooner or later.

## Houses to go into (Michal, 26 December 2026)

Not decoration but houses fighters enter: doors that open, some to be forced; windows to see out of, and later to shoot out of, without being seen; floors and a cellar; and one day walls that a bomb brings down, as in XCOM. He wants to judge it by playing, so it comes in steps: a house with a ground floor on the test map ("Open country", built 27 December 2026), then locked doors, noise and climbing in by a window, then floors, then breaking walls. What follows is Claude's design, not judged by him yet.

- **Walls stand between hexes, not on them.** A house is a prop whose walls are pieces of their own (whole wall, window, door), so each can have a state later, such as broken. A door or a window sits in the middle of the side that two hexes share (Michal: one drawn on a slanted step looked centred on nothing), which only two opposite walls of a house can offer, so the other two are whole. The generator turns and places a house so that this holds, and the house has at least two ways in.
- **A closed door that isn't locked is no obstacle.** Whoever's way leads through opens it as they come, the enemy too, at no cost in steps, and it stays open. Closed, it bars sight and blows. A click on a door sends the nearest of those picked to open or close it; in a fight only whoever is acting can, from right beside it.
- **A window is seen out of from anywhere inside, but in through only from right before it.** So whoever is in a house sees before they are seen.
- **What hides the inside goes.** The roof and the upper part of the walls come off while anybody the player sees stands inside, while left Alt is held and as the battle ends. A click on a roof means the ground under it, so a house is entered with one click on it.
- Enemies in a house nobody of the player's can look into stay hidden, and so does the inside: the roof tells nothing.

Whether a door is open is state of the battle, as wounds are, so going back in a battle closes it again.

## Drawing in 3D

Fighters are drawn as the performance budget asks: every body part and held part is one instanced mesh for all fighters, with only the clips a battle plays baked into a texture per body, so the graphics card animates them.

A walk follows the ground covered, not the clock (Michal, 25 December 2026: fighters slid): each body's stride is measured on its own model, so at any pace, in 3D and in pixel art alike, the foot it stands on stays put. A pace far from a model's own would make its legs race or crawl instead, so it walks at a brisk human pace, and a creature whose walk is all tiny steps goes into battle with its run, slowed, as its walk. `stepsHoldTheGround.test.ts` checks both for every figure, at every pace.

The player chooses the pace in the options (Michal, 25 December 2026): normal, fast or very fast. It is for both sides, may change in the middle of a walk, and touches nothing but the way fighters go: strikes take as long as ever. Fighters walk at the normal pace and run at the others. The animation library's run leaps so far that at these paces it would float, so theirs is a run of our own between its walk and its run (`pipeline/handling/jog.py`).

How the stage looks is made of providers, chosen in the composition root:

- **Scenery** (`SurfaceLook`): houses, walls, furniture and the ground are textured with plaster, stone, wood, roof tiles, cobbles and earth, drawn by code and baked once into PNG files (`npm run bake:textures`), kept small because players download them. It swaps the plain materials of the placeholder models by their names and maps each triangle onto its own plane, since those models carry no texture coordinates. Models with textures of their own keep them.
- **The ground** (`BoardGround`) and **the air over the board** (`BoardAtmosphere`): smoke, embers, fire on lamps and braziers whose lights flicker, and how the picture is graded. How dark and foggy a board is stays its terrain's mood, edited as content. Tests use still air.

## Strikes (Michal's stats spec, 2026-12-20)

A strike uses one of the fighter's weapons (gear items with a weapon profile; bare hands without one): the one that reaches the target and takes the most wounds on average, picked for the player for now. Range 1 strikes the next hex; a longer Range needs the target in sight. Each of the weapon's Attacks hits by its Strength against the defender's Toughness, and the same share of attacks for everyone is critical; a hit takes the weapon's Damage, a critical its Critical. The tag over each enemy the fighter may strike shows the chance each attack hits, and a line under the board says what the last strike's dice did. The formula's numbers are placeholders in the rules provider.

However a strike is animated, it lands on its target and never goes through it: a clip keeps the fighter on its spot, and the game steps it in or back by as much as the weapon's own model reaches in that clip. So a new weapon, body or clip needs no numbers of its own; `strikesLand.test.ts` checks every fighter, weapon and body in the content.

A strike's wounds are taken when its blow lands, a moment the rules set (`BLOW_LANDS_AFTER`). Every attack clip is played so that the weapon is at its furthest at that moment, however long the clip is.

A weapon may shoot (Michal, 27 December 2026: a bow and a crossbow, "so that I can see how the arrow flies", and an explosion from the arquebus). What it shoots is content (`shoots`), and the rules give each kind the moment it leaves the weapon and its speed, so a blow from afar lands later the further it goes; arrows and bolts fly far slower than real ones, or nobody would see them. The view does the rest from the models: the shot leaves the end of the weapon that points at the target, a gun's with fire and a cloud of smoke that drifts off, an arrow or a bolt off the string that has pulled the bow's limbs back. One that wounds is gone into whom it hit; one that misses springs off and stays lying by the target. A crossbow or a gun is loaded again right after, if its fighter has nothing else to do. It is only for show: loading costs nothing. The pale streak behind an arrow, that it takes a second longer to draw a bow than to pull a trigger, and that a miss always lies near the target are Claude's calls.

The board's view hears the battle's events beside its state, and shows a wound as blood thrown away from the striker, more of it the worse the wound, which stays on the ground for the rest of the battle; what has no blood (skeletons) sheds splinters of bone. Every look draws it its own way, pixel art in whole art pixels. It is only for show: no rule reads it, and a miss spills nothing.

Whoever is struck at turns to face the striker, and a blow that wounds shows at the moment it lands: it throws the wounded fighter back a step, folds it over and lets it up again (Michal, 25 December 2026), in every look. It is over before the computer's next fighter acts. A miss shows nothing yet, and a deadly blow goes straight to the fall.

Two who died on one spot lay in the same pose, one hidden in the other (Michal, 26 December 2026). So whoever can has four ways to fall, each onto another side of where they stood, and turns as they fall: each takes the way that lays them best clear of those who lie there already, of whoever struck them down and of what stands on the board. It is only for show. The battle says no more than who fell in which order, so that it lays them the same way when it is drawn anew.

## A battle told in events, and going back (Michal, 25 December 2026)

He wanted statistics of all that happens, and to rewind a battle, so a battle is told in events as the campaign is (`strategic-layer.md`, section 5), by the same chronicle: whatever changes the battle is an event that holds what came of every roll, and the events alone, played again from the start, make the same battle.

- **Going back** is offered to before each of the player's turns and to before the battle began, by the hourglass the camp has, and to the last turn once the battle is over, so a lost one or a retreat can be taken back. The dice go back too: the same moves meet the same luck, other moves other luck. The blood on the ground is wiped away.
- **On the computer that serves the game only**, as in the camp: to players it would be a way to undo every bad roll. Claude's call, open to Michal.
- **What was gone back from doesn't count.** A finished battle hands its events, as it went in the end, to the campaign with its report. A battle left halfway is not kept.
- Moves of the fighters on the screen, sounds and effects are not in the events: they follow from them.

## Melee depth (first try)

- **Zone of control:** walking into a hex next to a standing enemy ends the walk.
- **Flanking:** each other friend next to the defender adds to the strike.
- **Charge:** a strike after walking in the same activation adds to it.

Battle Brothers is the reference for more (free strikes on leaving, facing, reach weapons).

## What stays swappable

The grid is a `GridSpace` (hexes today; squares would be another provider), the turn rules and strike edges are `TacticalRules` and a list of `StrikeEdge` hooks, who stands where as the band comes in is an `OpeningPlan`, how a band goes about without cells is a `FreeWalk`, how fast moves play out is a `Playback`, and the computer is a `TacticalController`, all chosen in `composeTactics`. Buildings are freely modelled, and moved to where they fit the hexes ("Boards from terrain types").
