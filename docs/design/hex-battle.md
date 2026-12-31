# Hex battle: the turn-based board

Status: built 20 December 2026 as a prototype beside a real-time skirmish, which Michal had removed on 24 December 2026, being quite unlike the game's battles. Its numbers are placeholders.

Michal asked for a battle like XCOM or Jagged Alliance, but mostly melee, as in Mordheim 2015.

## A mission is fought here (Michal, 24 December 2026)

Starting a mission opens this battle, grimdark and laid out for a phone too, drawn in the look chosen for the whole game (`camps.md`). The band meets the mission's own guards (foes, `content/foes.json`: kinds of fighter nobody hires), not a rival band. Nothing is paid for each enemy felled: a band earns by what it carries out and by the gold promised for the mission's objective ([strategic-layer.md](strategic-layer.md), section 4).

- What the rules know of a fighter never depends on its model: a fighter type or foe names the dressed figure it is drawn as (`assets.md`).
- The Landsknechts' figures, and all the foes' but the goat cantor's and the horned warden's, are stand-ins put together from Mad Meg's pieces.

## How it opens (Michal, 25 December 2026)

A battle opens as a film would, over the whole field, then down to the band; any click or key skips it, as Michal starts many battles to test. Michal found the first titles, in the logo's molten gold among fire and embers, "more Diablo, power fantasy"; they are edicts nailed up in cold smoke and ash, grimdark in the way of Trench Crusade. "Battle begins" waits for a fight to begin and shows only then.

It is a part of the screen, not of the battle: no rule waits for it, and it rolls dice of its own.

## How it ends (Michal, 25 December 2026)

A battle isn't over with the last of the enemy: the field is the player's to walk about on until they press "Finish the mission" (Michal, 27 December 2026; "The flow").

A lost battle doesn't stop at its last blow: the camera closes in on the fall and rests, since Michal found the title came too suddenly, and only then does "Defeat" or "Victory" come. A click or a key never cuts the fall short or skips the outcome. It is made of the same splash as the opening.

## The flow

A mission is a place the band breaks into, as in Jagged Alliance, UFO and XCOM, not one band marching against another (Michal, 26 December 2026, who agreed the whole plan: https://claude.ai/artifact/DnYrDUNigg6Xr3mWPEstWx). Built in four steps, each played before the next: walking, meeting and fighting, sneaking, noise, goals (all built).

- **Walking freely**, in real time, without cells: moving ten fighters hex by hex before anybody is met would be a massacre (Michal). One click sends all who are picked; Shift with a drag draws a box, Ctrl+A picks all. A drag without Shift moves the view, so a note beside "14 picked" tells of the box (Michal, 27 December 2026, who had not found it).
- **The band stops at the first sight of each group**, and time stands still until the first order, as a walking band crossed the few steps between being in sight and being noticed before the player could think of an attack by surprise (Michal, 27 December 2026).
- **Sneaking.** Guards walk rounds and the ground they watch is tinted. It shows only for a guard pointed at and for all while left Alt is held (Michal, 28 December 2026: red all the time was more red than not). It is worked out by the very question the rules ask (`watchedGround`), so what is shown is what happens.
- **Noise.** Each weapon is heard so far away (its Noise in the editor); groups that hear come to look. A quiet band meets one group at a time, a loud one all of them.
- **A fight begins** when a guard notices somebody, or when the player attacks, who gets a free first blow or shot. It ends once no guard who knows is left, and the band walks freely again; Michal wanted that marked, but with no splash screen (27 December 2026).
- **Nobody of the enemy is left**: the mission doesn't end by itself, and a "Finish the mission" button does (Michal, 27 December 2026: "when I kill everybody, the mission shouldn't end by itself").

In a fight:

- **Alternating activations**, paid for with **action points** (Michal, 29 December 2026, in place of one walk and one strike, for two actions a turn as in Warcry): Move says how far one point takes a fighter, each weapon what a blow costs. Whoever has shot a crossbow or an arquebus has a button Load over their head, as Michal didn't find it on the button that ends the turn (31 December 2026).
- **Ordering ahead** (Michal, 27 December 2026): while somebody walks or the enemy acts, the player already orders what comes next. Orders are called off when something happens that the player couldn't have reckoned with.
- **Walking at the same time** only where nobody of the enemy can answer any more, never because none is *near*, as the player can't know that.
- **Nothing gives away an enemy nobody sees**: what is lit, offered and refused goes by those in sight alone.
- **Line of sight**: an enemy shows only while one of the player's fighters sees them. Whoever is struck down still sees until something else happens, so enemies in sight stay to the end after the last of the band falls (Michal, 26 December 2026: they all vanished).

**What the band came for** (step 4 of the plan; "a mission is won by what you came for, not by felling everybody"). A special mission has an objective, bringing something back or killing somebody (Michal, 28 December 2026), and its gold is paid only once it is met. The prize is carried on a fighter's back at two thirds of their pace, drops as they fall, and is never taken by guards. Where it lies, how it is shown and that felling everybody still wins are Claude's calls.

**What else there is to take** (Michal, 28 December 2026: a band is to earn by what it carries out, not by finishing). Things aren't lying about on a battlefield: they are in houses, with whoever lives there (`household` of the prop), a chest of gold only now and then; few battlefields have a house yet, so on a raid from the map of Hell things lie by the guards for now ([hell-map.md](hell-map.md)). Small things go in a backpack, "not in a pocket" (Michal, the same day); a large one takes both arms, and whoever has their arms full can't strike. What comes home from a lost or broken-off battle, the sizes and numbers are Claude's calls, open to Michal.

Light at fighters' feet (Michal, 26 December 2026, choosing out of six ways): the coloured rings under fighters broke the immersion, and so would greying whoever has moved. The player's own stand in a soft yellow light, the enemy in a soft red one, low once they have acted. Since the light alone didn't tell who is active (27 December 2026), their name tag is filled with colour and points at their head; the tag holds their action points as pips, by the figure and not among the portraits (Michal, 30 December 2026).

**Portraits** (Michal, 27 December 2026: all fighters as small icons to click through quickly; Baldur's Gate 3, XCOM 2, Jagged Alliance 3 and Wartales were looked at). A click picks, a double click goes there, Tab picks the next. The view goes to whoever has just shot and may go on, as they are often out of the picture that shows their target. The enemies in sight stand at the top right the same way (his request). Weapons on the portraits and larger heads (28 December 2026). A button or right click opens the camp's own card of a fighter over the board (27 December 2026).

**Letting go** of a fighter (Michal, 28 December 2026): Escape and the right click, as Baldur's Gate 3 and Wartales have them; a plain second click on a portrait keeps them, as no game was found that does otherwise. Whoever has walked or struck can't be let go of.

An admin may end a battle as they like (Michal, 25 December 2026), to see what comes after without fighting for it.

The camera moves as in the camp, with the same buttons, but turns all the way round. The wheel zooms, and with Ctrl it turns from floor to floor ("Houses to go into").

Left Alt, held, shows the ground guards watch and how far the weapons of those picked reach. Alt is Michal's choice (25 December 2026); Tab is for the next fighter and M is kept for a map (27 December 2026).

## Pixel art (Michal, 22 December 2026)

Battles are pixel art, with pixels 2 page pixels wide, as is the whole game (`camps.md`). Michal tried larger ones by playing and had them taken out: 4 (27 December 2026), then 3 (29 December 2026); ordinary 3D was hidden on 30 December (`.claude/rules/one-look.md`). A mission has perspective, as the camp does; the trial battle has none.

- **Real 3D, drawn as pixels**, so the camera turns and zooms freely and any prop can stand on the board. Each art pixel of a figure takes the commonest colour, but ground and scenery take the mean: seen aslant, a road's joints are thinner than an art pixel, and by the commonest point they flickered with every step of the viewer (Michal, 25 December 2026).
- **The sun stays where it is however the camera turns, and so do the shadows** (Michal, 26 December 2026: they moved with the camera). A shadow is drawn only where the ground it falls on is in sight.
- **Each place has colours of its own** (Michal, 31 December 2026: "every map must have its own colour motif"), laid over the finished picture, less so on fighters and at their feet. Lines drawn for the player are left out, as their colours say something. They are content, on the place's page.
- **Light, mist and sparks** (the same day, out of 27 effects tried: https://claude.ai/artifact/RqDs4kGRLeCg7xk4zo561L): sparks and smoke rise from what really burns; mist only where a place's content says so ("I wouldn't overdo it"); all drawn on the finished picture in steps, never smooth shades. Who is lit and what burns is decided apart from that (`.claude/rules/components.md`).
- Tried and left out: a fighter squashed by a blow (a cartoon), darker ground right under feet (hardly seen); soft shadows, mirrored light and depth of field, as smooth shades.

## The trial battle (Michal, 23 December 2026)

`/trial` is the same battle on a page of its own, apart from any campaign, in ordinary places and with figures sculpted in code, a frame rate shown and a map to walk about on ("Open country"; Michal, 26 December 2026). It was there to judge whether to go back from pixel art to ordinary 3D, which he decided against on 30 December 2026. It has no perspective: it was offered to compare, and Michal had it taken out (27 December 2026); with it about a tenth of the art pixels flicker at each step of a pan. Its places have a grimdark mood and a bright one, because details show better in the bright (Michal, 24 December 2026: keep both). Its figures' numbers and its places are its own, apart from the game's content. The address may ask for any fighter type to stand first (`?first=archer&fighters=1`), to try a weapon without playing a mission for it.

## Free movement (Michal, 28 December 2026)

Battles have no hexes: fighters go anywhere, as in Baldur's Gate and Jagged Alliance. The houses were awkward on hexes, so Michal had it tried on `/trial` first, and then put in place of hexes in all missions ("it is better"). Hexes can still be chosen in the options until he has played some missions without; then they go, with all that is only for them, and what this page still says of hexes is put into steps and metres. What follows is Claude's design, not judged by him yet.

- **Cells too small to notice** (30 cm), his own idea, in place of none at all: one more `GridSpace`, so turns, sight, doors, stairs, guards and the computer's play are the very same code as on hexes.
- **What shows where one can go**: a dim line round all the ground reachable and a blue one round what leaves enough points to attack still. One line for both had Michal take the yellow one, how far they shoot, for the ground to walk on and shoot from (30 December 2026).
- **How far weapons reach** (Michal, 29 December 2026, for shooters above all): a yellow line round all that whoever acts could strike or shoot at, by the very question the rules ask of an enemy there.
- **Things stand as they happen to**, houses too, from a plan (`pipeline/scenery/planned.py`) that makes both the model and what the rules know of the house.
- **Cover**, which Michal expects to come, has its place here: beside a thing, on the side away from whoever shoots.

## Boards from terrain types

A terrain type (content) names a layout and, for each prop, a count and a placement. Both are providers registered in the composition root. The board the generator makes carries its own geometric twin, which the rules read; the view only draws it.

Every board can be crossed (Michal, 24 December 2026, after he met one that couldn't: up to one board in five with a river had its only gap closed by a rock). The generator asks a list of requirements before it puts each piece down, and a piece that would break one isn't put there.

What blocks fighters stands on whole hexes (Michal, 26 December 2026: things on the ground took up more than they looked like they should). A tree closes the hex of its trunk alone, and what is low or gives way closes none. The rules know this from content, never from a model; `propsStandOnTheirHexes.test.ts` checks it.

**A hex is 1.2 m across** (Michal, 27 December 2026; 1.65 m before, which nobody had chosen for a reason): he wanted fighters to stand closer, and likes round numbers that halve well. Fields kept their size in metres.

**Three sizes, by mission** (Michal, 26 December 2026): the map was to be judged by how many turns an ordinary fighter takes to cross it, against Warcry (4 turns across), and ours was too small. Which mission got which size is Claude's call.

**Something of a battlefield may be the same every time** (Michal, 30 December 2026: the fight at the entrance to Hell needs "a sensible board", with some elements fixed). Such a terrain (`fixed`) names its landmarks, road and guards' posts; only small cover and the guards' ways are rolled. Only for free movement.

## Houses to go into (Michal, 26 December 2026)

Not decoration but houses fighters enter: doors that open, some to be forced; windows to see out of and later shoot out of unseen; floors and a cellar; and one day walls that a bomb brings down, as in XCOM. He wants to judge it by playing, so it comes in steps: built are a ground-floor house on the test map and a mission of its own ("Plunder the sunken farm"), then a taller one with upper floor and cellar (27 December 2026). Left: locked doors, climbing in by a window, breaking walls. What follows is Claude's design, not judged by him yet.

- **Walls stand between hexes, not on them.** A door or window sits in the middle of the side that two hexes share (Michal: one drawn on a slanted step looked centred on nothing).
- **A closed door that isn't locked is no obstacle**; closed, it bars sight and blows.
- **A window is seen out of from anywhere inside, but in through only from right before it**, so whoever is in a house sees before they are seen. An upper window is for looking down unseen.
- **What hides the inside goes**: a house opens by itself to the floor of whoever in sight is in it, so a roof never hides anybody the band sees.
- **Floors and stairs are hexes**: one can fight on stairs, so one fighter alone can hold them.
- **The computer's fighters come through one after another** (Michal, 31 December 2026: only one of those upstairs came down after him). Each used to go as far as the shortest way led as if alone, so they jammed doors and stairs for good. How long a way round they put up with (two turns) is Claude's call.
- **The player may take off more** (Michal, 27 December 2026: "lower the level of the camera"): buttons, Page Up and Page Down, and the wheel with Ctrl (28 December 2026: the floor buttons were "terribly annoying", and he moves the camera more often than he changes floors). Turned toward the player it goes up; XCOM 2 and Phoenix Point have it the other way round, and he chose this knowing it.

Whether a door is open is state of the battle, so going back in a battle closes it again.

## Drawing in 3D

Fighters are drawn as the performance budget asks: every body part is one instanced mesh for all fighters, with only the clips a battle plays baked into a texture per body.

A walk follows the ground covered, not the clock (Michal, 25 December 2026: fighters slid). A creature whose walk is all tiny steps goes into battle with its run, slowed, as its walk; `stepsHoldTheGround.test.ts` checks every figure at every pace.

The player chooses the pace in the options (Michal, 25 December 2026): normal, fast or very fast, for both sides, touching nothing but the way fighters go. The animation library's run leaps so far that at these paces it would float, so ours is between its walk and its run (`pipeline/handling/jog.py`).

Scenery textures are drawn by code and baked once (`npm run bake:textures`), kept small because players download them.

## Strikes

Settled anew by Michal on 30 December 2026, after a night of talking it through against ten other games: the classic numbers that Mordheim worked out, small ones that one can count with, and one blow at a time, since a computer needs no fistful of dice.

- **One roll says whether it hits**, by hand (Fight against Fight, so whoever fights well is also hard to hit) and from afar (Shoot and distance). Equals hit 7 times in 10.
- **A second says how much**, anywhere in the weapon's range (Michal: as in nearly all games of this kind). Armour comes off it and may make its wearer easier to hit.
- **HP are large beside a blow**: with few of them, the rule that 1 always gets through had made a quick knife the best weapon against armour.
- **Toughness takes nothing off a blow**, as HP does that work already: it is for getting over having been struck down.
- **The weapon is picked for the player**: whatever does the most on average.

Not talked over yet: a blow for whoever has points left as the enemy comes near. Criticals are left for last. All numbers are Claude's placeholders.

A strike lands on its target and never goes through it: the game steps the fighter in or back by as much as the weapon's own model reaches, so a new weapon, body or clip needs no numbers; `strikesLand.test.ts` checks it. Its wounds are taken at a moment the rules set (`BLOW_LANDS_AFTER`), and the clip is fitted to it.

A weapon may shoot (Michal, 27 December 2026: "so that I can see how the arrow flies", and an explosion from the arquebus). What it shoots is content (`shoots`); arrows fly far slower than real ones, or nobody would see them. Whoever shoots does so from where they stand, however near the target is (Michal, the same day). Speeds, the pale streak and that a miss lies near the target are Claude's calls.

Being hit (Michal, 25 December 2026): the animation library's own hit can't be seen from as high as a battle is looked at, so the project has its own. Whoever walks through wet blood leaves prints, and a blow that draws blood holds all of the battle still for a moment so that it has weight (Michal, 31 December 2026); both only for show.

Damage stands in a splash of blood beside whoever is hit, not at the bottom of the screen (Michal, 28 December 2026, who picked it out of eight: https://claude.ai/artifact/372Xj2sBAAszycxbsCu4UN).

Two who died on one spot lay in the same pose, one hidden in the other (Michal, 26 December 2026), so each takes the way of falling that lays them best clear. What a falling fighter holds comes to rest on the ground beside them (Michal, 27 December 2026: a bow in a lying hand stood in the ground). All only for show.

## Traits (Michal, 31 December 2026)

He wanted each weapon to do something of its own, a pan with its boing above all, and then people too, so that a thief is worth having. His thought, that traits belong more to people than to weapons, was worked out into this, to which he said go; he will want changes once he has played it.

- **What happens whoever swings it is the weapon's; what takes skill is the person's** and comes alive only with the right weapon. A weapon has one, a person one or two: this is to be no full RPG.
- **Plain recruits have only their weapon's** and learn one with a level; people with names have theirs from the start.
- **A plain click stays the plain blow.** A trait is asked for by a small button over the fighter's head.
- **Nobody is stunned twice in a row**, or a few pans would hold the largest devil for good.
- **The bell is a lure, not a taunt.** Michal turned a taunt down.
- **One mechanism**: an ability of the content may name a kind of trait (`rules/battle/traits/`); a step of a battle asks all kinds alike, and nothing that asks knows which there are.

All numbers, which weapon does what, the names and the sounds are Claude's, open to Michal.

## A battle told in events, and going back (Michal, 25 December 2026)

He wanted statistics of all that happens, and to rewind a battle, so a battle is told in events as the campaign is (`strategic-layer.md`, section 5): the events alone, played again from the start, make the same battle. Going back is for admins only, as in the camp, as to players it would be a way to undo every bad roll (Claude's call, open to Michal). A battle left halfway is not kept.

## Melee depth (first try)

Walking into a hex next to a standing enemy ends the walk, and each other friend next to whoever is struck at adds to the chance to hit by hand. Battle Brothers is the reference for more (free strikes on leaving, facing, reach weapons).

## What stays swappable

The grid is a `GridSpace` (hexes, or the small cells of free movement), and rules, turn order, goals, opening plan, free walking, playback and the computer are all providers chosen in `openTactics`. So two actions a turn in place of points, or a mission won in another way, is a new piece there and nothing else: `otherRules.test.ts` plays battles by such rules.
