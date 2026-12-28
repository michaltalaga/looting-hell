// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CampPictures, CampSetting } from "../../../../../src/presentation/camp/campScene";
import { pictureOfWeapon } from "../../../../../src/presentation/camp/pictured";
import { CardsAhead } from "../../../../../src/presentation/camp/pictures/cardsAhead";
import type { CardMaker } from "../../../../../src/presentation/camp/pictures/cardsAhead";
import { PageSurface } from "../../../../../src/presentation/dom/ui/pageSurface";
import type { PictureRoom, PictureSize } from "../../../../../src/presentation/ui/piece";
import { card, section } from "../../../../../src/presentation/ui/pieces";
import { Place } from "../../../../../src/presentation/ui/place";
import { LOOK, PICTURES } from "../campFixtures";

/** How wide every picture's place is; none can be seen at 0. */
let wide: number;
let asked: { readonly weapon: string; readonly room: PictureRoom }[];
let page: HTMLElement;
let camp: Place;
/** What was told each time that changed. */
let said: boolean[];
let ahead: CardsAhead;

const pictures: CampPictures = {
  ...PICTURES,
  weapon: (_look, weapon, room) => {
    asked.push({ weapon, room });
    return Promise.resolve(`${weapon}.png`);
  },
};
const setting: CampSetting = { look: LOOK, pictures };
const cardOf = (...weapons: readonly string[]): CardMaker => (now) => card({ name: "card" }, ...weapons.map((weapon) => pictureOfWeapon(now, weapon, { name: "tile" })));
const askedFor = () => asked.map(({ weapon, room }): readonly [string, PictureSize | null] => [weapon, room.sizeNow()]);

beforeEach(() => {
  vi.useFakeTimers();
  wide = 60;
  asked = [];
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function(this: HTMLElement) {
    // Only what is on the page has a size, and only right over the camp the one it will have.
    return this.closest(".screen.camp > .camp-hud > .camp-card-slot") && this.isConnected ? wide : 0;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(40);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, wide * 10, 400));
  page = document.createElement("main");
  document.body.append(page);
  camp = new Place();
  new PageSurface(page).show({ ...section({ name: "screen camp" }), place: camp });
  said = [];
  ahead = new CardsAhead(camp, () => new Promise((resolve) => setTimeout(resolve, 10)), () => said.push(ahead.areReady));
});

afterEach(() => {
  ahead.stop();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the pictures of the camp's cards, had ready", () => {
  it("are asked for in the sizes of their places before any card is open, the first card's first, with nothing left on the page", async () => {
    ahead.haveReady(setting, [cardOf("ladle", "mallet"), cardOf("cleaver")]);
    expect(ahead.areReady).toBe(false);
    await vi.advanceTimersByTimeAsync(10);
    expect(askedFor()).toEqual([["ladle", { width: 60, height: 40 }], ["mallet", { width: 60, height: 40 }]]);
    await vi.advanceTimersByTimeAsync(10);
    expect(askedFor().at(-1)).toEqual(["cleaver", { width: 60, height: 40 }]);
    expect(said).toEqual([true]);
    expect(asked.every(({ room }) => room.isAhead && room.isWanted())).toBe(true);
    expect(page.children).toHaveLength(1);
  });

  it("are none of a place that can't be seen", async () => {
    wide = 0;
    ahead.haveReady(setting, [cardOf("ladle")]);
    await vi.runAllTimersAsync();
    expect(asked).toEqual([]);
  });

  it("aren't wanted any more once the player goes elsewhere, nor those of before once there are others", async () => {
    ahead.haveReady(setting, [cardOf("ladle"), cardOf("mallet")]);
    await vi.advanceTimersByTimeAsync(10);
    ahead.haveReady(setting, [cardOf("cleaver"), cardOf("bow")]);
    await vi.advanceTimersByTimeAsync(10);
    expect(asked.map(({ weapon, room }) => [weapon, room.isWanted()])).toEqual([["ladle", false], ["cleaver", true]]);
    ahead.stop();
    await vi.runAllTimersAsync();
    expect(asked.map(({ weapon, room }) => [weapon, room.isWanted()])).toEqual([["ladle", false], ["cleaver", false]]);
    expect(ahead.areReady).toBe(false);
  });

  it("are asked for anew once the screen rests at another size, for as long as the player is there", async () => {
    ahead.haveReady(setting, [cardOf("ladle")]);
    await vi.runAllTimersAsync();
    wide = 90;
    for (let drag = 0; drag < 3; drag += 1) {
      camp.resized();
      await vi.advanceTimersByTimeAsync(50);
    }
    expect(asked).toHaveLength(1);
    await vi.runAllTimersAsync();
    expect(askedFor()).toEqual([["ladle", { width: 60, height: 40 }], ["ladle", { width: 90, height: 40 }]]);
    expect(said).toEqual([true, false, true]);
    ahead.stop();
    wide = 60;
    camp.resized();
    await vi.runAllTimersAsync();
    expect(asked).toHaveLength(2);
  });
});
