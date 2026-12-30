import { describe, expect, it } from "vitest";
import type { Stats } from "../../../src/domain/model/stats";
import type { PricedFighter } from "../../../src/domain/rules/pricing";
import { PointsPricing } from "../../../src/rules/standard/pricing";
import { ORDINARY_HUMAN } from "../../../src/rules/standard/stats";

const pricing = new PointsPricing();
const knife = { points: 2, damage: 6, mostDamage: 9, range: 1.2 };
const mallet = { points: 2, damage: 12, mostDamage: 18, range: 1.2 };
const arquebus = { points: 6, damage: 25, mostDamage: 40, range: 14 };
const peasant: PricedFighter = { stats: ORDINARY_HUMAN, weapons: [knife], abilities: [] };
const ability = { id: "riot", name: "Riot", rule: "" };

describe("the points price list", () => {
  it("prices a sturdier fighter higher", () => {
    expect(pricing.price({ ...peasant, stats: { ...peasant.stats, wounds: 45 } })).toBeGreaterThan(pricing.price(peasant));
    expect(pricing.price({ ...peasant, stats: { ...peasant.stats, toughness: 9 } })).toBeGreaterThan(pricing.price(peasant));
  });

  it("prices a harder-hitting or longer-reaching weapon higher", () => {
    expect(pricing.price({ ...peasant, weapons: [mallet] })).toBeGreaterThan(pricing.price(peasant));
    expect(pricing.price({ ...peasant, weapons: [{ ...knife, range: 14 }] })).toBeGreaterThan(pricing.price(peasant));
  });

  it("prices a weapon by the hands it is in: a shot by Shoot, a blow by Fight and Strength", () => {
    const extra = (stats: Partial<Record<string, number>>, weapon: typeof knife) => pricing.price({ ...peasant, stats: { ...ORDINARY_HUMAN, ...stats } as Stats, weapons: [weapon] }) - pricing.price({ ...peasant, weapons: [weapon] });
    expect(extra({ shoot: 8 }, arquebus)).toBeGreaterThan(0);
    expect(extra({ shoot: 8 }, mallet)).toBe(0);
    expect(extra({ strength: 9 }, mallet)).toBeGreaterThan(0);
    expect(extra({ strength: 9 }, arquebus)).toBe(0);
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
