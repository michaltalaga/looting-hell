// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapModel } from "../../../../src/application/presenters/mapModel";
import type { Intent } from "../../../../src/application/view/intent";
import type { MapChange, MapHand, NewOnMap } from "../../../../src/presentation/dom/map/mapHand";
import type { MapShown, SpreadMap } from "../../../../src/presentation/dom/map/spreadMap";
import { line } from "../../../../src/presentation/ui/pieces";
import { context, newCampaign, run } from "../../support/fixtures";
import { paintedMap } from "../board/sheetFixtures";

const ctx = context();
const camp = newCampaign(ctx);
const mapOf = (more: Partial<typeof camp.warband> = {}) => mapModel(run({ ...camp, warband: { ...camp.warband, ...more } }, { type: "goTo", phase: "map" }, ctx), ctx);
const model = mapOf();
const wayFound = mapOf({ missionsDone: ["toll-gate", "cold-ovens"] });
const wayFits = mapOf({ stash: [{ lootId: "toe-of-st-servatius", amount: 1 }] });
const inDis = mapOf({ waysOpened: ["dis"] });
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
    return { isHidden: new Promise((resolve) => (hide = resolve)), begin: () => (begun += 1) };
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
const roll = () => at(".hell-map-roll");
const slip = () => at(".hell-map-key");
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
    show(inDis);
    expect(inDis.levels.map(({ levelId }) => level(levelId).textContent)).toEqual(inDis.levels.map(({ name }) => name));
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

  it("looks at one thing at a time, by its mark or by the thing itself", () => {
    district(ferry.districtId).click();
    at(`[data-covers="district ${pawnshops.districtId}"]`).click();
    expect(pressed()).toEqual([pawnshops.districtId]);
    expect(told()).not.toContain(ferry.about);
    expect(page().querySelectorAll(".ways-right button")).toHaveLength(1);
  });

  it("is still rolled up below the deepest level the band gets into, and says of that no more than that nobody knows the way", () => {
    expect(slip()).toBeNull();
    roll().click();
    expect(told()).toContain(model.below?.unknown.about);
    expect(pressed()).toEqual([model.below?.levelId]);
    expect(wayOn()).toBeNull();
    expect(intents).toEqual([]);
    for (const { name } of ctx.theme.hell!.slice(1)) expect(page().outerHTML).not.toContain(name);
  });

  it("bears on that roll the relic the way takes once it is found, and tells of it, but leads nowhere", () => {
    show(wayFound);
    const way = wayFound.below!.way!;
    expect(pressed(), "looks at the first level all the same").toEqual([open.levelId]);
    expect(slip().textContent).toContain(way.key.name);
    expect(slip().querySelector(`[data-loot="${way.key.lootId}"]`)).not.toBeNull();
    expect(roll().getAttribute("aria-label")).toContain(way.key.name);
    roll().click();
    for (const words of [way.heading, way.barrier, way.key.name, way.why, way.where]) expect(told()).toContain(words);
    expect(at(`.hell-map-told [data-loot="${way.key.lootId}"]`)).not.toBeNull();
    expect(wayOn()).toBeNull();
    expect(intents).toEqual([]);
  });

  it("shows whoever has the relic the way first, and opens it by a click on it or by the button", () => {
    show(wayFits);
    expect(pressed()).toEqual(["dis"]);
    expect(slip().classList).toContain("fits");
    wayOn()?.click();
    district(ferry.districtId).click();
    roll().click();
    expect(intents).toEqual([{ type: "openWay", levelId: "dis" }, { type: "openWay", levelId: "dis" }]);
    // What was opened is what the player looks at next.
    show(inDis, spread.shown());
    expect(pressed()).toEqual(["dis"]);
    expect(told()).toContain(inDis.levels[1]?.about);
  });

  it("unrolls as it is taken out and as a level more is open, and lies still when it is only drawn again", () => {
    const unrolls = () => at(".hell-map-sheet").classList.contains("unrolls");
    expect(unrolls()).toBe(true);
    const before = spread.shown();
    show(model, before);
    expect(unrolls()).toBe(false);
    show(inDis, before);
    expect(unrolls()).toBe(true);
  });

  it("has a level drawn on it as it is opened, its name and its districts, and nothing that was there before", () => {
    const before = spread.shown();
    show(inDis);
    show(inDis, spread.shown());
    expect(put, "neither as the map is taken out nor as it is only drawn again").toEqual([]);
    show(inDis, before);
    expect(put).toHaveLength(1);
    expect(put[0]?.names).toEqual([level("dis")]);
    expect(put[0]?.marks).toEqual(inDis.levels[1]?.districts.map(({ districtId }) => district(districtId)));
    expect(page().contains(put[0]?.sheet ?? null)).toBe(true);
  });

  it("is whole once its pictures are there and nothing on it gives away what is to be drawn, and has nothing move before it begins", async () => {
    const waits = () => at(".hell-map-sheet").classList.contains("waits");
    let isWhole = false;
    show(inDis, spread.shown());
    void spread.isWhole.then(() => (isWhole = true));
    await new Promise((resolve) => setTimeout(resolve));
    expect([isWhole, waits(), begun]).toEqual([false, true, 0]);
    hide();
    await spread.isWhole;
    expect([waits(), begun]).toEqual([true, 0]);
    spread.begin();
    expect([waits(), begun]).toEqual([false, 1]);
  });

  it("has the next level got ready to be drawn only once its way can be opened", () => {
    show(wayFound);
    expect(prepared).toEqual([]);
    show(wayFits);
    expect(prepared).toHaveLength(1);
    show(inDis, spread.shown());
    expect(put[0]?.change).toEqual(prepared[0]);
  });

  it("shows no more of its picture than the band knows, and is drawn on from that", () => {
    const picture = () => page().querySelector<HTMLImageElement>(".hell-map-spread .hell-map-picture")?.getAttribute("src");
    expect(picture()).toBe("outskirts.webp");
    show(inDis, spread.shown());
    expect(picture()).toBe("dis.webp");
    expect(put[0]?.change).toMatchObject({ was: "outskirts.webp", is: "dis.webp" });
  });

  it("begins as large and as far unrolled as the map before it was, or it would be seen to jump", () => {
    const sizes = (when: "" | "-before") => ["--foot", "--roll", "--tall"].map((size) => at(".hell-map-sheet").style.getPropertyValue(size + when));
    const lay = sizes("");
    show(inDis, spread.shown());
    expect(sizes("-before")).toEqual(lay);
    expect(sizes(""), "and goes on from there").not.toEqual(lay);
  });

  it("has no roll left at the bottom of hell, once the last of it has run out", () => {
    const bottom = mapOf({ waysOpened: ctx.theme.hell!.map(({ id }) => id) });
    show(bottom);
    expect(roll()).toBeNull();
    show(bottom, { lookedAt: null, deepest: "dis" });
    expect(roll().classList).toContain("running-out");
    expect(roll().matches("button")).toBe(false);
    show(bottom, spread.shown());
    expect(roll()).toBeNull();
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
    // The picture of the tests is 100 wide, and everything on it within 10 of its corner.
    expect([light.style.width, light.style.height]).toEqual(["30px", "30px"]);
    vi.restoreAllMocks();
  });
});
