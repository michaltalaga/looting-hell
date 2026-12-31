import { describe, expect, it } from "vitest";
import type { Stats } from "../../../src/domain/model/stats";
import type { PricedFighter, PricedWeapon } from "../../../src/domain/rules/pricing";
import { PointsPricing } from "../../../src/rules/standard/pricing";
import { ORDINARY_HUMAN } from "../../../src/rules/standard/stats";

const pricing = new PointsPricing();
const weapon = (points: number, damage: number, mostDamage: number, range: number): PricedWeapon => ({ stats: { points, damage, mostDamage, range }, abilities: [] });
const knife = weapon(2, 6, 9, 1.2);
const mallet = weapon(2, 12, 18, 1.2);
const arquebus = weapon(6, 25, 40, 14);
const peasant: PricedFighter = { stats: ORDINARY_HUMAN, weapons: [knife], abilities: [] };
const ability = { id: "riot", name: "Riot", rule: "" };

describe("the points price list", () => {
  it("prices a sturdier fighter higher", () => {
    expect(pricing.price({ ...peasant, stats: { ...peasant.stats, wounds: 45 } })).toBeGreaterThan(pricing.price(peasant));
    expect(pricing.price({ ...peasant, stats: { ...peasant.stats, toughness: 9 } })).toBeGreaterThan(pricing.price(peasant));
  });

  it("prices a harder-hitting or longer-reaching weapon higher", () => {
    expect(pricing.price({ ...peasant, weapons: [mallet] })).toBeGreaterThan(pricing.price(peasant));
    expect(pricing.price({ ...peasant, weapons: [weapon(2, 6, 9, 14)] })).toBeGreaterThan(pricing.price(peasant));
  });

  it("prices a weapon by the hands it is in: a shot by Shoot, a blow by Fight and Strength", () => {
    const extra = (stats: Partial<Record<string, number>>, held: PricedWeapon) => pricing.price({ ...peasant, stats: { ...ORDINARY_HUMAN, ...stats } as Stats, weapons: [held] }) - pricing.price({ ...peasant, weapons: [held] });
    expect(extra({ shoot: 8 }, arquebus)).toBeGreaterThan(0);
    expect(extra({ shoot: 8 }, mallet)).toBe(0);
    expect(extra({ strength: 9 }, mallet)).toBeGreaterThan(0);
    expect(extra({ strength: 9 }, arquebus)).toBe(0);
  });

  it("counts the points it takes to load a weapon again among those of its shot", () => {
    const slow = { id: "slow", name: "Slow", rule: "", trait: { kind: "loads", params: { points: 4 } } };
    const loaded = { ...weapon(2, 25, 40, 14), abilities: [slow] };
    expect(pricing.price({ ...peasant, weapons: [loaded] })).toBe(pricing.price({ ...peasant, weapons: [arquebus] }));
  });

  it("counts a second weapon for less than if it were the only one", () => {
    const both = pricing.price({ ...peasant, weapons: [arquebus, knife] });
    expect(both).toBeGreaterThan(pricing.price({ ...peasant, weapons: [arquebus] }));
    expect(both - pricing.price({ ...peasant, weapons: [arquebus] })).toBeLessThan(pricing.price(peasant) - pricing.price({ ...peasant, weapons: [] }));
  });

  it("adds to the price for each ability", () => {
    const able = (many: number) => pricing.price({ ...peasant, abilities: Array.from({ length: many }, () => ability) });
    expect(able(2)).toBeGreaterThan(able(0));
    expect(able(4)).toBeGreaterThan(able(2));
  });

  it("gives round prices, and nothing for a fighter with nothing", () => {
    expect(pricing.price(peasant) % 5).toBe(0);
    expect(pricing.price({ stats: {}, weapons: [], abilities: [] })).toBe(0);
  });
});
