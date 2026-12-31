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

Single player and PvE for now. Numbers are placeholders on a scale of hundreds, kept in content files.

- **Missions are always on offer**, some shared, some a band's own. What somebody asks for is done only once and then leaves the board (Michal, 28 December 2026); a band otherwise lives on raids from [the map of Hell](hell-map.md). They hang on a board in the camp ([camps.md](camps.md)); starting one opens the turn-based battle ([hex-battle.md](hex-battle.md)). The board's look is a provider (`MissionBoardView`).
- **A band earns by what it carries out, not by having finished** (Michal, 28 December 2026: "it can't be that they bring handfuls of gold from the mere fact that they finished a mission"). Loot taken from houses in hell, as much as can be carried, sells by itself at a fixed price. The missions on the board are special: an objective (bring something, kill somebody) and a named client, who pays only once it is met. A mission for a relic pays no gold: the relic is the band's own, and it needs a Reliquary first, or its sheet can't be taken and says what is missing (Michal's pick out of three). Ordinary missions, with no client, are raids picked on the map of Hell.
- **Time is counted in missions.** Upkeep falls due after each one, and an injured fighter sits out some by the wound.
- **Any number may go** (Michal, 24 December 2026; replaces the cap of seven). The bill on the mission's parchment grows against the prize, and that is the only limit.
- **Who goes steps forward** (Michal, 25 December 2026, picked from five pictures instead of a line-up of cards): the band stands in 3D before the gate of Hell, and whoever is clicked walks into the light. It has to be plain at a glance who goes (Michal, 28 December 2026): all who go in one line, all who stay in another, always the same distance apart, however large the band; and they walk straight ahead however quickly the player clicks. It is the same place as after the battle, drawn by the same code.
- **Starting the mission, they turn round and walk into Hell** (Michal, 26 December 2026), the viewer following; a click or a key skips it.
- **Two limits on a band, each with a reason in the world.** Wages: every fighter is paid after every mission, more if they went and for each level gained. Places: each band houses so many, and a barracks or a tavern makes room for more.
- **Falling in battle isn't always death** (Michal, 24 December 2026, after Mordheim). What became of a fighter who fell is rolled when the battle ends: none the worse, laid up, marked for good, or dead for good. The band remembers its dead and where they fell.
- **A fate is asked for, never thrown at the player** (Michal, 25 December 2026: he wants to be on edge). After a fight stands everybody who fought, the fallen on the ground, and nothing may give a fate away before a click on the fallen fighter: not words, not order, not who leads now. It is seen before it is read: they get up, or the heart stops and the soul steams off the body (never a second figure flying up). The rules rolled every fate already; the screen only tells them, so leaving early changes nothing.
- **That screen is about the people alone** (Michal, 30 December 2026): who gets up, who is hurt, who dies, and experience; the giving of treasure moved to the camp. What came of the mission is on the mission's own parchment, with who leads now, so the player leaves knowing it. Normal and Faster stand side by side, with Skip (Michal, 27 December 2026).
- **What was carried out is seen in the camp, on the band's way home** (Michal, 30 December 2026: things that aren't for a mission "could go and be sold in one of those little houses"). Whoever asked waits at the gate, the rest goes to the Fence's Stall ([camps.md](camps.md), "What the band brings home"). All the gold is the band's from the moment the camp opens: what is shown only shows what is settled, so leaving or reloading loses nothing.
- **A client comes to take what they asked for** (Michal, 28 December 2026: a special mission "is commissioned by somebody, it isn't anonymous"). They wait at the gate; with the objective not met they say so and nothing is paid. For a relic Sister Odilia comes, pays nothing and walks home with it ([camps.md](camps.md)).
- **The Undertaker measures whoever goes** (Michal, 30 December 2026, a drollery for missions of danger 4 and more, `.claude/rules/drolleries.md`). Nobody ever waits for him. His look and manner are Claude's calls, not judged by him yet.
- **A band outlives its leader.** The most experienced of those left takes over, with the leader's abilities; the choice is a rule of its own (`SuccessionRule`).
- **The bearers may bring the wrong patient** (Michal, 30 December 2026, a drollery): after a battle won against horned devils, they carry one of those home in place of a hurt fighter, and the devils nurse the fighter as theirs. The player sees it at once and nobody in the camp ever does, so nothing in the game may say what happened. It costs only the fighter's absence: no time limit. For the rules it is one fact about a fighter (`swappedFor`); what is seen in their place is asked in one place (`whoIsSeen.ts`).
- **Unpaid wages are owed**, to each fighter by name. Nobody deserts yet (what debt leads to is open), but while anything is owed the band can't hire or build.
- **A building can be torn down** (Michal, 25 December 2026), at any time, debts or not, and sells for a share of its cost (`salvagePercent` in `economy.json`, a placeholder). Fighters it housed stay, but nobody can be hired until there is room.
- **Bands are asymmetric**: each has its own buildings beside shared ones, its own missions, starting gold and wages.
- **Three levels, not ten** (Michal, 30 December 2026: no RPG where one develops a character in fifty ways).
- **When fighters' numbers change, saved games follow by themselves** as they are opened: experience, injuries and gold stay, the level is worked out anew, so no tool for editing saves is needed.

## 5. A campaign's events, and going back (Michal, 24 December 2026)

He tests by changing bands and playing on, and wants to go back to a moment, fight the same battle again, and not begin anew each time. So the strategic layer is event-sourced. A battle has events of its own ([hex-battle.md](hex-battle.md), "A battle told in events"), kept whole in the one step that says it was fought.

- **An event says how much and what for**, never from what to what, which would tie it to the order of the others. It holds what came of every rule and roll, so replaying needs neither and comes out the same after rules or bands have changed. What a player can afford is checked before the event, never by it.
- **One command is one step.** The current state is the only snapshot (his call: a copy at every step would grow to gigabytes).
- **Going back replays the steps from the start** and is itself a step, so nothing is struck out and what was played before can be returned to.
- **Before any battle**, back to the beginning, with nothing saved (Michal, 25 December 2026). A battle fought again and again is told once, or it would bury those before it.
- **The same battle again** puts the campaign and the dice back to where they stood when it was joined.
- **A band changed in the editor** changes the fighters of a saved game when opened or gone back to: their type's new numbers, gear and abilities, with what each gained and lost on top.
- Two tabs can't play the same game apart: a step that another has taken the place of is refused.
- **A new game begins with a fight, not in a camp** (Michal, 30 December 2026: no camp and no missions board yet; once it is won that mission is gone for good). It is the theme's `opening` mission before the gate of Hell, and nothing can be carried off there. Lost or left, it begins again; won, the camp is pitched on that spot. Its guards look away from the band, at the gate, so that the player is told nobody walks out of Hell rather than taking it for a fault. Whoever has a game already may go straight to camp. The details are from Claude's proposal, which Michal said go to as a whole.
- **How a band starts can be tried several ways** (Michal, 24 December 2026: leader alone with everyone else recruited, or a set list). A start is a provider (`BandStart`); a leader alone gets the price of the others, so both starts are worth the same.
- **Mad Meg's mob always sets out with the same three** (Michal, 30 December 2026): Mad Meg, Kenau Hasselaer and Mariken of Nijmegen, who clearly differ: one strikes, one shoots, one strikes unseen. The camp doesn't hire them (`hireable`).
- **Statistics are worked out of the events, never counted beside them** (Michal, 25 December 2026), for one battle and for the whole campaign. So a new number needs only code that reads the events. What can't be told (blows of quick battles, whatever happened before games kept events) is said to be missing, not shown as nought.
- **The way back, the choice of a start, giving fighters statuses, removing a building, ending a battle as picked, and giving or taking away relics and missions done are for admins only, wherever an admin plays** (Michal, 28 December 2026). One list says what an admin has, and one place says who is one: an admin's account, or anybody on the computer that serves the game.
