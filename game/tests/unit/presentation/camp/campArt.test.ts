import { describe, expect, it } from "vitest";
import { BundledCampArt } from "../../../../src/presentation/camp/bundledCampArt";
import { NO_CAMP_ART } from "../../../../src/presentation/camp/campArt";
import { GROUND_PIECE, HORSESHOE_PLANNER, plotWidthAt } from "../../../../src/presentation/camp/campPlan";

const IDS = ["gaping-jaw", "cauldron-forge", "reliquary", "bonesetters-tent", "pilgrim-cart", "bell-tower"];

describe("the horseshoe planner", () => {
  const plan = HORSESHOE_PLANNER.plan(IDS);

  it("gives every building a plot on the picture, behind and beside the fire, none in front of it", () => {
    expect(plan.plots.map((plot) => plot.id)).toEqual(IDS);
    for (const plot of plan.plots) {
      expect(plot.x).toBeGreaterThan(0);
      expect(plot.x).toBeLessThan(1);
      expect(plot.y).toBeGreaterThan(plan.horizon);
      expect(plot.y).toBeLessThan(plan.fire.y + 0.1);
    }
  });

  it("draws plots further back narrower, as far things look smaller", () => {
    const back = plan.plots.reduce((far, plot) => (plot.y < far.y ? plot : far));
    const front = plan.plots.reduce((near, plot) => (plot.y > near.y ? plot : near));
    expect(back.width).toBeLessThan(front.width);
    expect(plotWidthAt(0.3)).toBeLessThan(plotWidthAt(0.6));
  });

  it("puts a lone building behind the fire", () => {
    const [only] = HORSESHOE_PLANNER.plan(["gaping-jaw"]).plots;
    expect(only?.x).toBeCloseTo(plan.fire.x);
    expect(only?.y).toBeLessThan(plan.fire.y);
  });

  it("stands the band before the fire, in rows nearer the viewer, alternating sides, each in a place of their own", () => {
    const places = HORSESHOE_PLANNER.bandPlaces(plan, 14);
    expect(places).toHaveLength(14);
    for (const place of places) expect(place.y).toBeGreaterThan(plan.fire.y);
    expect(Math.sign((places[0]?.x ?? 0) - plan.fire.x)).toBe(-Math.sign((places[1]?.x ?? 0) - plan.fire.x));
    expect(places[6]?.y).toBeGreaterThan(places[0]?.y ?? 1);
    expect(new Set(places.map((place) => `${place.x}:${place.y}`)).size).toBe(14);
  });
});

describe("bundled camp art", () => {
  const plan = HORSESHOE_PLANNER.plan(["gaping-jaw"]);
  const root = "./camps/painted";
  const art = new BundledCampArt({
    notes: {
      [`${root}/mob/${GROUND_PIECE}/piece.json`]: { plan },
      [`${root}/mob/gaping-jaw/piece.json`]: { width: 400, height: 300, footX: 0.5, footY: 0.9 },
      [`${root}/mob/reliquary/piece.json`]: { width: 400, height: 300, footX: 0.5, footY: 0.9 },
      [`${root}/mob/bell-tower/piece.json`]: { width: -1, height: 300, footX: 0.5, footY: 2 },
      [`${root}/bad-ground/${GROUND_PIECE}/piece.json`]: { plan: { ...plan, plots: [{ id: "x" }] } },
      "piece.json": { width: 1 },
    },
    pictures: {
      [`${root}/mob/${GROUND_PIECE}/picture.webp`]: "/ground.webp",
      [`${root}/mob/gaping-jaw/picture.webp`]: "/jaw.webp",
      [`${root}/mob/bell-tower/picture.webp`]: "/bell.webp",
      [`${root}/bad-ground/${GROUND_PIECE}/picture.webp`]: "/bad.webp",
    },
    models: { "./camps/models/mob/gaping-jaw/building.glb": "/jaw.glb", "./camps/models/landsknechts/tents/building.glb": "/tents.glb" },
  });

  it("finds each warband's painted ground with its plan, its painted buildings and its 3D models", () => {
    const mob = art.artFor("mob");
    expect(mob.ground).toEqual({ url: "/ground.webp", plan });
    expect([...mob.buildings.keys()]).toEqual(["gaping-jaw"]);
    expect(mob.buildings.get("gaping-jaw")).toEqual({ url: "/jaw.webp", width: 400, height: 300, footX: 0.5, footY: 0.9 });
    expect(mob.models.get("gaping-jaw")).toBe("/jaw.glb");
    expect(art.artFor("landsknechts").models.get("tents")).toBe("/tents.glb");
  });

  it("leaves out a piece whose note it can't read or whose picture is missing, so the camp draws a stand-in", () => {
    const mob = art.artFor("mob");
    expect(mob.buildings.has("reliquary")).toBe(false);
    expect(mob.buildings.has("bell-tower")).toBe(false);
    expect(art.artFor("bad-ground").ground).toBeNull();
    expect(art.artFor("landsknechts").ground).toBeNull();
  });

  it("has no art for a warband nothing was made for", () => {
    expect(art.artFor("nobody")).toBe(NO_CAMP_ART);
  });
});
