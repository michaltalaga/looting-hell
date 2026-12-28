// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { campModel } from "../../../../src/application/view/campModel";
import type { RosterRowModel } from "../../../../src/application/view/viewModel";
import { fighterCard } from "../../../../src/presentation/camp/fighterCard";
import { context, newCampaign } from "../../support/fixtures";
import { LOOK, PICTURES } from "./campFixtures";

const ctx = context();
const [leader] = campModel(newCampaign(ctx), ctx).roster as [RosterRowModel];
const cardOf = (row: RosterRowModel) => fighterCard(row, { look: LOOK, pictures: PICTURES }, { actions: [] });
const slotsOn = (card: HTMLElement) => [...card.querySelectorAll<HTMLElement>("[data-weapon]")];

describe("a fighter's card", () => {
  it("tells what they fight with before anything else of them, the weapons first", () => {
    const text = cardOf(leader).textContent;
    const { weapons, gear, stats, abilities } = leader.facts!;
    const told = [leader.name, ...weapons.map(({ name }) => name), ...gear, stats[0]!.label, abilities[0]!.name].map((word) => text.indexOf(word));
    expect(weapons.length).toBeGreaterThan(1);
    expect(told).not.toContain(-1);
    expect(told).toEqual([...told].sort((a, b) => a - b));
  });

  it("shows each weapon by its picture, with its own numbers", async () => {
    const card = cardOf(leader);
    await expect.poll(() => slotsOn(card).map((slot) => slot.querySelector("img")?.getAttribute("src"))).toEqual(["frying-pan.png", "cleaver.png"]);
    for (const [index, { stats }] of leader.facts!.weapons.entries()) {
      expect([...slotsOn(card)[index]!.querySelectorAll(".stat-row > span")].map((number) => number.textContent)).toEqual(stats.map(({ text, label }) => `${text}${label}`));
    }
  });

  it("has no place for weapons of somebody who carries none, nor for anything of the dead", () => {
    expect(slotsOn(cardOf({ ...leader, facts: { ...leader.facts!, weapons: [] } }))).toEqual([]);
    expect(cardOf({ ...leader, dead: true, facts: null }).querySelector(".stat-row, .weapon-slots, .ability-list")).toBeNull();
  });
});
