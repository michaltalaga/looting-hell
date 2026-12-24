// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { bandScene } from "../../../../src/presentation/camp/bandScene";
import { buildingsScene } from "../../../../src/presentation/camp/buildingsScene";
import type { CampTarget } from "../../../../src/presentation/camp/campScene";
import { Whereabouts } from "../../../../src/presentation/camp/road/whereabouts";
import { building, CAMP, fighter, LOOK, PICTURES, settle, SHEETS } from "./campFixtures";

const SETTING = { look: LOOK, pictures: PICTURES };

function shown(make: typeof bandScene) {
  const picks: CampTarget[] = [];
  const scene = make(SETTING, (target) => picks.push(target), SHEETS, new Whereabouts());
  scene.show(CAMP);
  const at = (selector: string) => {
    const found = scene.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`No ${selector}`);
    return found;
  };
  return { scene, picks, at };
}

describe("the whole band side by side", () => {
  it("shows each fighter's picture, name, level and wounds, and a card to hire on", async () => {
    const { scene, at } = shown(bandScene);
    await settle();
    expect(scene.element.querySelectorAll("[data-fighter]")).toHaveLength(3);
    expect(at('[data-fighter="a"] img').getAttribute("src")).toBe("rioter.png");
    expect(at('[data-fighter="b"] img').getAttribute("src")).toBe("rioter-hurt.png");
    expect(at('[data-fighter="b"]').textContent).toContain("Level 1");
    expect(at('[data-fighter="b"] .line-up-wounds').textContent).toBe("broken arm, one ear");
    expect(at('[data-fighter="a"] .line-up-wounds').classList.contains("muted")).toBe(true);
    expect(at(".camp-hire").textContent).toContain("Hire");
  });

  it("draws a stand-in for a fighter no picture can be taken of", async () => {
    const { scene, at } = shown(bandScene);
    scene.show({ ...CAMP, band: [fighter("g", { recruitId: "ghost" })] });
    await settle();
    expect(at('[data-fighter="g"] svg')).toBeTruthy();
  });

  it("reports what is clicked and marks what is picked, leaving the cards in place", () => {
    const { scene, picks, at } = shown(bandScene);
    const card = at('[data-fighter="c"]');
    card.click();
    at(".camp-hire").click();
    expect(picks).toEqual([{ kind: "fighter", id: "c" }, { kind: "hire" }]);
    scene.show({ ...CAMP, selected: { kind: "fighter", id: "c" } });
    expect(at('[data-fighter="c"]')).toBe(card);
    expect(card.getAttribute("aria-pressed")).toBe("true");
    scene.show({ ...CAMP, band: CAMP.band.map((member) => (member.id === "c" ? { ...member, level: "Level 2" } : member)) });
    expect(at('[data-fighter="c"]').textContent).toContain("Level 2");
  });

  it("opens on the fighter picked before, else on the leader", () => {
    const { scene } = shown(bandScene);
    expect(scene.opensOn(CAMP)).toEqual({ kind: "fighter", id: "a" });
    expect(scene.opensOn({ ...CAMP, selected: { kind: "fighter", id: "c" } })).toEqual({ kind: "fighter", id: "c" });
    expect(scene.opensOn({ ...CAMP, band: [fighter("c")], selected: { kind: "hire" } })).toEqual({ kind: "fighter", id: "c" });
    expect(scene.opensOn({ ...CAMP, band: [] })).toBeNull();
  });
});

describe("the buildings side by side", () => {
  it("shows each building's picture, level and state", async () => {
    const { scene, at } = shown(buildingsScene);
    await settle();
    expect(scene.element.querySelectorAll("[data-plot]")).toHaveLength(3);
    expect(at('[data-plot="smithy"] img').getAttribute("src")).toBe("smithy-1.png");
    expect(at('[data-plot="smithy"]').querySelectorAll(".pip-on")).toHaveLength(1);
    expect(at('[data-plot="shrine"]').textContent).toContain("Not built");
    expect(scene.element.querySelector('[data-plot="shrine"] img')).toBeNull();
  });

  it("reports what is clicked, marks what is picked, and opens on it or on the first", () => {
    const { scene, picks, at } = shown(buildingsScene);
    at('[data-plot="healer"]').click();
    const healer: CampTarget = { kind: "building", id: "healer" };
    expect(picks).toEqual([healer]);
    scene.show({ ...CAMP, selected: healer });
    expect(at('[data-plot="healer"]').classList.contains("selected")).toBe(true);
    expect(scene.opensOn({ ...CAMP, selected: healer })).toEqual(healer);
    expect(scene.opensOn({ ...CAMP, buildings: [building("smithy", 1)] })).toEqual({ kind: "building", id: "smithy" });
    expect(scene.opensOn({ ...CAMP, buildings: [] })).toBeNull();
  });

  it("goes from the page when disposed", () => {
    for (const make of [bandScene, buildingsScene]) {
      const { scene } = shown(make);
      document.body.append(scene.element);
      scene.setShown(false);
      scene.dispose();
      expect(scene.element.isConnected).toBe(false);
    }
  });
});
