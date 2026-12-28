// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { CampScene, CampTarget } from "../../../../src/presentation/camp/campScene";
import { plainCampScene } from "../../../../src/presentation/dom/camp/plainCampScene";
import { Whereabouts } from "../../../../src/presentation/camp/road/whereabouts";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { building, CAMP, fighter, LOOK, PICTURES, settle, SHEETS } from "./campFixtures";

let picks: (CampTarget | null)[];
let scene: CampScene;

const page = () => elementOf(scene.piece);
const at = (selector: string) => {
  const found = page().querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found;
};

beforeEach(() => {
  picks = [];
  scene = plainCampScene({ look: LOOK, pictures: PICTURES }, (target) => picks.push(target), SHEETS, new Whereabouts(), () => undefined, () => ({ left: 0, top: 0, wide: 0, high: 0 }));
  scene.show(CAMP);
});

describe("what stands in for the camp where no 3D is drawn", () => {
  it("shows each fighter's picture, level and wounds, and each building's level", async () => {
    await settle();
    expect(page().querySelectorAll("[data-fighter]")).toHaveLength(3);
    expect(at('[data-fighter="a"] img').getAttribute("src")).toBe("rioter.png");
    expect(at('[data-fighter="b"] img').getAttribute("src")).toBe("rioter-hurt.png");
    expect(at('[data-fighter="b"]').textContent).toContain("Level 1");
    expect(at('[data-fighter="b"] .line-up-wounds').textContent).toBe("broken arm, one ear");
    expect(at('[data-fighter="a"] .line-up-wounds').classList.contains("muted")).toBe(true);
    expect(page().querySelectorAll("[data-plot]")).toHaveLength(3);
    expect(at('[data-plot="smithy"]').querySelectorAll(".pip-on")).toHaveLength(1);
    expect(at('[data-plot="shrine"]').textContent).toContain("Not built");
  });

  it("draws a stand-in for a fighter no picture can be taken of", async () => {
    scene.show({ ...CAMP, band: [fighter("g", { recruitId: "ghost" })] });
    await settle();
    expect(at('[data-fighter="g"] svg')).toBeTruthy();
  });

  it("reports what is clicked and marks what is picked", () => {
    for (const selector of ['[data-plot="healer"]', '[data-fighter="c"]', ".camp-hire"]) at(selector).click();
    expect(picks).toEqual([{ kind: "building", id: "healer" }, { kind: "fighter", id: "c" }, { kind: "hire" }]);
    const pressed = () => [...page().querySelectorAll('[aria-pressed="true"]')];
    expect(pressed()).toEqual([]);
    scene.show({ ...CAMP, selected: { kind: "fighter", id: "c" } });
    expect(pressed()).toEqual([at('[data-fighter="c"]')]);
  });

  it("leaves in place what tells the same, and shows what changed, came or went", () => {
    const [healer, first] = [at('[data-plot="healer"]'), at('[data-fighter="a"]')];
    const [a, b] = CAMP.band;
    scene.show({ ...CAMP, buildings: [building("smithy", 2), ...CAMP.buildings.slice(1)], band: [a!, { ...b!, level: "Level 2" }, fighter("d")] });
    expect(at('[data-plot="healer"]')).toBe(healer);
    expect(at('[data-fighter="a"]')).toBe(first);
    expect(at('[data-plot="smithy"]').querySelectorAll(".pip-on")).toHaveLength(2);
    expect(at('[data-fighter="b"]').textContent).toContain("Level 2");
    expect([...page().querySelectorAll("[data-fighter]")].map((card) => card.getAttribute("data-fighter"))).toEqual(["a", "b", "d"]);
  });

  it("goes from the page when disposed", () => {
    document.body.append(page());
    scene.setShown(false);
    scene.dispose();
    expect(page().isConnected).toBe(false);
  });
});
