# Battle extension points: design notes

Status: brainstorm, 14 December 2026, before the battle was built. The battle there is, and what of it is swappable, is in [hex-battle.md](hex-battle.md); so is what became of abilities there ("Traits"). Companion to [strategic-layer.md](strategic-layer.md).

This note covers how abilities and outside effects get into a battle without the battle engine knowing what they are, and how the battlefield's geometry is kept abstract. As in the strategic note, **Decisions** were made by the project owner and **Proposed design** hasn't been confirmed.

## 1. Decisions

- **The roster goes in as it is.** The camp decides the roster and the battle takes it unchanged. The battle has no idea where anything came from.
- **Outside effects plug in through hooks.** A blessing that gives a warband an extra die or a reroll is one example. Warband-wide abilities, passive or active, are another: the cards other skirmish games call warscrolls. None of these is built into the engine. They plug in through hooks, so the battle never knows what they are.
- **Battlefield geometry is abstract.** Rules and abilities don't depend on hexes, squares or free movement. Each kind of space is a provider.

## 2. Prior art: Underworlds Online 2

The owner's earlier project solves the same problem: the private repo `michaltalaga/UnderworldsOnline2`, in `underworlds2/ARCHITECTURE.md`. The relevant sections are "Match — aggregate root", "Warscrolls", "A warband is a folder" and "Online play (lockstep)". The design below follows its patterns.

Take its patterns, not its names or its code. It deliberately uses another publisher's rulebook terms, and Looting Hell must stay original. Its engine is also tied to a hex board and to cards.

## 3. Proposed design: abilities

### 3.1 Every change is an event

- The battle state changes only through a **small set of primitives**, such as dealing damage, healing, moving, placing, pushing, giving or removing a token, rolling dice and rerolling.
- Each primitive sends one event through **one pipeline**: *before*, then *apply*, then *after*, then a *reaction window*. A before step may change the event or cancel it.
- So there's **no fixed list of hook points**, because every event is one. A **named moment** is added only when an ability must act where no event exists. Examples are between picking a weapon and picking a target, and just before a roll.
- Adding a primitive means adding one small method. **The engine knows no warband and no theme.** When an ability needs something the engine lacks, the engine gains a general capability named for what it does, never a branch for one warband or one theme.

### 3.2 Abilities are asked, never told

Abilities don't subscribe to events. The engine asks them at known moments, in a fixed order: the active player first, then each player's abilities in roster order. The moments are:

- **at muster**, when a whole-battle rule takes hold;
- **after every event**, in the reaction window, where a must happens and a choice is offered;
- **when a player chooses what to do**, at the start of a round or during an activation, where active abilities are offered;
- **at named moments** (3.1).

Because the engine does the asking, the order in which effects apply is always defined.

### 3.3 Anatomy of an ability

Every ability is **when → if → effect**. The framework provides the shared parts once, so an ability class holds little more than its own rule:

- **Must or choice**: a passive rule that holds all battle, a must that happens whenever its moment comes, or a choice offered to its player with the option to pass.
- **Limits**: once per battle, per round or per turn, and limits shared by several abilities.
- **What it picks first**: its targets, described as data such as "an enemy within 6 that this fighter can see". The space answers which fighters qualify (section 4). An ability with nothing to pick can't be used.
- **Duration**: for example until the end of the round, or for the next activation.

**Active abilities** join the player's options beside the built-in actions such as move and attack. The set of actions is open.

**How abilities are paid for**, whether once per battle, once per round or from a pool of points, shapes the whole battle. It's a ruleset choice, not something each ability decides.

Abilities change the state **only through primitives**. They use only the battle's own dice and state, never their own randomness or the clock.

### 3.4 Where abilities come from

They can come from the warband type, a fighter, equipment, a lasting injury, a home improvement such as a blessing or a ship module, the scenario, and later the city. At muster all of them become **one list**, and the battle can't tell them apart.

Each one appears in the roster as a **reference**: a stable name, its parameters, and its scope, either the whole warband or particular fighters. The roster is built in the camp, saved in the campaign and sent into battle, so references must be names that can be saved. This departs from Underworlds Online 2, which identifies things by object reference.

### 3.5 Decisions, online play, log, computer player

- **Decisions.** Every decision goes through one controller interface per player. A human answers it through the UI, the computer player answers it directly, and a remote player's answers arrive over the network. An ability asks its own questions, and the content layer supplies the words. The battle shows a plain prompt with the ability's name and icon.
- **Lockstep.** Both browsers run the same seeded battle, and only the players' answers travel. Abilities run as code on both sides, found by their stable names in the theme. This needs complete determinism (4.4).
- **Neutral forces.** Fighters that belong to neither player, such as looting Hell's wardens, act through the same controller interface. Their controller is driven by rules and is deterministic. A general **attention** rule decides when they appear.
- **Log and report.** Every event is logged, and every ability that takes effect goes into the battle report.
- **Computer player.** Each warband type and theme gives the computer player hints about its own abilities. This comes later, but it's needed for battles against the city.

## 4. Proposed design: the battlefield space

### 4.1 Positions are opaque

Rules and abilities never see a coordinate. They ask the space:

- the distance between two things, and whether one is within N of the other;
- whether one fighter can see another, and whether the target is in cover;
- whether two fighters are engaged;
- which positions a fighter can reach in a move, and by which path;
- which positions are away from or towards something, for pushes and charges;
- which fighters are inside an area, such as within N of a point;
- where the moving areas are, such as crowds, which block sight, slow movement and drag fighters along on a fixed pattern;
- height: climbing, jumping and falling.

### 4.2 Providers

| Space | Role |
|---|---|
| **Free movement**, measured like a tape measure | The real space for Looting Hell. It fits Warcry-style battles in a vertical 3D city. |
| **Square grid**, small | A test space that makes headless tests easy and proves no ability assumes free movement. |
| **Hex grid** | Possible later. |

### 4.3 Units, engagement and height

- Each space defines **its own unit**, and an ability's numbers are read in that unit. Code doesn't change between spaces, but a warband's numbers may need tuning for each one.
- **Engagement** belongs to the space. On a grid it means adjacent, and in free space it means within a small distance.
- **Height** is in the interface from the start. A flat provider answers that nothing is high.

### 4.4 Headless geometry and determinism

- **Geometric twin.** The rules check line of sight and movement against a plain geometric description of the battlefield, such as blocks, walls, floors and ladders. They never check against Babylon meshes. The 3D view only draws the battlefield, and building a scene should produce both the meshes and the twin.
- **Determinism for lockstep.** Both browsers must compute exactly the same numbers. So positions sit on a fixed grain, such as whole millimetres stored as integers. The rules also avoid maths functions whose results can differ between browsers, such as sine, cosine and arc tangent. Grid spaces have none of these problems.

### 4.5 Presentation

Each space comes with its own presentation piece for choosing positions and targets. On a grid that means highlighted cells, and in free space a measuring circle and a path preview. The battle view asks for the piece without knowing which space is running.

## 5. Open questions

- The primitives the first dark fantasy warband actually needs.
- The named moments needed for Warcry-style alternating activations.
- How abilities are paid for.
- The unit and scale of the free space, and the grain for positions.
- The format of the geometric twin, and how the scene build produces it.
- How moving areas and the attention rule work in detail. Looting Hell needs both (setting-looting-hell.md, section 8).
- Whether players can take back a choice until something comes of it, as in Underworlds Online 2.
