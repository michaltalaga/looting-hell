# Strategic layer: design notes

Status: sections 1 to 3 are the brainstorm of 14 December 2026, before anything was built; most of 3 is in the game since, some of it otherwise. Sections 4 and 5 say what was decided later and is in the game. How abilities enter a battle, and how the battlefield's geometry stays abstract, is in [battle-extension-points.md](battle-extension-points.md). The first theme, looting Hell, is in [setting-looting-hell.md](setting-looting-hell.md).

This note separates three kinds of content. **Decisions** were made by the project owner. **Proposed design** is a suggestion that hasn't been confirmed. **Deferred** collects ideas for later that nobody has decided on.

## 1. Big picture

Looting Hell is two games joined by a narrow interface. The **tactical game** is live battles between two players in 3D. The **strategic game** is everything that happens between and around those battles.

**Battle-first.** A battle has value on its own. Picture many game stores, each with people playing games that have nothing to do with each other. If someone collects all the results, they can drive a campaign, but nobody has to. In the same way, the strategic layer *consumes* battle results and never *schedules* battles. So problems that come from scheduling, such as an opponent not showing up, aren't strategic-layer problems.

The game has three layers, built in this order:

1. **Battle.** Being built in a separate session.
2. **Between fights.** Warband management. This is the minimum viable product of the strategic side and is built in isolation.
3. **Shared city.** Collects battle results from all players. Comes later and isn't decided yet.

## 2. Decisions

- **Battle-first**, as described above.
- **MVP is warband management between fights.** A player has a treasury and a home with improvements, and maintains and upgrades them. The improvements give benefits in the tactical game. In the fantasy theme the home is a camp, with a tavern and other buildings.
- **Built without the shared city.** The city doesn't need to be decided now.
- **Themes are pluggable.** No concrete buildings are fixed. A theme is a provider. Examples include a fantasy camp with buildings, a theme with no buildings but blessings from a god, and a sci-fi spaceship with upgrade modules.
- **Themes may change the shape of the home**, not only its content.

## 3. Proposed design: between fights

### 3.1 The loop

```
battle report ─► post-battle sequence ─► home phase ─► muster ─► battle-ready roster ─► battle ─► …
                 (injuries, experience,   (upkeep, heal,
                  loot, underdog bonus)    hire, upgrade)
```

### 3.2 Two contracts with the battle

These two data shapes are the whole interface between the tactical game and the strategic game.

**Battle-ready roster** goes into the battle:
- the fighters taking part, with final stats, equipment and skills, and every plain change from the home already applied;
- one list of ability references, each a stable name, its parameters and its scope. The list gathers abilities from every source, including the warband type, fighters, equipment and home improvements. See battle-extension-points.md, 3.4.

The battle never sees the home, its improvements, the theme's currency or the theme's names for things. It can't tell a blessing from the camp apart from an ability of the warband's own.

**Battle report** comes out of the battle:
- the participants, meaning players, warbands and fighters;
- a location tag for the battlefield, unused until the city exists;
- the outcome;
- for each fighter, whether it was taken out and how;
- each fighter's actions that earn experience, such as taking out enemies or holding objectives;
- the loot carried off;
- every ability that took effect;
- the damage done to the battlefield, for the city later.

The report must be complete enough that a city built later could be rebuilt by replaying old reports. The battle session needs to know about this contract so the engine produces a report at the end of every game.

### 3.3 Five pieces, each behind an interface

| Piece | Responsibility |
|---|---|
| **Warband roster** | Fighters, equipment, skills, injuries and experience. Each warband type is a provider. |
| **Home** | Improvements, their levels, costs, upkeep and constraints. Answers questions like "can I add this?", "what does it cost?" and "what do I give up for it?". |
| **Treasury** | Balances of the theme's currencies. |
| **Post-battle sequence** | Turns a battle report into injuries, experience, loot and the underdog bonus. This is a ruleset provider. |
| **Muster** | Chooses who fights, applies the home's plain changes and adds its abilities to the warband's ability list, producing the battle-ready roster. |

All five run headless, with no dependency on any UI. The camp screen is a separate presentation provider.

### 3.4 Themes: shape, effects, skin

A theme supplies three separate things.

**Shape.** Every theme has a *home* that holds *improvements*. Each improvement has a cost to acquire, an optional upkeep, levels, effects and constraints. There are three general kinds of constraint:
- **prerequisites**, where one improvement needs another first;
- **exclusive groups**, where choosing one rules out the others, for example a single patron god;
- **capacity**, a budget of slots or power that improvements use up.

The default home rules provider is **driven by data**: a theme describes its home and needs no code. A theme whose shape that description can't express brings its own home rules provider. Nothing else changes.

| Theme | Home | Improvements | Currency | Typical shape |
|---|---|---|---|---|
| Looting Hell, mortal warbands | Camp at the Hellmouth | Buildings | Gold | Open-ended, with prerequisites |
| Divine | Devotion | Blessings | Favour | Exclusive patron, then a tree |
| Sci-fi | Ship | Modules | Credits | Limited slots or power budget |

**Effects.** An improvement affects the battle in one of two theme-neutral ways, and both reach the battle only through the battle-ready roster:
- **a plain roster change**, applied at muster: a stat, an equipment grant, or an extra or cheaper recruit. The battle just sees the changed roster.
- **an ability reference**, for anything that acts during the battle, such as an extra die, a reroll or a deployment option. It enters the battle through the extension points in battle-extension-points.md, alongside the warband's own abilities.

A forge, a blessing and a weapons bay can all produce the same effect.

**Skin.** Names, icons, descriptions and art.

### 3.5 Rules that are providers

- **Upkeep timing.** The default is to charge upkeep for each battle the warband plays, not for each real day. That way a player who plays once a week isn't punished for being away, and a daily player pulls ahead only by playing more. The timing is a rule, so it can be swapped.
- **Underdog bonus.** Applied in the post-battle sequence. The weaker warband gets bigger rewards.

### 3.6 Build and test approach

- **Testable before the battle engine exists.** Feed the between-fights layer fake battle reports.
- **Economy simulation.** Run warbands through hundreds of simulated battles, with some playing daily and some weekly. Check that gold doesn't pile up, that upkeep isn't crushing, that an unlucky warband can recover, and that the underdog bonus closes gaps. Built since: [balance.md](balance.md).
- **One real theme first:** looting Hell (setting-looting-hell.md).
- **One tiny test theme**, the divine theme with about five blessings and an exclusive patron. Its only job is to prove that the shared code holds no fantasy assumptions.

### 3.7 First implementation

The MVP of this design is in `game/`. Two open questions have provisional answers there, each a provider that can be swapped: unpaid upkeep lowers the most expensive improvement until the rest can be paid, and each theme has one currency.

### 3.8 Deferred: the shared city

These are ideas from the brainstorm, not decisions.

- **The city collects results.** Districts track how ruined they are, how much loot is left and how dangerous they are. A game master keeps the city somewhere between fully recovered and ruined beyond repair.
- **Districts as stores.** A player goes to a district to look for a fight there, and that choice is the strategic move. The game master draws players to places with events, such as a vault opening, instead of assigning fights.
- **Powers.** A few powers in the city that warbands swear to. Each win tips a district towards the winner's side, so even one battle a week counts for something bigger. Still open: powers, or every warband for itself.
- **Chronicle.** A short news sheet written from the battle reports every few days, possibly by a language model.
- **Fighting the city.** A computer-run opponent for when no human opponent is around. It still produces a battle report.
- **The campaign is one consumer of battle reports.** Playing with no campaign means plugging in a consumer that does nothing. Several cities, or a private city for a group of friends, could run from the same battles.

### 3.9 Questions open then

- Which plain roster changes exist. Everything else is an ability.
- The exact fields of the battle report, to be agreed with the battle session.
- Can a theme have more than one currency?
- Do themes also change battle rules, for example ranged combat in sci-fi? If so, a theme picks a ruleset as well, and how theme and ruleset relate needs defining.
- Confirm upkeep per battle as the default.
- What happens when upkeep can't be paid? Options include improvements losing levels and fighters deserting.

## 4. Missions and the economy (Michal, 20 December 2026)

Single player and PvE for now. Numbers are placeholders on a scale of hundreds (a coffer of about 500, a fighter 50 to 150, a relic 100 to 300), kept in content files.

- **Missions are always on offer**, some shared, some a band's own: what somebody asks for is done only once and then leaves the board (Michal, 28 December 2026), and a band lives on raids from [the map of Hell](hell-map.md). Each shows a rough reward and rough word of its guards; a scouting building tells more. They hang on a board in the camp, as if somebody nailed them up, and are read there ([camps.md](camps.md)): a parchment for each, with its guards told only once it is clicked (its look is a provider, `MissionBoardView`, so another band's could be something else). Starting one opens the turn-based battle ([hex-battle.md](hex-battle.md)) against its guards, on battlefields it names. What each of them pays, and for what, is the next point.
- **A band earns by what it carries out, not by having finished** (Michal, 28 December 2026: "it can't be that they bring handfuls of gold from the mere fact that they finished a mission"). What it takes out of houses in hell, as much as it can carry ([hex-battle.md](hex-battle.md)), is sold by itself at a fixed price as it comes home, so nothing is kept unsold. The missions on the board are special ones: each has an objective, to bring something or to kill somebody, and a client, somebody by name, who pays the gold promised once it is met and nothing before. Who the client is stands on the sheet; for now they are people of the camp, so the player knows them. A mission for a relic pays no gold (Michal, the same day): the relic is the band's own, whoever wants it only comes to fetch it and take it home for them. It needs a place first: without a Reliquary its sheet hangs on the board, but can't be taken and says what is missing (his pick out of three ways). Ordinary missions, with no client, are raids picked on the map of Hell, which the gate in the camp opens ([hell-map.md](hell-map.md)); all that a band earns there is what it carries out.
- **Time is counted in missions.** Upkeep falls due after each one, an injured fighter sits out one or more by the wound, and a building may take missions to stand (none for now).
- **Any number may go** (Michal, 24 December 2026; it replaces the cap of seven). Whoever takes a mission clicks who goes, while the bill on it grows against the prize: a big team eats its own reward, and that is the only limit. The first time nobody is picked, so that sending each one is a choice; afterwards the last team is picked again, less its dead and wounded.
- **Who goes steps forward** (Michal, 25 December 2026, picked from five pictures instead of the line-up of cards). The band stands in 3D before the gate of Hell, in the dark; whoever is clicked walks into the light, and back if clicked again, and the hurt sit on benches. Everybody keeps a line of their own from the viewer's eye into the dark, so nobody changes places when somebody else is picked, and nobody who goes hides one who stays. It has to be plain at a glance who goes (Michal, 28 December 2026: some stood right in front and some "as if halfway"): all who go stand in one line in the light, all others in one line in the dark, always as far behind, however large the band is. In rows the last of those who go were nearer to the first of those who stay than to the front, and every row more put the others further back. They walk straight ahead, however quickly the player clicks (Michal, 28 December 2026), and once the band is seen only another window has it laid out anew. Only a name and what they cost is written by each; the rest is read by pointing at them. Whoever is pointed at lights up, as in camp, with no ring under them, and the band has the middle of the picture (Michal, 27 December 2026); so the mission's parchment has the upper left corner, the viewer steps back until nobody stands behind it, and it leaves out what the player has just read on the board, and its picture in a low window, or the band would be seen from further off. "Who goes down?" stands over the middle until somebody is picked, and the hurt sit at both ends: Claude's calls. It is the same place as after the battle, drawn by the same code.
- **Starting the mission, they turn round and walk into Hell** (Michal, 2026-12-26). All that lies over the picture goes, those who stay behind stay, and the viewer follows the others until all of them are well on their way; then it goes dark, and the battle opens. A click or a key is enough of it. How far they are followed (8 to 10 seconds, by how many go) and that "Quick battle" shows no walk are Claude's calls.
- **The Undertaker measures whoever goes** (Michal, 30 December 2026, from the list of funny things): he waits at the edge of the light with a measuring stick and a ledger, and as soon as somebody picked stands still he walks up behind them, stands the stick beside them, lays the ledger flat on their head for a level, and writes them down. Whoever is sent back he crosses out with a sigh. Once he has them all he goes back to where he waited, clear of everybody. Pointed at, he shows his page; at a click he says something over his head instead ("Don't mind me."), in words of his own for this (`sayingsMeasuring`), as villagers do in camp; behind somebody he answers the mouse only where he is seen himself, or he would take the clicks meant for them. It is a drollery (`.claude/rules/drolleries.md`) that chance keeps for missions of danger 4 and more. Nobody ever waits for him: he makes way for whoever walks, and leaves off as the band sets out, whoever he has got to. Claude's calls, not judged by him yet: the ledger as a level, which missions, that he goes to whoever is nearest, and how long he takes over each, about seven seconds.
- **Two limits on a band, each with a reason in the world.** Wages: every fighter is paid after every mission, more if they went, and more for each level gained, so sending everyone isn't worth it. Places: each band houses so many (a horde more, an elite fewer), and a barracks or a tavern makes room for more.
- **Falling in battle isn't always death** (Michal, 24 December 2026, after Mordheim). What became of a fighter who fell is found out after the mission, by a roll each: none the worse, laid up for some missions, marked for good, or dead, and death is for good. The band remembers its dead as they were, and the battle each fell in.
- **A fate is asked for, never thrown at the player** (Michal, 25 December 2026: he wants to be on edge). After the fight stands everybody who fought, in 3D before the gate of Hell, the fallen on the ground. Nothing there may give a fate away: not the words, not the order they lie in, not who leads now, not how they stir, nor how much gold the band has. A click on a fallen fighter sends a comrade over to kneel by them, to a heart that beats faster, for as long whatever the fate. Then it is seen before it is read: they get up, sit up, or the heart stops and they go limp as the soul steams off the whole length of them, in thin threads that rise and are gone (never a second figure flying up: Michal, 25 December 2026), and only after that does a word appear. The light hangs right above whomever all look at and follows them, as one held to the side leaves its pool on the ground beside them. The rules rolled every fate when the battle ended; the screen only tells them, so leaving it early changes nothing. What the fallen held lies on the ground beside them, and those who get up go down on a knee and take it up before they turn to the viewer (Michal, 27 December 2026: in a lying hand a bow stood in the ground). The camp's own code draws it, in the look chosen for the camp.
- **That screen is about the people alone** (Michal, 30 December 2026: keep there who gets up, who is hurt and who dies, and move the giving of treasure to the camp, where other things of that kind are to go on too). With every fate known, experience fills, and those who gained a level are shown one after another, each in a shaft of light that is seen through and goes out in its own time, whoever comes next, while the level and what it gave stand over them in large letters from the first moment (Michal found the first ones poor, 27 December 2026). What came of the mission is written on the mission's own parchment, the one that hung beside the band as it was picked, with who leads from now on and one line on what was brought home and what it is worth: the player leaves knowing it, whether or not they look on in the camp. The rest is under Details, which opens in the middle, in letters large enough to read (Michal, 27 December 2026). The picture is balanced round the band (Michal, the same day): everything on it weighs by its size and how much it matters, the band the most, so it comes only a little to the side of the parchment, and nobody stands behind that or behind the buttons. Whoever a click does something with lights up under the mouse, as in camp and in battle: one whose fate can be asked for, and once all is known anybody, whose card from the camp then opens at the side while the band comes out from behind it (Michal, the same day). He asked for a way to hurry it, as it takes a while: Normal and Faster side by side, the chosen one lit and remembered (a lone Faster didn't say how to go back), and Skip, which goes straight to the end.
- **What was carried out is seen in the camp, on the band's way home** (Michal, 30 December 2026: things that aren't for a mission "could go and be sold in one of those little houses"). In arms and on backs it comes out of the gate of Hell; whoever asked for something waits there, what else there is goes to the Fence's Stall and sells by itself ([camps.md](camps.md), "What the band brings home"). It replaced a pile and a chest on the screen after a battle, where three things followed one another before the player could go on. All the gold is the band's from the moment the camp opens: what goes on there only shows what has been settled, so leaving, skipping or loading the page anew loses nothing, and nobody has to wait to spend it.
- **A client comes to take what they asked for** (Michal, 28 December 2026: a special mission "is commissioned by somebody, it isn't anonymous", and "that somebody has to accept it"). They stand at the gate of Hell as the band comes home. Whoever has the thing walks up with it in both arms, or somebody tells them that it is done; they say in a line whether they pay, and take the thing into their own arms. With the objective not met they say so, and nothing is paid. For a relic Sister Odilia comes; she pays nothing and walks home with it ([camps.md](camps.md)). The client's lines, and that they stand there after a defeat too, are Claude's calls.
- **A band outlives its leader.** One of those left takes over: the most experienced for now, with the leader's abilities beside their own, and paid as a leader is. Who is chosen is a rule of its own (`SuccessionRule`), so the player could choose instead.
- **The bearers may bring the wrong patient** (Michal, 30 December 2026, a drollery). After a battle won against horned devils, though not the fight for the gate and the next few, when the player doesn't know yet who is who, they carry one of those home in place of a fighter of the band who was hurt. The joke is that the player sees it at once and nobody in the camp ever does: he has the fighter's name and place, on the screen after the battle, in bed, among the games, and the villagers speak of him as of anybody (`wrongPatient.json`). Meanwhile the devils nurse the fighter as one of theirs, horns tied on, tucked into a giant's bed. So nothing in the game may say what happened: the mission to fetch the fighter is only somebody's odd request, and once they are home the devil isn't spoken of again. It costs the player no more than the fighter's absence: the wound heals meanwhile, no other mission waits for it, and there is no time limit. For the rules it is one fact about a fighter, whom they were swapped for (`swappedFor`), which a step after a battle sets and another clears; what is seen in their place is asked in one place (`whoIsSeen.ts`).
- **Unpaid wages are owed**, to each fighter by name. Nobody deserts yet (what debt leads to is open), but while anything is owed the band can't hire or build.
- **A building can be torn down** (Michal, 25 December 2026), at any time, debts or not: all its levels go at once and what is left of it sells for a share of what they cost (`salvagePercent` in `economy.json`, half for now). Its button on the card says what it brings, and what else is lost with it when pointed at. Fighters a torn down tavern housed all stay, but nobody can be hired until there is room again.
- **Bands are asymmetric**: each has its own buildings beside shared ones, its own missions, starting gold and wages.
- **Three levels, not ten** (Michal, 30 December 2026: no RPG where one develops a character in fifty ways), so each is a step one notices. What it brings is rolled for now, one of two things, so that the player can choose between them later.
- **When fighters' numbers change, saved games follow by themselves** as they are opened: experience, injuries and gold stay, the level is worked out anew from the experience, and what the old numbers had grown by goes. So changing them needs no tool for editing saves.

## 5. A campaign's events, and going back (Michal, 24 December 2026)

He tests by changing bands and playing on, and wants to go back to a moment, fight the same battle again, and not begin anew each time. So the strategic layer is event-sourced. A battle has events of its own ([hex-battle.md](hex-battle.md), "A battle told in events"), kept whole in the one step of the campaign that says it was fought.

- **An event says how much and what for**, such as gold spent, 75, on hiring; never from what to what, which would tie it to the order of the others. It holds what came of every rule and roll, so replaying needs neither and comes out the same after the rules or the bands have changed. What a player can afford is checked before the event, never by it.
- **One command is one step**, numbered in order and timed. The current state is the only snapshot (his call: a copy at every step would grow to gigabytes); a step is about half a kilobyte.
- **Going back replays the steps from the start** to the moment picked, and is itself a step. Nothing is struck out, so what was played before going back can be returned to as well.
- **Before any battle**, back to the beginning, with nothing saved (Michal, 25 December 2026): each is in plain view, with its team as it was picked. A battle fought again and again is told once, or it would bury those before it. A game older than its steps begins with how it stood when it was first opened with them.
- **The same battle again** puts the campaign and the dice back to where they stood when it was joined: the same team, battlefield, enemies and rolls, as long as the player does the same.
- **A band changed in the editor** changes the fighters of a saved game when it is opened or gone back to: their type's new numbers, gear and abilities, with what each gained and lost themselves on top.
- The steps are kept beside the saved game, for everyone. Two tabs can't play the same game apart: a step that another has taken the place of is refused, and the page shows the game as it is.
- **A new game begins with a fight, not in a camp** (Michal, 30 December 2026: no camp and no missions board yet; one picks a warband and lands on the battlefield, and once it is won that mission is gone for good). It is the theme's `opening` mission, fought by everybody there is before the gate of Hell, and nothing can be carried off there. Lost or left, it begins again as if it had never been, as there is nothing yet to go back to; won, whoever fell meets the usual fate, and the camp is pitched on that very spot, before the gate. Its guards look away from the band, at the gate: anybody may walk into Hell, they see to it that nobody walks out, which the opening tells the player, or it would look like a fault. Whoever has a game already may go straight to camp. What comes of losing it, why the guards look away and that switch are from Claude's proposal, which Michal said go to as a whole. Next there: the bell that calls help.
- **How a band starts can be tried several ways** (Michal, 24 December 2026: with its leader alone and everyone else recruited, or with a set list), so both can be tried, and a band with a few levels each besides. A start is a provider (`BandStart`): who sets out, the gold on top, and what they have been through. A leader alone gets the price of the others, so both starts are worth the same.
- **Mad Meg's mob always sets out with the same three** (Michal, 30 December 2026): Mad Meg, Kenau Hasselaer and Mariken of Nijmegen, people from paintings, history and plays, who clearly differ: one strikes, one shoots, one strikes unseen. There is one of each, so the camp doesn't hire them (`hireable`), and who leads is said apart from that (`leads`).
- **Statistics are worked out of the events, never counted beside them** (Michal, 25 December 2026): time played, what was bought, attacks, damage, who dealt the most, for one battle and for the whole campaign, in the camp's options and after each battle. So a new number needs only code that reads the events, covers the battles already fought, and leaves out what was gone back from. Two things can't be told and are said to be missing, not shown as nought: blows of quick battles, which have none, and whatever happened before games kept it. A battle opens with all there is to tell of it, wherever it is opened from; right after a battle it is shown alone, as nobody then asks for the others (27 December 2026).
- **Time played** counts only while somebody is there: a page left open or hidden stops the clock (Claude's call).
- **The way back, the choice of a start, giving fighters statuses, removing a building (at one click, with no gold for it) and ending a battle as picked are for admins only, all of them wherever an admin plays** (Michal, 28 December 2026: on the live site he had some of an admin's options and missed others). One list says what an admin has, and one place says who is one: an admin's account, or anybody on the computer that serves the game (`localhost`). Statuses are chosen first, each saying what will come of it, and given all at once by Save, as one step of the campaign; the dead can be brought back the same way.
- **Relics and missions done are an admin's to give and take away as well** (Michal, 28 December 2026), behind the wrench on every screen between battles, chosen and saved the way statuses are: the missions board changes at once, a relic given is there to open its way on the map, and one taken away shuts it again, while it brings no gold and no experience. Only missions done but once are offered, as nothing comes of having done a raid. Where they stand, and that the saving is one step to go back over, are Claude's calls.
