// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Intent } from "../../../../src/application/view/intent";
import { mapModel } from "../../../../src/application/view/mapModel";
import type { SpreadMap } from "../../../../src/presentation/dom/map/hellMapView";
import { waysOn } from "../board/sheetFixtures";
import { context, newCampaign, run } from "../../support/fixtures";

const ctx = context();
const model = mapModel(run(newCampaign(ctx), { type: "goTo", phase: "map" }, ctx), ctx);
const [open, shut] = model.levels as [(typeof model.levels)[number], (typeof model.levels)[number]];
const [ferry, pawnshops] = open.districts as [(typeof open.districts)[number], (typeof open.districts)[number]];

let intents: Intent[];
let spread: SpreadMap;
/** Tells the map that the page has laid it out. */
let laidOut: (() => void)[];

const show = (shown = model, lookedAt: string | null = null) => {
  spread = waysOn().map.spread(shown, (intent) => intents.push(intent), {
    lookedAt,
    relicSlot: (className, lootId) => Object.assign(document.createElement("span"), { className, title: lootId }),
  });
  document.body.replaceChildren(spread.element);
};
const at = (selector: string) => spread.element.querySelector<HTMLElement>(selector) as HTMLElement;
const district = (id: string) => at(`[data-district="${id}"]`);
const level = (id: string) => at(`[data-level="${id}"]`);
const key = (id: string) => at(`[data-key="${id}"]`);
const told = () => at(".hell-map-told").textContent;
const wayOn = () => at(".ways-right").querySelector("button");
const pressed = () => [...spread.element.querySelectorAll<HTMLElement>('[aria-pressed="true"]')].map(({ dataset }) => dataset["district"] ?? dataset["level"]);

beforeEach(() => {
  intents = [];
  laidOut = [];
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
  it("names every level, and every district of those that are open, each with how dangerous it is", () => {
    expect(model.levels.map(({ levelId }) => level(levelId).textContent)).toEqual(model.levels.map(({ name }) => name));
    expect([...spread.element.querySelectorAll<HTMLElement>("[data-district]")].map(({ dataset }) => dataset["district"])).toEqual(open.districts.map(({ districtId }) => districtId));
    for (const { districtId, name, danger } of open.districts) {
      expect(district(districtId).textContent).toContain(name);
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

  it("looks at one thing at a time, by its name or by the thing itself", () => {
    district(ferry.districtId).click();
    at(`[data-covers="district ${pawnshops.districtId}"]`).click();
    expect(pressed()).toEqual([pawnshops.districtId]);
    expect(told()).not.toContain(ferry.about);
    expect(spread.element.querySelectorAll(".ways-right button")).toHaveLength(1);
  });

  it("says of a level that is shut what bars the way and what would open it, and leads nowhere", () => {
    district(ferry.districtId).click();
    for (const look of [level(shut.levelId), at(`[data-covers="level ${shut.levelId}"]`), key(shut.levelId)]) {
      look.click();
      for (const words of [shut.shut?.barrier, shut.shut?.key.name, shut.shut?.why, shut.shut?.where]) expect(told()).toContain(words);
      expect(at(`.hell-map-told [title="${shut.shut?.key.lootId}"]`)).not.toBeNull();
      expect(wayOn()).toBeNull();
      expect(pressed()).toEqual([shut.levelId]);
      level(open.levelId).click();
    }
    expect(level(shut.levelId).classList).toContain("shut");
    expect(level(open.levelId).classList).not.toContain("shut");
  });

  it("shows on every level that is shut, and on no other, the relic it needs, or that the band has it", () => {
    const slips = () => [...spread.element.querySelectorAll<HTMLElement>("[data-key]")];
    const barred = model.levels.filter((each) => each.shut);
    expect(slips().map(({ dataset }) => dataset["key"])).toEqual(barred.map(({ levelId }) => levelId));
    for (const { levelId, shut: bar } of barred) {
      expect(key(levelId).textContent).toContain(bar?.key.name);
      expect(key(levelId).querySelector(`[title="${bar?.key.lootId}"]`)).not.toBeNull();
      expect(level(levelId).getAttribute("aria-label")).toContain(bar?.key.name);
    }
    const needed = key(shut.levelId).textContent;
    show({ ...model, levels: [open, { ...shut, shut: { ...shut.shut!, key: { ...shut.shut!.key, isKept: true } } }] });
    expect(key(shut.levelId).textContent).not.toBe(needed);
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
    show(model, spread.lookedAt());
    expect(pressed()).toEqual([pawnshops.districtId]);
    expect(told()).toContain(pawnshops.raid.name);
    show(model, "nowhere");
    expect(pressed()).toEqual([open.levelId]);
  });

  it("keeps the way shut, and says why, while nobody can go", () => {
    const reason = "Nobody is fit";
    const closed = { ...ferry, raid: { ...ferry.raid, action: { ...ferry.raid.action, enabled: false, reason } } };
    show({ ...model, levels: [{ ...open, districts: [closed] }] }, ferry.districtId);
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
