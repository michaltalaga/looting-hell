// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { campModel } from "../../../../src/application/presenters/campModel";
import type { RosterRowModel } from "../../../../src/application/view/viewModel";
import { fighterCard } from "../../../../src/presentation/camp/fighterCard";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { context, newCampaign } from "../../support/fixtures";
import { LOOK, PICTURES } from "./campFixtures";

const ctx = context();
const [leader] = campModel(newCampaign(ctx), ctx).roster as [RosterRowModel];
const cardOf = (row: RosterRowModel) => elementOf(fighterCard(row, { look: LOOK, pictures: PICTURES }, { actions: [] }));
const slotsOn = (card: HTMLElement) => [...card.querySelectorAll<HTMLElement>("[data-weapon]")];

describe("a fighter's card", () => {
  it("tells the fighter's own numbers first, then what they fight with, and then what they can do", () => {
    const text = cardOf(leader).textContent;
    const { weapons, stats, abilities } = leader.facts!;
    expect(weapons.length).toBeGreaterThan(1);
    // A weapon has numbers of the same names as its owner, such as action points.
    let from = 0;
    for (const word of [leader.name, ...stats.map(({ label }) => label), ...weapons.flatMap(({ stats: [first] }) => first!.label), abilities[0]!.name]) {
      const at = text.indexOf(word, from);
      expect(at, word).toBeGreaterThanOrEqual(from);
      from = at + word.length;
    }
  });

  it("names a weapon only to whoever points at it or has the card read out", () => {
    const { weapons } = leader.facts!;
    const card = cardOf(leader);
    expect(slotsOn(card).map(({ title, ariaLabel }) => title || ariaLabel)).toEqual(weapons.map(({ name }) => name));
    for (const { name } of weapons) expect(card.textContent).not.toContain(name);
  });

  it("shows each weapon by its picture, with its own numbers", async () => {
    const card = cardOf(leader);
    await expect.poll(() => slotsOn(card).map((slot) => slot.querySelector("img")?.getAttribute("src"))).toEqual(["frying-pan.png", "cleaver.png"]);
    for (const [index, { stats }] of leader.facts!.weapons.entries()) {
      expect([...slotsOn(card)[index]!.querySelectorAll(".stat-row > span")].map((number) => number.textContent)).toEqual(stats.map(({ text, label }) => `${text}${label}`));
    }
  });

  it("has no place for weapons of somebody who carries none, and of the dead tells only how far they had come", () => {
    expect(slotsOn(cardOf({ ...leader, facts: { ...leader.facts!, weapons: [] } }))).toEqual([]);
    const dead = cardOf({ ...leader, dead: true, facts: null });
    expect(dead.querySelector(".weapon-slots, .ability-list")).toBeNull();
    expect([...dead.querySelectorAll(".stat-row small")].map(({ textContent }) => textContent)).toEqual(leader.progress.map(({ label }) => label));
  });

  it("tells of one of the dead what is written on their grave, if anything is", () => {
    const written = (epitaph: string | null) => cardOf({ ...leader, dead: true, facts: null, epitaph }).querySelector('[data-testid="epitaph"]')?.textContent;
    expect(written("Was winning.")).toBe("Was winning.");
    expect(written(null)).toBeUndefined();
  });

  it("tells what ails somebody beside what they can do, and stamps it there; one of the dead is stamped by their name", () => {
    const hurt = { ...leader, wounds: ["cracked skull", "lost an eye"], badge: { text: "Misses 2 missions", tone: "ember" } } as const;
    const partWith = (card: HTMLElement, words: string) => [...card.children].findIndex((part) => part.textContent.includes(words));
    const card = cardOf(hurt);
    expect(partWith(card, "lost an eye")).toBe(partWith(card, leader.facts!.abilities[0]!.name));
    expect(partWith(card, hurt.badge.text)).toBe(partWith(card, "lost an eye"));
    const dead = cardOf({ ...leader, dead: true, facts: null, badge: { text: "Dead", tone: "ember" } });
    expect(partWith(dead, "Dead")).toBe(partWith(dead, leader.name));
    expect(dead.textContent.match(/Dead/g)).toHaveLength(1);
  });

  it("leaves out the sheet of words of somebody of whom there is nothing to tell, as in a battle", () => {
    const { facts } = leader;
    expect(cardOf({ ...leader, wage: "" }).querySelector("[data-testid='wage'], .fighter-foot")).toBeNull();
    const plain = { ...leader, wage: "", facts: { ...facts!, abilities: [], weapons: [] } };
    expect(cardOf(plain).querySelectorAll(".scrap")).toHaveLength(1);
  });

  it("tells the fighter's own numbers together, apart from those of their weapons", () => {
    const own = [...cardOf(leader).querySelectorAll(".fighter-numbers .stat-row small")].map(({ textContent }) => textContent);
    expect(own).toEqual([...leader.progress, ...leader.facts!.stats].map(({ label }) => label));
  });
});
