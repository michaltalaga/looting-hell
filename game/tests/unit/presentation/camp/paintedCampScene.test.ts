// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { NO_CAMP_ART } from "../../../../src/presentation/camp/campArt";
import type { CampArt } from "../../../../src/presentation/camp/campArt";
import type { CampPlan, CampPlot } from "../../../../src/presentation/camp/campPlan";
import type { CampScene, SceneBuilding } from "../../../../src/presentation/camp/campScene";
import { paintedCampScene } from "../../../../src/presentation/camp/paintedCampScene";

const JAW: CampPlot = { id: "gaping-jaw", x: 0.2, y: 0.6, width: 0.2 };
const FORGE: CampPlot = { id: "cauldron-forge", x: 0.8, y: 0.6, width: 0.2 };
const PLAN: CampPlan = { aspect: 1.75, horizon: 0.2, plots: [JAW, FORGE], fire: { x: 0.5, y: 0.6 } };
/** The jaw painted, its base's middle a little left of its picture's middle; the forge not painted yet. */
const ART: CampArt = { ...NO_CAMP_ART, buildings: new Map([["gaping-jaw", { url: "/jaw.webp", width: 400, height: 300, footX: 0.45, footY: 0.95 }]]) };

const built = (plot: CampPlot): SceneBuilding => ({ id: plot.id, name: plot.id, kindName: "Hut", status: "built", level: 1, maxLevel: 2, levelLabel: "Level 1 of 2" });

let scene: CampScene;
afterEach(() => scene.dispose());

/** Where a building's button stands, and how wide it is, as shares of the scene. */
function placeOf(id: string): { readonly x: number; readonly y: number; readonly width: number; readonly footX: string } {
  const button = scene.element.querySelector<HTMLElement>(`[data-plot="${id}"]`);
  const share = (property: string) => Number.parseFloat(button?.style.getPropertyValue(property) ?? "") / 100;
  return { x: share("left"), y: share("top"), width: share("width"), footX: button?.style.getPropertyValue("--foot-x") ?? "" };
}

describe("the painted camp", () => {
  it("stands a painted building on its plot by its base's middle, a little wider than the plot and just in front of its middle", () => {
    scene = paintedCampScene({ art: ART, plan: PLAN, bandPlaces: () => [] }, () => undefined);
    scene.show({ buildings: [built(JAW), built(FORGE)], band: [], freePlaces: 0, selected: null });
    const jaw = placeOf(JAW.id);
    const halfDepth = (JAW.width * 0.38 * PLAN.aspect) / 2;
    expect(jaw.width).toBeGreaterThan(JAW.width);
    expect(jaw.x).toBeCloseTo(JAW.x);
    expect(jaw.footX).toBe("45%");
    expect(jaw.y).toBeGreaterThan(JAW.y);
    expect(jaw.y).toBeLessThan(JAW.y + halfDepth / 2);
  });

  it("stands a building not painted yet smaller, and marks an empty plot with a ring just its size on its middle", () => {
    scene = paintedCampScene({ art: ART, plan: PLAN, bandPlaces: () => [] }, () => undefined);
    scene.show({ buildings: [built(JAW), built(FORGE)], band: [], freePlaces: 0, selected: null });
    const [jaw, forge] = [placeOf(JAW.id), placeOf(FORGE.id)];
    expect(forge.width).toBeLessThan(jaw.width);
    expect(forge.footX).toBe("");
    scene.show({ buildings: [{ ...built(FORGE), level: 0, status: "unbuilt" }], band: [], freePlaces: 0, selected: null });
    const empty = placeOf(FORGE.id);
    expect([empty.x, empty.y, empty.width]).toEqual([FORGE.x, FORGE.y, FORGE.width].map((share) => expect.closeTo(share)));
    expect(scene.element.querySelector(`[data-plot="${FORGE.id}"] .plot-ring`)).not.toBeNull();
    expect(scene.element.querySelector(`[data-plot="${FORGE.id}"] img`)).toBeNull();
  });
});
