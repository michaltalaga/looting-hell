// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Intent } from "../../../../src/application/view/intent";
import type { MusterScreenModel } from "../../../../src/application/view/viewModel";
import { CampStyles } from "../../../../src/presentation/camp/campStyles";
import { musterCards } from "../../../../src/presentation/muster/musterCards";
import { MusterScreen } from "../../../../src/presentation/muster/musterScreen";
import type { MusterPlace, MusterViewMaker } from "../../../../src/presentation/muster/musterView";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";
import { paragraph } from "../../../../src/presentation/ui/pieces";
import { style, twoLooks } from "../camp/campFixtures";
import { choice, hurt, muster } from "./musterModels";
import { parchments } from "../board/sheetFixtures";

/** Longer than the band takes to go dark, in ms. */
const DARK = 1000;

let told: string[];
let intents: Intent[];
let place: MusterPlace;
let look: ReturnType<typeof twoLooks>;
let screen: MusterScreen;
let page: PageSurface;
/** Has those who set out been seen for long enough. */
let arrive: () => void;

/** A view that writes down what it is told. */
const written: MusterViewMaker = (_setting, given) => {
  place = given;
  told.push("made");
  return {
    piece: paragraph({}),
    show: (choices) => told.push(choices.filter(({ checked }) => checked).map(({ fighterId }) => fighterId).join() || "nobody"),
    setOut: () => new Promise((resolve) => {
      told.push("sets out");
      arrive = resolve;
    }),
    dispose: () => told.push("gone"),
  };
};
const using = (load: () => Promise<MusterViewMaker>) => {
  look = twoLooks();
  screen = new MusterScreen(parchments(), new CampStyles([{ ...style("3d"), muster: load }, { ...style("pixel"), muster: load }], look), musterCards);
};
/** Draws the screen, and lets the view load. */
const show = async (model: MusterScreenModel, inBattle = false) => {
  page.show(screen.show(model, (intent) => intents.push(intent), inBattle));
  await vi.advanceTimersByTimeAsync(0);
};
/** Has those picked set out, and tells whether that is over. */
const overOnceSetOut = () => {
  let isOver = false;
  void screen.setOut().then(() => {
    isOver = true;
  });
  return () => isOver;
};
const isSettingOut = () => document.querySelector(".muster")!.classList.contains("setting-out");
const BAND = [choice("a", { leader: true }), choice("b"), hurt("c")];
const WITH_B = [choice("a", { leader: true }), choice("b", { checked: true }), hurt("c")];

beforeEach(() => {
  vi.useFakeTimers();
  told = [];
  intents = [];
  document.body.replaceChildren();
  page = new PageSurface(document.body);
  using(() => Promise.resolve(written));
});
afterEach(() => {
  screen.dispose();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the screen a team is picked on", () => {
  it("keeps one view of the band from redraw to redraw, telling it who goes", async () => {
    await show(muster(BAND));
    const view = document.querySelector(".muster-stage p");
    await show(muster(WITH_B));
    expect(told).toEqual(["made", "nobody", "b"]);
    expect(document.querySelector(".muster-stage p")).toBe(view);
  });

  it("shows the band as it is by the time its view has loaded", async () => {
    let load: () => void = () => undefined;
    using(() => new Promise((resolve) => (load = () => resolve(written))));
    await show(muster(BAND));
    await show(muster(WITH_B));
    expect(told).toEqual([]);
    load();
    await vi.advanceTimersByTimeAsync(0);
    expect(told).toEqual(["made", "b"]);
  });

  it("gives the view the room left for the band and the mission's sheet over it, and passes on whom the player clicks", async () => {
    await show(muster(BAND));
    const { room, sheet } = place;
    await show(muster(WITH_B));
    const where = { left: 18, top: 12, right: 334, bottom: 282 };
    vi.spyOn(document.querySelector('[data-testid="muster-mission"]')!, "getBoundingClientRect").mockReturnValue(new DOMRect(where.left, where.top, 316, 270));
    vi.spyOn(document.querySelector(".muster-room")!, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1366, 500));
    expect(sheet.box).toEqual(where);
    expect(room.box).toMatchObject({ right: 1366 });
    place.press(BAND[1]!);
    expect(intents).toEqual([{ type: "toggleMuster", fighterId: "b" }]);
  });

  it("asks who goes only until somebody is picked", async () => {
    await show(muster(BAND, { ask: "Click somebody" }));
    expect(document.querySelector(".muster-question")?.textContent).toContain("Click somebody");
    await show(muster(WITH_B));
    expect(document.querySelector(".muster-question")).toBeNull();
  });

  it("writes the bill on the mission's parchment", async () => {
    await show(muster(BAND));
    const parchment = document.querySelector('[data-testid="muster-mission"]');
    expect(parchment?.textContent).toContain("Raid the mill");
    expect(parchment?.querySelector('[data-testid="mission-cost"]')?.textContent).toBe("9 gold");
  });

  it("leaves nothing but the picture as those picked set out, until they have been seen, also when it is drawn again meanwhile", async () => {
    await show(muster(WITH_B));
    const isOver = overOnceSetOut();
    expect(told.at(-1)).toBe("sets out");
    expect(isSettingOut()).toBe(true);
    await show(muster(WITH_B));
    expect(isSettingOut()).toBe(true);
    expect(isOver()).toBe(false);
    arrive();
    await vi.advanceTimersByTimeAsync(0);
    expect(isOver()).toBe(true);
  });

  it.each([
    ["a click", () => document.querySelector(".muster-stage")!.dispatchEvent(new Event("pointerdown", { bubbles: true }))],
    ["a key", () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))],
  ])("takes %s for enough of the walk", async (_, press) => {
    await show(muster(WITH_B));
    const isOver = overOnceSetOut();
    await vi.advanceTimersByTimeAsync(0);
    expect(isOver()).toBe(false);
    press();
    await vi.advanceTimersByTimeAsync(0);
    expect(isOver()).toBe(true);
  });

  it("gives the keys back to the page once they have set out", async () => {
    await show(muster(WITH_B));
    overOnceSetOut();
    arrive();
    await vi.advanceTimersByTimeAsync(0);
    const key = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.body.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(false);
  });

  it("keeps nobody waiting for a band that isn't shown yet, and is itself again after the battle", async () => {
    using(() => new Promise(() => undefined));
    await show(muster(WITH_B));
    await screen.setOut();
    using(() => Promise.resolve(written));
    await show(muster(WITH_B));
    overOnceSetOut();
    arrive();
    await show(muster(WITH_B), true);
    await vi.advanceTimersByTimeAsync(DARK);
    await show(muster(WITH_B));
    expect(isSettingOut()).toBe(false);
  });

  it("keeps the band in sight while it goes dark on the way into a battle, then lets go of it, once", async () => {
    await show(muster(WITH_B));
    await show(muster(WITH_B), true);
    expect(told).not.toContain("gone");
    await vi.advanceTimersByTimeAsync(DARK);
    expect(told.at(-1)).toBe("gone");
    screen.dispose();
    expect(told.filter((each) => each === "gone")).toHaveLength(1);
  });

  it("shows the band anew when nothing came of the battle", async () => {
    await show(muster(WITH_B));
    await show(muster(WITH_B), true);
    await vi.advanceTimersByTimeAsync(DARK);
    await show(muster(WITH_B));
    expect(told.slice(-2)).toEqual(["made", "b"]);
  });

  it("lets go of the band once the player turns to something else, also of one still loading", async () => {
    await show(muster(BAND));
    screen.dispose();
    expect(told.at(-1)).toBe("gone");
    page.show(screen.show(muster(BAND), () => undefined));
    screen.dispose();
    await vi.advanceTimersByTimeAsync(0);
    expect(told.filter((each) => each === "made")).toHaveLength(1);
  });

  it("draws the band anew in another style, or another band", async () => {
    await show(muster(BAND));
    look.choose("pixel");
    await show(muster(BAND));
    await show(muster(BAND, { warbandType: "company" }));
    expect(told).toEqual(["made", "nobody", "gone", "made", "nobody", "gone", "made", "nobody"]);
  });

  it("stands cards in for a view that can't be drawn, to be clicked as the view is", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    using(() => Promise.reject(new Error("no 3D")));
    await show(muster(BAND));
    const cards = document.querySelectorAll<HTMLButtonElement>(".muster-stage [data-fighter]");
    expect(cards).toHaveLength(3);
    cards[1]?.click();
    expect(intents).toEqual([{ type: "toggleMuster", fighterId: "b" }]);
    await show(muster(WITH_B));
    expect(document.querySelectorAll(".muster-stage [data-fighter]")[1]).toBe(cards[1]);
    expect(cards[1]?.getAttribute("aria-pressed")).toBe("true");
    expect(cards[2]?.disabled).toBe(true);
  });
});
