import { describe, expect, it } from "vitest";
import { themeProblems } from "../../../src/application/themeCheck";
import type { Drollery } from "../../../src/domain/model/drollery";
import type { FindDefinition } from "../../../src/domain/model/find";
import { MISSILES, SHOOTS_NOTHING } from "../../../src/domain/model/missile";
import type { GuardGroup, MissionDefinition } from "../../../src/domain/model/mission";
import { relicWonBy } from "../../../src/domain/model/mission";
import type { Theme } from "../../../src/domain/model/theme";
import { EffectRegistry } from "../../../src/rules/effects/effectRegistry";
import { STANDARD_EFFECT_HANDLERS } from "../../../src/rules/effects/handlers";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { withDrolleries } from "../support/fixtures";
import { withEconomy } from "../../../src/themes/lootingHell/economy";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";

const ruleset = standardRuleset();
const effects = new EffectRegistry(STANDARD_EFFECT_HANDLERS);
/** The game with nothing but what it offers: neither the fight before any of that nor who may be mixed up after one. */
const { opening: _before, mixUp: _none, ...OFFERS_ALONE } = LOOTING_HELL;
const check = (theme: Theme) => themeProblems(theme, ruleset, effects);

describe("theme check", () => {
  it.each([LOOTING_HELL, DIVINE])("finds nothing wrong with $name", (theme) => {
    expect(check(theme)).toEqual([]);
  });

  it("lists every broken reference", () => {
    const [rioter] = MAD_MEGS_MOB.recruits.filter((r) => r.id === "rioter");
    const broken: Theme = {
      ...OFFERS_ALONE,
      hell: [],
      finds: [],
      warbandTypes: [
        {
          ...MAD_MEGS_MOB,
          abilities: [{ id: "flight" }],
          recruits: [{ ...rioter!, stats: { move: 4, luck: 2 }, equipment: ["bazooka"], abilities: [{ id: "laser" }] }],
          startingRoster: [{ recruitId: "ghost", name: "G" }],
          startingBuildings: [],
        },
      ],
      missions: [],
      foes: [],
      equipment: [{ id: "frying-pan", name: "Pan", abilities: [{ id: "sizzle" }] }],
      abilities: [],
      home: {
        exclusiveGroups: [],
        improvements: [
          { id: "empty", name: "Empty", kindName: "Hut", levels: [] },
          {
            id: "odd",
            name: "Odd",
            kindName: "Hut",
            exclusiveGroup: "cult",
            prerequisites: [{ improvementId: "moat", level: 1 }],
            levels: [
              {
                cost: 1,
                upkeep: 0,
                summary: "",
                effects: [
                  { kind: "teleport", params: {} },
                  { kind: "grantAbility", params: { abilityId: "wish" } },
                  { kind: "statBonus", params: { statId: "luck", amount: 1 } },
                  { kind: "equipmentGrant", params: { equipmentId: "bazooka", count: 1 } },
                ],
              },
            ],
          },
        ],
      },
    };
    expect(check(broken)).toEqual([
      'warband mad-megs-mob: unknown ability "flight"',
      'recruit mad-megs-mob/rioter: unknown stat "luck"',
      ...["points", "fight", "shoot", "strength", "toughness", "wounds"].map((id) => `recruit mad-megs-mob/rioter: missing stat "${id}"`),
      'recruit mad-megs-mob/rioter: unknown equipment "bazooka"',
      'recruit mad-megs-mob/rioter: unknown ability "laser"',
      'warband mad-megs-mob: starting roster names unknown recruit "ghost"',
      'equipment frying-pan: unknown ability "sizzle"',
      "improvement empty: has no levels",
      'improvement odd: unknown exclusive group "cult"',
      'improvement odd: unknown prerequisite "moat"',
      'improvement odd level 1: no handler for effect "teleport"',
      'improvement odd level 1: unknown ability "wish"',
      'improvement odd level 1: unknown stat "luck"',
      'improvement odd level 1: unknown equipment "bazooka"',
    ]);
  });

  it("lists what an ability does in battle that the game can't do, or with nothing it knows, or without its numbers", () => {
    const boing = LOOTING_HELL.abilities.find(({ id }) => id === "boing")!;
    const doing = (trait: NonNullable<typeof boing.trait>) => check({ ...LOOTING_HELL, abilities: LOOTING_HELL.abilities.map((ability) => (ability === boing ? { ...boing, trait } : ability)) });
    expect(doing({ kind: "stun", params: { share: 1 } })).toEqual([]);
    expect(doing({ kind: "sing" })).toHaveLength(1);
    expect(doing({ kind: "stun", with: ["bazooka"] })).toHaveLength(2);
  });

  it("lists broken missions, starting buildings and buildings a band can't reach", () => {
    const [toll] = LOOTING_HELL.missions;
    const [imp] = LOOTING_HELL.foes;
    const shared = { cost: 1, upkeep: 0, summary: "", effects: [] };
    const broken: Theme = {
      ...OFFERS_ALONE,
      hell: [],
      finds: [],
      warbandTypes: [{
        ...MAD_MEGS_MOB,
        startingBuildings: [{ id: "tower", level: 1 }, { id: "shrine", level: 3 }, { id: "nowhere", level: 1 }],
      }],
      home: {
        exclusiveGroups: [],
        improvements: [
          { id: "tower", name: "Tower", kindName: "Hut", warbands: ["landsknechts"], levels: [shared] },
          { id: "shrine", name: "Shrine", kindName: "Hut", prerequisites: [{ improvementId: "tower", level: 1 }], levels: [shared] },
          { id: "hall", name: "Hall", kindName: "Hut", warbands: ["ghosts"], levels: [shared] },
        ],
      },
      foes: [{ ...imp!, stats: { ...imp!.stats, luck: 1 }, equipment: ["bazooka"] }],
      missions: [
        { ...toll!, id: "empty", guards: { name: "Nobody", groups: [] }, reward: [] },
        {
          ...toll!,
          id: "odd",
          warbands: ["ghosts"],
          terrains: ["heaven"],
          size: "endless",
          guards: { name: "Odd", groups: [{ foe: "angel", count: 1 }] },
          reward: [{ lootId: "moonbeam", min: 1, max: 2 }, { lootId: "mammons-gold", min: 5, max: 2 }],
        },
      ],
    };
    expect(check(broken)).toEqual([
      'warband mad-megs-mob: starting building "tower" isn\'t one it may build',
      'warband mad-megs-mob: starting building "shrine" has no level 3',
      'warband mad-megs-mob: starting building "nowhere" is unknown',
      'improvement tower: unknown warband "landsknechts"',
      'improvement hall: unknown warband "ghosts"',
      'improvement shrine: needs "tower", which mad-megs-mob may not build',
      'foe imp: unknown stat "luck"',
      'foe imp: unknown equipment "bazooka"',
      "mission empty: has no guards",
      "mission empty: pays nothing",
      'mission odd: unknown warband "ghosts"',
      'mission odd: unknown foe "angel"',
      'mission odd: unknown battlefield "heaven"',
      'mission odd: unknown battlefield size "endless"',
      'mission odd: unknown loot "moonbeam"',
      'mission odd: pays "mammons-gold" from 5 up to less, 2',
    ]);
  });

  it("finds missions about nothing there is, or that nobody asked for", () => {
    const toll = LOOTING_HELL.missions.find(({ objective }) => objective?.type === "kill");
    const { client: _nobody, ...unasked } = toll!;
    const about = (id: string, objective: MissionDefinition["objective"]) => ({ ...toll!, id, ...(objective ? { objective } : {}) });
    const missions: Theme["missions"] = [
      about("nowhere", { type: "bring", propId: "grail", name: "the grail" }),
      about("nobody", { type: "kill", foe: "pope", name: "the pope" }),
      { ...unasked, id: "unasked" },
      { ...toll!, id: "stranger", client: "stranger" },
    ];
    expect(check({ ...LOOTING_HELL, missions })).toEqual([
      'mission nowhere: unknown prop "grail" to carry out',
      'mission nobody: nobody of the kind "pope", who is to be killed, is among the guards',
      "mission unasked: nobody has it done, so nobody would pay for it",
      'mission stranger: unknown client "stranger"',
    ]);
  });

  it("finds an opening fight with more guards than its battlefield has posts, but not that it pays nothing and nobody asked for it", () => {
    const { opening } = LOOTING_HELL;
    const withMore = (more: Partial<GuardGroup>): Theme => ({ ...LOOTING_HELL, opening: { ...opening!, guards: { ...opening!.guards, groups: [...opening!.guards.groups, { foe: "imp", count: 20, ...more }] } } });
    expect(check(withMore({}))).toEqual([expect.stringContaining(`mission ${opening!.id}: has 23 guards`)]);
    // Those behind the gate need no post: they come out of its door.
    expect(check(withMore({ behindUntil: 0.5 }))).toEqual([]);
  });

  it("finds guards behind what is to be broken down where nothing is, or where there is no door for them", () => {
    const opening = LOOTING_HELL.opening!;
    const { door: _shut, ...gate } = opening.objective as Extract<MissionDefinition["objective"], { type: "break" }>;
    const { objective: _none, ...aimless } = opening;
    const where = expect.stringContaining(`mission ${opening.id}: has guards behind`);
    expect(check({ ...LOOTING_HELL, opening: { ...opening, objective: gate } })).toEqual([where]);
    expect(check({ ...LOOTING_HELL, opening: aimless })).toEqual([where]);
    expect(check({ ...LOOTING_HELL, opening: { ...opening, objective: { ...gate, door: { in: "gate-leaf-wicket", propId: "rock" } } } })).toEqual([expect.stringContaining('"rock"')]);
  });

  it("finds what is to be broken down where nothing like it stands, or where it falls at a touch", () => {
    const { opening } = LOOTING_HELL;
    const gate = opening!.objective as Extract<MissionDefinition["objective"], { type: "break" }>;
    const about = (objective: Partial<typeof gate>, terrains = opening!.terrains!): Theme => ({ ...LOOTING_HELL, opening: { ...opening!, objective: { ...gate, ...objective }, terrains } });
    const where = `mission ${opening!.id}`;
    expect(check(about({}))).toEqual([]);
    expect(check(about({ holds: 0 }))).toEqual([expect.stringContaining(where)]);
    expect(check(about({ propId: "drawbridge" }))).toEqual([expect.stringContaining('"drawbridge"'), expect.stringContaining('"drawbridge"')]);
    expect(check(about({ propId: "rock" }))).toEqual([expect.stringContaining('"rock"')]);
    expect(check(about({}, []))).toEqual([expect.stringContaining(where)]);
  });

  it("finds what is on a prop that there isn't, and lets nothing but a mission to bring somebody home pay nothing", () => {
    const rescue = LOOTING_HELL.missions.find((mission) => mission.rescue)!;
    const { rescue: _asked, ...unpaid } = rescue;
    const objective = { ...rescue.objective!, type: "bring", propId: "patient-in-quilt", restsOn: "cloud" } as const;
    expect(check({ ...LOOTING_HELL, missions: [rescue] })).toEqual([]);
    expect(check({ ...LOOTING_HELL, missions: [{ ...unpaid, id: "unpaid" }, { ...rescue, id: "aloft", objective }] })).toEqual([
      "mission unpaid: pays nothing",
      expect.stringContaining('unknown prop "cloud"'),
    ]);
  });

  it("finds foes that nobody could be mistaken for, and villagers who aren't there to speak of it", () => {
    expect(check({ ...LOOTING_HELL, mixUp: { foes: ["angel"], patient: { figure: "wrong-patient", size: 1 }, ailment: "", sayings: { stranger: [] } } })).toEqual(['mix-up: unknown foe "angel"', 'mix-up: unknown villager "stranger" to speak of it']);
  });

  it("finds missions for a relic that are about something else, or pay for it too", () => {
    const forRelic = LOOTING_HELL.missions.find((mission) => relicWonBy(mission, LOOTING_HELL.loot))!;
    const missions: Theme["missions"] = [
      forRelic,
      { ...forRelic, id: "another", objective: { type: "bring", propId: "iron-strongbox", name: "the strongbox" } },
      { ...forRelic, id: "paid", reward: [...forRelic.reward, { lootId: "mammons-gold", min: 1, max: 2 }] },
    ];
    const [relic] = forRelic.reward;
    expect(check({ ...LOOTING_HELL, missions })).toEqual([
      `mission another: is for "${relic!.lootId}", which isn't what is to be brought out of it`,
      `mission paid: is for "${relic!.lootId}", and pays something else besides`,
    ]);
  });

  it("finds a hell that can't be gone into: raids nobody could tell apart, places with nothing to do, and what no band can open or find", () => {
    const [outskirts, dis] = LOOTING_HELL.hell!;
    const [ferry, pawnshops] = outskirts!.districts;
    const [raid] = ferry!.raids;
    const loot = { count: { min: 1, max: 1 }, goods: [{ loot: "toe-of-st-servatius", weight: 1 }] };
    const hell: Theme["hell"] = [
      { ...outskirts!, districts: [{ ...ferry!, raids: [raid!, raid!, { ...raid!, id: "poor", hoard: loot }] }, { ...pawnshops!, raids: [] }] },
      { ...dis!, barrier: { ...dis!.barrier!, lootId: "painting", foundAfter: 4 }, districts: [] },
    ];
    // Nobody in the camp waits for anything out of the districts left out here.
    const { growth: _, ...home } = LOOTING_HELL.home;
    expect(check({ ...LOOTING_HELL, home, hell })).toEqual([
      'mission poor: "toe-of-st-servatius" in it is no loot that can be carried out',
      `mission ${raid!.id}: there is another one of that id`,
      `district ${pawnshops!.id}: nothing goes on there`,
      `level ${dis!.id}: is opened by "painting", which is no loot that a band keeps`,
      `level ${dis!.id}: nobody ever finds the way there, as fewer than 4 raids go on above it`,
    ]);
  });

  it("finds what lies in houses but can't be carried out of them, and loot carried as nothing there is", () => {
    const [house] = LOOTING_HELL.battlefield!.props.filter(({ household }) => household);
    const props = [
      { ...house!, id: "bare", household: { count: { min: 1, max: 2 }, goods: [] } },
      { ...house!, id: "odd", household: { count: { min: 3, max: 1 }, goods: [{ loot: "toe-of-st-servatius", weight: 1 }] } },
    ];
    const loot = [...LOOTING_HELL.loot, { id: "crown", name: "Crown", kind: "item", price: 5, carried: { bulk: "pocket", prop: "crown", name: "the crown" } } as const];
    expect(check({ ...LOOTING_HELL, loot, battlefield: { ...LOOTING_HELL.battlefield!, props: [...LOOTING_HELL.battlefield!.props, ...props] } })).toEqual([
      'loot crown: unknown prop "crown" to be carried as',
      "prop bare: has things in it, but none to choose from",
      "prop odd: has from 3 things in it up to less, 1",
      'prop odd: "toe-of-st-servatius" in it is no loot that can be carried out',
    ]);
  });

  it("finds a pack for small loot that is nothing there is", () => {
    expect(check({ ...LOOTING_HELL, pack: "handcart" })).toEqual(['unknown prop "handcart" to carry small loot in']);
  });

  it("finds a warband with no fighter types, as nobody could be fielded for it", () => {
    const others = LOOTING_HELL.warbandTypes.filter((type) => type !== MAD_MEGS_MOB);
    expect(check({ ...LOOTING_HELL, warbandTypes: [{ ...MAD_MEGS_MOB, recruits: [], startingRoster: [] }, ...others] })).toEqual(["warband mad-megs-mob: has no fighter types"]);
  });

  it("copes with a theme without exclusive groups", () => {
    const { exclusiveGroups: _dropped, ...home } = DIVINE.home;
    expect(check({ ...DIVINE, home })).toContain('improvement patron-of-war: unknown exclusive group "patron"');
  });

  it("finds an item that can't be sold, having no price, unless a band keeps it", () => {
    const loot: Theme["loot"] = [...LOOTING_HELL.loot, { id: "pebble", name: "Pebble", kind: "item" }, { id: "dust", name: "Dust", kind: "item", price: 0 }, { id: "souls", name: "Souls", kind: "currency" }, { id: "tooth", name: "Tooth", kind: "item", kept: true }];
    expect(check({ ...LOOTING_HELL, loot })).toEqual(["loot pebble: an item with no price to sell at", "loot dust: an item with no price to sell at"]);
  });
});

describe("theme check of drolleries", () => {
  const drollery = { id: "ghost", name: "A ghost", tells: "Behind the tent.", chance: 0.5 };
  const problems = (...drolleries: readonly Drollery[]) => check(withDrolleries(drolleries));

  it("takes those that come and go, that stay for good and that need a grave", () => {
    expect(problems(drollery, { ...drollery, id: "two", chance: 1, lasts: 3, needs: "grave" }, { ...drollery, id: "three", lasts: "for-good", suits: "grave" })).toEqual([]);
  });

  it("takes one that comes with another in place of a chance of its own, and finds one that has both, or comes with none that turns up by itself", () => {
    const { chance: _chance, ...without } = drollery;
    const comes = (follows: string, id = "comes"): Drollery => ({ ...without, id, follows });
    expect(problems(drollery, comes("ghost"))).toEqual([]);
    expect(problems(without)).toHaveLength(1);
    expect(problems(drollery, { ...comes("ghost"), chance: 0.5 })).toHaveLength(1);
    expect(problems(drollery, comes("nobody"))).toHaveLength(1);
    expect(problems(drollery, comes("ghost"), comes("comes", "third"))).toHaveLength(1);
  });

  it("finds two of one id, those that never turn up or are gone at once, and those that wait for no occasion there is", () => {
    expect(problems(drollery, drollery)).toHaveLength(1);
    for (const broken of [{ chance: 0 }, { chance: 2 }, { lasts: 0 }, { needs: "full moon" }, { suits: "full moon" }]) expect(problems({ ...drollery, ...broken }), JSON.stringify(broken)).toHaveLength(1);
  });
});

describe("theme check of weapons and ability costs", () => {
  const withGear = (equipment: Theme["equipment"]): Theme => ({ ...LOOTING_HELL, equipment: [...LOOTING_HELL.equipment, ...equipment] });
  const withAbility = (cost: unknown): Theme => ({ ...LOOTING_HELL, abilities: [...LOOTING_HELL.abilities, { id: "odd", name: "Odd", rule: "", cost } as Theme["abilities"][number]] });
  const strong = { points: 3, damage: 6, mostDamage: 24, range: 1.2, noise: 6 };

  it("takes gear that isn't a weapon, and a weapon with every number", () => {
    expect(check(withGear([{ id: "rope", name: "Rope" }, { id: "club", name: "Club", weapon: strong }]))).toEqual([]);
  });

  it("finds a weapon missing a number, or with one weapons don't have", () => {
    const { mostDamage: _mostDamage, ...missing } = strong;
    expect(check(withGear([{ id: "club", name: "Club", weapon: missing }]))).toHaveLength(1);
    expect(check(withGear([{ id: "club", name: "Club", weapon: { ...strong, luck: 1 } }]))).toHaveLength(1);
  });

  it("takes armour with every number, and finds one missing or with one armour doesn't have", () => {
    const wearing = (armour: Record<string, number>) => check(withGear([{ id: "helmet", name: "Helmet", armour }]));
    expect(wearing({ armour: 2, burden: 0 })).toEqual([]);
    expect(wearing({ armour: 2 })).toHaveLength(1);
    expect(wearing({ armour: 2, burden: 0, luck: 1 })).toHaveLength(1);
  });

  it("takes a weapon that shoots what there is to shoot, or nothing, and no other", () => {
    const shooting = (shoots: string) => withGear([{ id: "sling", name: "Sling", weapon: strong, shoots } as Theme["equipment"][number]]);
    for (const shoots of [...MISSILES, SHOOTS_NOTHING]) expect(check(shooting(shoots)), shoots).toEqual([]);
    expect(check(shooting("pumpkin"))).toHaveLength(1);
  });

  it("takes no cost, nothing and a cooldown, but not a cost it doesn't know nor a cooldown shorter than a turn", () => {
    expect(check(withAbility(undefined))).toEqual([]);
    expect(check(withAbility({ kind: "none" }))).toEqual([]);
    expect(check(withAbility({ kind: "cooldown", turns: 2 }))).toEqual([]);
    expect(check(withAbility({ kind: "mana", amount: 2 }))).toHaveLength(1);
    expect(check(withAbility({ kind: "cooldown", turns: 0 }))).toHaveLength(1);
  });
});

describe("warband economy", () => {
  const wage = { camp: 1, mission: 3 };
  const unpaid = { ...MAD_MEGS_MOB, recruits: MAD_MEGS_MOB.recruits.map(({ wage: _wage, ...recruit }) => recruit) };

  it("gives a band its starting gold, buildings and wages", () => {
    const merged = withEconomy(unpaid, { [MAD_MEGS_MOB.id]: { startingFunds: 7, startingBuildings: [{ id: "gaping-jaw", level: 1 }], wages: { rioter: wage } } });
    expect(merged.startingFunds).toBe(7);
    expect(merged.startingBuildings).toEqual([{ id: "gaping-jaw", level: 1 }]);
    expect(merged.recruits.find((r) => r.id === "rioter")?.wage).toEqual(wage);
    expect(merged.recruits.find((r) => r.id === "looter")?.wage).toBeUndefined();
  });

  it("keeps what a band's economy leaves out, and a band with none as it is", () => {
    const { startingFunds: _funds, startingBuildings: _buildings, ...bare } = MAD_MEGS_MOB;
    const merged = withEconomy(bare, { [MAD_MEGS_MOB.id]: {} });
    expect(merged.startingFunds).toBeUndefined();
    expect(merged.startingBuildings).toBeUndefined();
    expect(withEconomy(bare, {})).toBe(bare);
  });

  it("passes over the wage of a fighter type deleted since", () => {
    expect(withEconomy(unpaid, { [MAD_MEGS_MOB.id]: { wages: { ghost: wage } } })).toEqual(unpaid);
  });
});

describe("theme check of what a stray dog brings", () => {
  const find: FindDefinition = { id: "horn", drollery: "dog-goes-to-hell", name: "A horn", story: "" };
  const problems = (more: Partial<FindDefinition> = {}) => check({ ...LOOTING_HELL, finds: [{ ...find, ...more }] });

  it("has nothing against what an errand there is brings, the dead's told of by their name", () => {
    expect(problems()).toEqual([]);
    expect(problems({ ofTheDead: true, story: "{dead} had it on." })).toEqual([]);
  });

  it("notices an errand that the game doesn't have, and a name asked for that nobody has", () => {
    expect(problems({ drollery: "dog-goes-to-heaven" })).toHaveLength(1);
    expect(problems({ story: "{dead} had it on." })).toHaveLength(1);
  });
});
