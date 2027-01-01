// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapModel } from "../../../../src/application/presenters/mapModel";
import type { Intent } from "../../../../src/application/view/intent";
import type { MapChange, MapHand, NewOnMap } from "../../../../src/presentation/dom/map/mapHand";
import type { MapShown, SpreadMap } from "../../../../src/presentation/dom/map/spreadMap";
import { line } from "../../../../src/presentation/ui/pieces";
import { context, newCampaign, run } from "../../support/fixtures";
import { MAP_PICTURE, paintedMap } from "../board/sheetFixtures";

const ctx = context();
const camp = newCampaign(ctx);
const mapOf = (more: Partial<typeof camp.warband> = {}) => mapModel(run({ ...camp, warband: { ...camp.warband, ...more } }, { type: "goTo", phase: "map" }, ctx), ctx);
const model = mapOf();
const wayFound = mapOf({ missionsDone: ["toll-gate", "cold-ovens"] });
const wayFits = mapOf({ stash: [{ lootId: "toe-of-st-servatius", amount: 1 }] });
const inTheStorm = mapOf({ waysOpened: ["the-storm"] });
const [open] = model.levels as [(typeof model.levels)[number]];
const [ferry, pawnshops] = open.districts as [(typeof open.districts)[number], (typeof open.districts)[number]];

let intents: Intent[];
let spread: SpreadMap;
/** Tells the map that the page has laid it out. */
let laidOut: (() => void)[];
/** What the hand that draws on the map was told to get ready, and to put on it. */
let prepared: MapChange[];
let put: NewOnMap[];
let begun: number;
/** Keeps that what is to come is hidden. */
let hide: () => void;
const hand: MapHand = {
  prepare: (_, change) => void prepared.push(change),
  put(what) {
    put.push(what);
    return { isHidden: new Promise((resolve) => (hide = resolve)), begin: () => ((begun += 1), Promise.resolve()) };
  },
};

const show = (shown = model, before: MapShown | null = null) => {
  spread = paintedMap(hand).spread(shown, (intent) => intents.push(intent), {
    before,
    relicSlot: (name, lootId) => line({ name, marks: { loot: lootId } }),
  });
  document.body.replaceChildren(page());
};
/** The map as it is on the page. */
const page = () => spread.element;
const at = (selector: string) => page().querySelector<HTMLElement>(selector) as HTMLElement;
const district = (id: string) => at(`[data-district="${id}"]`);
const level = (id: string) => at(`[data-level="${id}"]`);
const seal = () => at(".hell-map-below");
const told = () => at(".hell-map-told").textContent;
const wayOn = () => at(".ways-right").querySelector("button");
const pressed = () => [...page().querySelectorAll<HTMLElement>('[aria-pressed="true"]')].map(({ dataset }) => dataset["district"] ?? dataset["level"] ?? dataset["below"]);

beforeEach(() => {
  intents = [];
  laidOut = [];
  prepared = [];
  put = [];
  begun = 0;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly tell: () => void;
      constructor(tell: () => void) {
        this.tell = tell;
      }
      observe(): void {
        laidOut.push(this.tell);
      }
    },
  );
  show();
});
afterEach(() => vi.unstubAllGlobals());

describe("the map of hell", () => {
  it("names every level the band gets into, and marks every district there, which says its name and how dangerous it is", () => {
    show(inTheStorm);
    expect(inTheStorm.levels.map(({ levelId }) => level(levelId).textContent)).toEqual(inTheStorm.levels.map(({ name }) => name));
    show();
    expect(model.levels.map(({ levelId }) => level(levelId).textContent)).toEqual(model.levels.map(({ name }) => name));
    expect([...page().querySelectorAll<HTMLElement>("[data-district]")].map(({ dataset }) => dataset["district"])).toEqual(open.districts.map(({ districtId }) => districtId));
    for (const { districtId, name, danger } of open.districts) {
      expect(district(districtId).textContent).toBe(name);
      for (const words of [name, danger.label]) expect(district(districtId).getAttribute("aria-label")).toContain(words);
      expect(district(districtId).querySelectorAll(".danger-marks svg")).toHaveLength(danger.marks);
    }
  });

  it("tells of the first level before anything is looked at, and has no way on yet", () => {
    expect(told()).toContain(open.about);
    expect(pressed()).toEqual([open.levelId]);
    expect(wayOn()).toBeNull();
  });

  it("tells what goes on in the district that is clicked, and leads there", () => {
    district(ferry.districtId).click();
    for (const words of [ferry.name, ferry.about, ferry.raid.name, ferry.raid.description]) expect(told()).toContain(words);
    expect(pressed()).toEqual([ferry.districtId]);
    expect(intents).toEqual([]);
    wayOn()?.click();
    expect(intents).toEqual([{ type: "chooseMission", missionId: ferry.raid.missionId }]);
  });

  it("draws what the camp waits for beside where it is to be had, and on what is told of that district", () => {
    const sought = { lootId: "cooks-cauldron", name: "Cook's cauldron" };
    show({ ...model, levels: [{ ...open, districts: open.districts.map((each) => (each === pawnshops ? { ...each, sought } : each)) }] });
    const drawnIn = (element: HTMLElement) => [...element.querySelectorAll<HTMLElement>("[data-loot]")].map(({ dataset }) => dataset["loot"]);
    expect(drawnIn(district(pawnshops.districtId))).toEqual([sought.lootId]);
    expect(drawnIn(district(ferry.districtId))).toEqual([]);
    for (const said of [district(pawnshops.districtId).textContent, district(pawnshops.districtId).getAttribute("aria-label")]) expect(said).toContain(sought.name);
    district(pawnshops.districtId).click();
    expect(drawnIn(at(".hell-map-told"))).toEqual([sought.lootId]);
    district(ferry.districtId).click();
    expect(drawnIn(at(".hell-map-told"))).toEqual([]);
  });

  it("looks at one thing at a time, by its mark or by the thing itself", () => {
    district(ferry.districtId).click();
    at(`[data-covers="district ${pawnshops.districtId}"]`).click();
    expect(pressed()).toEqual([pawnshops.districtId]);
    expect(told()).not.toContain(ferry.about);
    expect(page().querySelectorAll(".ways-right button")).toHaveLength(1);
  });

  it("is still folded up below the deepest level the band gets into, and says of that no more than that nobody knows the way", () => {
    seal().click();
    expect(told()).toContain(model.below?.unknown.about);
    expect(seal().getAttribute("aria-label")).toBe(model.below?.unknown.heading);
    expect(pressed()).toEqual([model.below?.levelId]);
    expect(wayOn()).toBeNull();
    expect(intents).toEqual([]);
    for (const { name } of ctx.theme.hell!.slice(1)) expect(page().outerHTML).not.toContain(name);
  });

  it("says of its seal which relic breaks it once the way is found, and tells of that, but leads nowhere", () => {
    show(wayFound);
    const way = wayFound.below!.way!;
    expect(pressed(), "looks at the first level all the same").toEqual([open.levelId]);
    expect(seal().getAttribute("aria-label")).toContain(way.key.name);
    seal().click();
    for (const words of [way.heading, way.barrier, way.key.name, way.why, way.where]) expect(told()).toContain(words);
    expect(at(`.hell-map-told [data-loot="${way.key.lootId}"]`)).not.toBeNull();
    expect(wayOn()).toBeNull();
    expect(intents).toEqual([]);
  });

  it("shows whoever has the relic the way first, and opens it by a click on it or by the button", () => {
    show(wayFits);
    expect(pressed()).toEqual(["the-storm"]);
    expect(seal().classList).toContain("fits");
    wayOn()?.click();
    district(ferry.districtId).click();
    seal().click();
    expect(intents).toEqual([{ type: "openWay", levelId: "the-storm" }, { type: "openWay", levelId: "the-storm" }]);
    // What was opened is what the player looks at next.
    show(inTheStorm, spread.shown());
    expect(pressed()).toEqual(["the-storm"]);
    expect(told()).toContain(inTheStorm.levels[1]?.about);
  });

  it("has a level drawn on it as it is opened, its name and its districts, and nothing that was there before", () => {
    const before = spread.shown();
    show(inTheStorm);
    show(inTheStorm, spread.shown());
    expect(put, "neither as the map is taken out nor as it is only drawn again").toEqual([]);
    show(inTheStorm, before);
    expect(put).toHaveLength(1);
    expect(put[0]?.names).toEqual([level("the-storm")]);
    expect(put[0]?.marks).toEqual(inTheStorm.levels[1]?.districts.map(({ districtId }) => district(districtId)));
    expect(page().contains(put[0]?.sheet ?? null)).toBe(true);
  });

  it("is whole once its pictures are there and nothing on it gives away what is to be drawn, and has nothing move before it begins", async () => {
    const waits = () => at(".hell-map-sheet").classList.contains("waits");
    let isWhole = false;
    show(inTheStorm, spread.shown());
    void spread.isWhole.then(() => (isWhole = true));
    await new Promise((resolve) => setTimeout(resolve));
    expect([isWhole, waits(), begun]).toEqual([false, true, 0]);
    hide();
    await spread.isWhole;
    expect([waits(), begun]).toEqual([true, 0]);
    spread.begin();
    await Promise.resolve();
    expect([waits(), begun]).toEqual([false, 1]);
  });

  it("gives way with something to see only to a map with a level more, for a band that has the relic", async () => {
    const givesWay = async (to: MapShown) => {
      await spread.giveWay(to, document.createElement("div"));
      return page().classList.contains("gives-way");
    };
    const deeper = { ...spread.shown(), deepest: "the-storm" };
    expect(await givesWay(deeper), "without the relic").toBe(false);
    show(wayFits);
    expect(await givesWay(spread.shown()), "only drawn again").toBe(false);
    expect(await givesWay(deeper)).toBe(true);
  });

  it("has the next level got ready to be drawn only once its way can be opened", () => {
    show(wayFound);
    expect(prepared).toEqual([]);
    show(wayFits);
    expect(prepared).toHaveLength(1);
    show(inTheStorm, spread.shown());
    expect(put[0]?.change).toEqual(prepared[0]);
  });

  it("shows no more of its picture than the band knows, and is drawn on from that", () => {
    const picture = () => page().querySelector<HTMLImageElement>(".hell-map-spread .hell-map-picture")?.getAttribute("src");
    expect(picture()).toBe("outskirts.webp");
    show(inTheStorm, spread.shown());
    expect(picture()).toBe("the-storm.webp");
    expect(put[0]?.change).toMatchObject({ was: "outskirts.webp", is: "the-storm.webp" });
  });

  it("has nothing folded any more at the bottom of hell", () => {
    show(mapOf({ waysOpened: ctx.theme.hell!.map(({ id }) => id) }));
    expect(seal()).toBeNull();
  });

  it("goes back to the camp by its button and by a click beside the map, but not by one on it", () => {
    at(".hell-map-sheet").click();
    at(".hell-map-told").click();
    expect(intents).toEqual([]);
    at(".hell-map-room").click();
    at(".ways-left button").click();
    expect(intents).toEqual([model.back.intent, model.back.intent]);
  });

  it("is still looked at in the same place when it is spread out again, unless that is gone", () => {
    district(pawnshops.districtId).click();
    show(model, spread.shown());
    expect(pressed()).toEqual([pawnshops.districtId]);
    expect(told()).toContain(pawnshops.raid.name);
    show(model, { ...spread.shown(), lookedAt: "nowhere" });
    expect(pressed()).toEqual([open.levelId]);
  });

  it("keeps the way shut, and says why, while nobody can go", () => {
    const reason = "Nobody is fit";
    const closed = { ...ferry, raid: { ...ferry.raid, action: { ...ferry.raid.action, enabled: false, reason } } };
    show({ ...model, levels: [{ ...open, districts: [closed] }] }, { ...spread.shown(), lookedAt: ferry.districtId });
    expect(told()).toContain(reason);
    wayOn()?.click();
    expect(intents).toEqual([]);
  });

  it("lays its lights over the picture as large as the page shows it", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
    const light = at(`[data-covers="district ${ferry.districtId}"]`);
    for (const tell of laidOut) tell();
    // Every district of the tests' picture is within 10 of its corner.
    const reaches = `${(10 * 300) / MAP_PICTURE.wide}px`;
    expect([light.style.width, light.style.height]).toEqual([reaches, reaches]);
    vi.restoreAllMocks();
  });
});
