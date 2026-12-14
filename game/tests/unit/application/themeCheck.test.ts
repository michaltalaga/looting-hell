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
      'recruit mad-megs-mob/rioter: missing stat "fight"',
      'recruit mad-megs-mob/rioter: missing stat "shoot"',
      'recruit mad-megs-mob/rioter: missing stat "toughness"',
      'recruit mad-megs-mob/rioter: missing stat "wounds"',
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
