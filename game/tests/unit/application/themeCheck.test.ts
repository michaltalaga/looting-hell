import { describe, expect, it } from "vitest";
import { themeProblems } from "../../../src/application/themeCheck";
import type { Theme } from "../../../src/domain/model/theme";
import { EffectRegistry } from "../../../src/rules/effects/effectRegistry";
import { STANDARD_EFFECT_HANDLERS } from "../../../src/rules/effects/handlers";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";

const ruleset = standardRuleset();
const effects = new EffectRegistry(STANDARD_EFFECT_HANDLERS);
const check = (theme: Theme) => themeProblems(theme, ruleset, effects);

describe("theme check", () => {
  it.each([LOOTING_HELL, DIVINE])("finds nothing wrong with $name", (theme) => {
    expect(check(theme)).toEqual([]);
  });

  it("lists every broken reference", () => {
    const [rioter] = MAD_MEGS_MOB.recruits.filter((r) => r.id === "rioter");
    const broken: Theme = {
      ...LOOTING_HELL,
      warbandTypes: [
        {
          ...MAD_MEGS_MOB,
          abilities: [{ id: "flight" }],
          recruits: [{ ...rioter!, stats: { move: 4, luck: 2 }, equipment: ["bazooka"], abilities: [{ id: "laser" }] }],
          startingRoster: [{ recruitId: "ghost", name: "G" }],
        },
      ],
      equipment: [{ id: "frying-pan", name: "Pan", abilities: [{ id: "sizzle" }] }],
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
      'recruit mad-megs-mob/rioter: missing stat "toughness"',
      'recruit mad-megs-mob/rioter: missing stat "wounds"',
      'recruit mad-megs-mob/rioter: missing stat "size"',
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

  it("copes with a theme without exclusive groups", () => {
    const { exclusiveGroups: _dropped, ...home } = DIVINE.home;
    expect(check({ ...DIVINE, home })).toContain('improvement patron-of-war: unknown exclusive group "patron"');
  });
});

describe("theme check of weapons and ability costs", () => {
  const withGear = (equipment: Theme["equipment"]): Theme => ({ ...LOOTING_HELL, equipment: [...LOOTING_HELL.equipment, ...equipment] });
  const withAbility = (cost: unknown): Theme => ({ ...LOOTING_HELL, abilities: [...LOOTING_HELL.abilities, { id: "odd", name: "Odd", rule: "", cost } as Theme["abilities"][number]] });
  const strong = { range: 1, attacks: 2, strength: 3, damage: 1, critical: 2 };

  it("takes gear that isn't a weapon, and a weapon with every number", () => {
    expect(check(withGear([{ id: "rope", name: "Rope" }, { id: "club", name: "Club", weapon: strong }]))).toEqual([]);
  });

  it("finds a weapon missing a number, or with one weapons don't have", () => {
    const { critical: _critical, ...missing } = strong;
    expect(check(withGear([{ id: "club", name: "Club", weapon: missing }]))).toHaveLength(1);
    expect(check(withGear([{ id: "club", name: "Club", weapon: { ...strong, luck: 1 } }]))).toHaveLength(1);
  });

  it("takes no cost, nothing and a cooldown, but not a cost it doesn't know nor a cooldown shorter than a turn", () => {
    expect(check(withAbility(undefined))).toEqual([]);
    expect(check(withAbility({ kind: "none" }))).toEqual([]);
    expect(check(withAbility({ kind: "cooldown", turns: 2 }))).toEqual([]);
    expect(check(withAbility({ kind: "mana", amount: 2 }))).toHaveLength(1);
    expect(check(withAbility({ kind: "cooldown", turns: 0 }))).toHaveLength(1);
  });
});
