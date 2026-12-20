// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { figureOf } from "../../../../src/application/figures";
import { NO_CAMP_ART } from "../../../../src/presentation/camp/campArt";
import type { CampArt } from "../../../../src/presentation/camp/campArt";
import { HORSESHOE_PLANNER } from "../../../../src/presentation/camp/campPlan";
import type { CampSceneModel, CampTarget } from "../../../../src/presentation/camp/campScene";
import { cardsCampScene } from "../../../../src/presentation/camp/cardsCampScene";

const IDS = ["gaping-jaw", "reliquary", "bell-tower"];
const plan = HORSESHOE_PLANNER.plan(IDS);
const fighter = (id: string, recovering = false) => ({ id, figure: figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), recovering });
const MODEL: CampSceneModel = {
  buildings: [
    { id: "gaping-jaw", name: "Gaping Jaw", kindName: "Gate", status: "built", level: 2, maxLevel: 3, levelLabel: "Level 2 of 3" },
    { id: "reliquary", name: "Reliquary", kindName: "Shrine", status: "unbuilt", level: 0, maxLevel: 2, levelLabel: "Not built" },
    { id: "bell-tower", name: "Bell tower", kindName: "Tower", status: "building", level: 1, maxLevel: 2, levelLabel: "Level 1 of 2 · ready after 1 mission" },
  ],
  band: [fighter("a"), fighter("b", true)],
  freePlaces: 1,
  selected: null,
};
const PAINTED: CampArt = { ...NO_CAMP_ART, buildings: new Map([["gaping-jaw", { url: "/jaw.png", width: 10, height: 10, footX: 0.5, footY: 1 }]]) };

function make(art: CampArt = PAINTED) {
  const picks: CampTarget[] = [];
  const scene = cardsCampScene({ art, plan, bandPlaces: (count) => HORSESHOE_PLANNER.bandPlaces(plan, count) }, (target) => picks.push(target));
  document.body.append(scene.element);
  return { scene, picks, find: (selector: string) => scene.element.querySelector<HTMLElement>(selector) };
}

describe("the camp as cards", () => {
  it("draws a card per building, with its picture, kind, level and state", () => {
    const { scene, find } = make();
    scene.show(MODEL);
    expect(scene.element.querySelectorAll(".building-tile")).toHaveLength(3);
    expect(find('[data-plot="gaping-jaw"] img')?.getAttribute("src")).toBe("/jaw.png");
    expect(find('[data-plot="reliquary"] img')).toBeNull();
    expect(find('[data-plot="bell-tower"] img')).toBeNull();
    expect(find('[data-plot="gaping-jaw"]')?.querySelectorAll(".pip-on")).toHaveLength(2);
    expect(find('[data-plot="gaping-jaw"]')?.querySelectorAll(".pip")).toHaveLength(3);
    expect(find('[data-plot="bell-tower"]')?.classList.contains("status-building")).toBe(true);
    expect(find('[data-plot="bell-tower"] .tile-state')?.textContent).toContain("ready after 1 mission");
    expect(find('[data-plot="reliquary"] .tile-kind')?.textContent).toBe("Shrine");
    scene.dispose();
  });

  it("draws the band in a row, the hurt marked, with a free place to hire into", () => {
    const { scene, find } = make(NO_CAMP_ART);
    scene.show(MODEL);
    expect(scene.element.querySelectorAll(".camp-band-figure")).toHaveLength(2);
    expect(find('[data-fighter="b"]')?.classList.contains("recovering")).toBe(true);
    expect(find(".camp-hire")).not.toBeNull();
    scene.show({ ...MODEL, freePlaces: 0 });
    expect(find(".camp-hire")).toBeNull();
    scene.dispose();
  });

  it("picks what is clicked, and marks the one picked", () => {
    const { scene, picks, find } = make();
    scene.show(MODEL);
    find('[data-plot="reliquary"]')?.click();
    find('[data-fighter="a"]')?.click();
    find(".camp-hire")?.click();
    expect(picks).toEqual([{ kind: "building", id: "reliquary" }, { kind: "fighter", id: "a" }, { kind: "hire" }]);
    scene.show({ ...MODEL, selected: { kind: "fighter", id: "a" } });
    expect(find('[data-fighter="a"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(find('[data-plot="reliquary"]')?.getAttribute("aria-pressed")).toBe("false");
    scene.show({ ...MODEL, selected: { kind: "hire" } });
    expect(find(".camp-hire")?.classList.contains("selected")).toBe(true);
    scene.dispose();
    expect(scene.element.isConnected).toBe(false);
  });
});
