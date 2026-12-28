// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { holdOnly } from "../../../../src/presentation/dom/holdOnly";

const part = (id: string) => Object.assign(document.createElement("div"), { id });
const HUD = part("hud");
const CAMP = part("camp");
const NOTICE = part("notice");
const SHEET = part("sheet");
let page: HTMLElement;
/** What was taken off the page or put on it since it was asked last. */
let watched: MutationObserver;
const moved = () => new Set(watched.takeRecords().flatMap(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes]));

beforeEach(() => {
  page = document.createElement("main");
  page.append("Loading", HUD, CAMP);
  watched = new MutationObserver(() => undefined);
  watched.observe(page, { childList: true });
});

describe("an element that holds only what it is given", () => {
  it.each([
    ["the same", [HUD, CAMP], []],
    ["one more between them", [HUD, NOTICE, CAMP], [NOTICE]],
    ["one more after them", [HUD, CAMP, SHEET], [SHEET]],
    ["another before the one that stays", [SHEET, CAMP], [HUD, SHEET]],
    ["nothing", [], [HUD, CAMP]],
  ])("holds %s in that order, and never takes off what stays", (_, children, expected) => {
    holdOnly(page, [HUD, CAMP]);
    moved();
    holdOnly(page, children);
    expect([...page.childNodes]).toEqual(children);
    expect(moved()).toEqual(new Set(expected));
  });

  it("drops words that were there before", () => {
    holdOnly(page, [HUD, CAMP]);
    expect(page.textContent).toBe("");
  });

  it("puts what is there already in another order", () => {
    holdOnly(page, [CAMP, HUD]);
    expect([...page.childNodes]).toEqual([CAMP, HUD]);
  });
});
