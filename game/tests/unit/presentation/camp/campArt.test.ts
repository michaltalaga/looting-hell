import { describe, expect, it } from "vitest";
import { BundledCampArt } from "../../../../src/presentation/camp/bundledCampArt";
import { NO_CAMP_ART } from "../../../../src/presentation/camp/campArt";
import { FIRE_PIECE, GROUND_PIECE, HORSESHOE_PLANNER, bearingOf, layoutOf, plotWidthAt } from "../../../../src/presentation/camp/campPlan";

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

  it("lays clutter at the sides and front, in turn round the fire, clear of the buildings, the fire and the band, and smaller than a plot", () => {
    const band = HORSESHOE_PLANNER.bandPlaces(plan, 14);
    expect(plan.clutterSpots.length).toBeGreaterThan(2);
    const backmost = plan.plots.reduce((far, plot) => Math.min(far, plot.y), 1);
    const bearings = plan.clutterSpots.map(bearingOf);
    expect(bearings).toEqual([...bearings].sort((one, other) => one - other));
    for (const spot of plan.clutterSpots) {
      // Never behind the buildings at the back, out by the horizon.
      expect(spot.y).toBeGreaterThan(backmost);
      expect(spot.y).toBeLessThan(1);
      expect(spot.x).toBeGreaterThan(0);
      expect(spot.x).toBeLessThan(1);
      expect(spot.width).toBeLessThan(plotWidthAt(spot.y));
      // Distances in the picture's widths: its height is a width over its aspect.
      const apart = (point: { readonly x: number; readonly y: number }) => Math.hypot(spot.x - point.x, (spot.y - point.y) / plan.aspect);
      for (const plot of plan.plots) expect(apart(plot)).toBeGreaterThan(plot.width / 2);
      for (const place of band) expect(apart(place)).toBeGreaterThan(spot.width / 2);
      expect(apart(plan.fire)).toBeGreaterThan(plan.fire.width);
    }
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
      [`${root}/mob/${GROUND_PIECE}/piece.json`]: { layout: layoutOf(plan) },
      [`${root}/mob/gaping-jaw/piece.json`]: { width: 400, height: 300, footX: 0.5, footY: 0.9 },
      [`${root}/mob/reliquary/piece.json`]: { width: 400, height: 300, footX: 0.5, footY: 0.9 },
      [`${root}/mob/bell-tower/piece.json`]: { width: -1, height: 300, footX: 0.5, footY: 2 },
      [`${root}/mob/${FIRE_PIECE}/piece.json`]: { width: 200, height: 160, footX: 0.5, footY: 0.95 },
      [`${root}/mob/clutter-tubs/piece.json`]: { kind: "clutter", width: 300, height: 200, footX: 0.5, footY: 0.9 },
      [`${root}/mob/clutter-cart/piece.json`]: { kind: "clutter", width: 300, height: 200, footX: 0.4, footY: 0.9 },
      [`${root}/unpainted/${GROUND_PIECE}/piece.json`]: { layout: layoutOf(plan) },
      "piece.json": { width: 1 },
    },
    pictures: {
      [`${root}/mob/${GROUND_PIECE}/picture.webp`]: "/ground.webp",
      [`${root}/mob/gaping-jaw/picture.webp`]: "/jaw.webp",
      [`${root}/mob/bell-tower/picture.webp`]: "/bell.webp",
      [`${root}/mob/${FIRE_PIECE}/picture.webp`]: "/fire.webp",
      [`${root}/mob/clutter-tubs/picture.webp`]: "/tubs.webp",
      [`${root}/mob/clutter-cart/picture.webp`]: "/cart.webp",
    },
    models: { "./camps/models/mob/gaping-jaw/building.glb": "/jaw.glb", "./camps/models/landsknechts/tents/building.glb": "/tents.glb" },
  });

  it("finds each warband's painted ground, fire, buildings and clutter, and its 3D models", () => {
    const mob = art.artFor("mob");
    expect(mob.ground).toEqual({ url: "/ground.webp" });
    expect(mob.fire?.url).toBe("/fire.webp");
    expect(mob.clutter.map((thing) => thing.url)).toEqual(["/cart.webp", "/tubs.webp"]);
    expect([...mob.buildings.keys()]).toEqual(["gaping-jaw"]);
    expect(mob.buildings.get("gaping-jaw")).toEqual({ url: "/jaw.webp", width: 400, height: 300, footX: 0.5, footY: 0.9 });
    expect(mob.models.get("gaping-jaw")).toBe("/jaw.glb");
    expect(art.artFor("landsknechts").models.get("tents")).toBe("/tents.glb");
  });

  it("leaves out a piece whose note it can't read or whose picture is missing, so the camp draws a stand-in", () => {
    const mob = art.artFor("mob");
    expect(mob.buildings.has("reliquary")).toBe(false);
    expect(mob.buildings.has("bell-tower")).toBe(false);
    expect(art.artFor("unpainted").ground).toBeNull();
    expect(art.artFor("unpainted").fire).toBeNull();
    expect(art.artFor("unpainted").clutter).toEqual([]);
    expect(art.artFor("landsknechts").ground).toBeNull();
  });

  it("has no art for a warband nothing was made for", () => {
    expect(art.artFor("nobody")).toBe(NO_CAMP_ART);
  });
});
