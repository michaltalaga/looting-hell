// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { strategicViewModel } from "../../../../src/application/view/strategicViewModel";
import type { CampScreenModel } from "../../../../src/application/view/viewModel";
import type { CampaignState } from "../../../../src/domain/model/campaign";
import type { CampArt } from "../../../../src/presentation/camp/campArt";
import { NO_CAMP_ART } from "../../../../src/presentation/camp/campArt";
import { HORSESHOE_PLANNER } from "../../../../src/presentation/camp/campPlan";
import type { CampSceneMaker, CampSetting } from "../../../../src/presentation/camp/campScene";
import { CampScreen } from "../../../../src/presentation/camp/campScreen";
import type { CampScreenParts } from "../../../../src/presentation/camp/campScreen";
import { paintedCampScene } from "../../../../src/presentation/camp/paintedCampScene";
import { context, newCampaign, withLevels } from "../../support/fixtures";

const ctx = context();
const state = withLevels(newCampaign(ctx), { "gaping-jaw": 1 });
const campOf = (campaign: CampaignState): CampScreenModel => {
  const { screen } = strategicViewModel(campaign, ctx, { notice: null, busy: false });
  if (screen.kind !== "camp") throw new Error("Not the camp");
  return screen;
};
const model = campOf(state);
const ids = model.improvements.map((improvement) => improvement.improvementId);
const plan = HORSESHOE_PLANNER.plan(ids);

/** Art made for the camp: its ground, painted over a plan that is a little off the planner's, and the gaping jaw painted. */
const PAINTED: CampArt = {
  ground: { url: "/ground.webp", plan: { ...plan, horizon: 0.3 } },
  buildings: new Map([["gaping-jaw", { url: "/jaw.webp", width: 400, height: 300, footX: 0.5, footY: 0.9 }]]),
  models: new Map(),
};

let settings: { kind: string; setting: CampSetting }[];
let remembered: string[];
let screen: CampScreen;

/** A kind of scene that records what it was made with, drawn as the painted one. */
function recording(kind: string, wait: Promise<void> = Promise.resolve()): CampScreenParts["kinds"][number] {
  const maker: CampSceneMaker = (setting, pick) => {
    settings.push({ kind, setting });
    return paintedCampScene(setting, pick);
  };
  return { id: kind, name: kind, load: () => wait.then(() => maker) };
}

function partsWith(art: CampArt, overrides: Partial<CampScreenParts> = {}): CampScreenParts {
  return { kinds: [recording("painted"), recording("3d")], chosen: "painted", remember: (id) => remembered.push(id), arts: { artFor: (type) => (type === model.warbandType ? art : NO_CAMP_ART) }, planner: HORSESHOE_PLANNER, ...overrides };
}

/** Lets a scene's loading finish. */
const settle = async () => {
  for (let tick = 0; tick < 3; tick += 1) await Promise.resolve();
};

beforeEach(() => {
  settings = [];
  remembered = [];
});

afterEach(() => screen.dispose());

describe("the camp screen", () => {
  it("draws the warband's painted ground and buildings, laid out by the plan the ground was painted over", async () => {
    screen = new CampScreen(partsWith(PAINTED));
    const element = screen.render(model, () => undefined);
    expect(element.textContent).toContain("Setting up camp");
    await settle();
    expect(settings[0]?.setting.plan.horizon).toBe(0.3);
    expect(element.querySelector<HTMLImageElement>("img.camp-ground")?.getAttribute("src")).toBe("/ground.webp");
    expect(element.querySelector('[data-plot="gaping-jaw"] img')?.getAttribute("src")).toBe("/jaw.webp");
    expect(element.querySelectorAll(".camp-building.built svg")).toHaveLength(0);
  });

  it("lays the camp out afresh, with no painted ground, once the ground lacks a plot for one of its buildings", async () => {
    const short: CampArt = { ...PAINTED, ground: { url: "/ground.webp", plan: { ...plan, plots: plan.plots.slice(1) } } };
    screen = new CampScreen(partsWith(short));
    const element = screen.render(model, () => undefined);
    await settle();
    expect(settings[0]?.setting.plan).toEqual(plan);
    expect(settings[0]?.setting.art.ground).toBeNull();
    expect(element.querySelector(".camp-ground.plain")).not.toBeNull();
    expect(element.querySelectorAll("[data-plot]")).toHaveLength(ids.length);
  });

  it("switches to another kind of scene, remembers the choice, and keeps one scene between redraws", async () => {
    screen = new CampScreen(partsWith(NO_CAMP_ART));
    const element = screen.render(model, () => undefined);
    await settle();
    screen.render(model, () => undefined);
    expect(settings.map((made) => made.kind)).toEqual(["painted"]);
    element.querySelector<HTMLButtonElement>('[data-kind="3d"]')?.click();
    await settle();
    expect(remembered).toEqual(["3d"]);
    expect(settings.map((made) => made.kind)).toEqual(["painted", "3d"]);
    expect(element.querySelector('[data-kind="3d"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(element.querySelectorAll('[data-testid="camp-scene"]')).toHaveLength(1);
    element.querySelector<HTMLButtonElement>('[data-kind="3d"]')?.click();
    expect(remembered).toEqual(["3d"]);
  });

  it("drops a scene that finishes loading after the player switched away from it", async () => {
    let release = () => undefined as void;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    screen = new CampScreen(partsWith(NO_CAMP_ART, { kinds: [recording("painted", slow), recording("3d")] }));
    const element = screen.render(model, () => undefined);
    element.querySelector<HTMLButtonElement>('[data-kind="3d"]')?.click();
    await settle();
    release();
    await settle();
    expect(settings.map((made) => made.kind)).toEqual(["3d"]);
  });

  it("starts on the first kind when the one remembered is no longer offered", async () => {
    screen = new CampScreen(partsWith(NO_CAMP_ART, { chosen: "gone" }));
    const element = screen.render(model, () => undefined);
    await settle();
    expect(element.querySelector('[data-kind="painted"]')?.getAttribute("aria-pressed")).toBe("true");
  });

  it("closes the open card on Escape", async () => {
    screen = new CampScreen(partsWith(NO_CAMP_ART));
    const element = screen.render(model, () => undefined);
    await settle();
    element.querySelector<HTMLButtonElement>('[data-plot="gaping-jaw"]')?.click();
    expect(element.querySelector(".camp-card")).not.toBeNull();
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(element.querySelector(".camp-card")).toBeNull();
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(element.querySelector(".camp-card")).toBeNull();
  });
});
