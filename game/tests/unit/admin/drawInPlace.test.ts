// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { drawInPlace } from "../../../admin/editor/view/drawInPlace.ts";

/** A page of a record's fields with one long list. */
function draw(page: HTMLElement, record: string, items: readonly string[]): void {
  page.innerHTML = `<div data-record="${record}"><details class="list" data-fold="fighters" open>${items.map((item) => `<div data-item="${item}"></div>`).join("")}</details></div>`;
}

const fields = (page: HTMLElement) => page.querySelector<HTMLElement>("[data-record]")!;
const list = (page: HTMLElement) => page.querySelector<HTMLElement>("details.list")!;

describe("drawing a page again in its place", () => {
  let page: HTMLElement;
  const broughtIn: (string | null)[] = [];

  beforeEach(() => {
    broughtIn.length = 0;
    page = document.createElement("main");
    draw(page, "warbands/meg", ["hag", "rioter"]);
    Element.prototype.scrollIntoView = vi.fn(function(this: Element) {
      broughtIn.push(this.getAttribute("data-item"));
    });
  });

  it("leaves the page, its fields and its list scrolled as far as they were", () => {
    page.scrollTop = 5;
    fields(page).scrollTop = 40;
    list(page).scrollTop = 120;
    drawInPlace(page, () => draw(page, "warbands/meg", ["hag", "rioter"]));
    expect([page.scrollTop, fields(page).scrollTop, list(page).scrollTop]).toEqual([5, 40, 120]);
    expect(broughtIn).toEqual([]);
  });

  it("starts another record's page at its top", () => {
    fields(page).scrollTop = 40;
    list(page).scrollTop = 120;
    drawInPlace(page, () => draw(page, "warbands/landsknechts", ["captain", "drummer", "halberdier"]));
    expect([fields(page).scrollTop, list(page).scrollTop]).toEqual([0, 0]);
    expect(broughtIn).toEqual([]);
  });

  it("brings what was just added to a list into sight, and nothing when something is taken out", () => {
    drawInPlace(page, () => draw(page, "warbands/meg", ["hag", "rioter", "brute"]));
    expect(broughtIn).toEqual(["brute"]);
    drawInPlace(page, () => draw(page, "warbands/meg", ["hag", "brute"]));
    expect(broughtIn).toEqual(["brute"]);
  });

  it("brings in what was put between others too", () => {
    drawInPlace(page, () => draw(page, "warbands/meg", ["hag", "witch", "rioter"]));
    expect(broughtIn).toEqual(["witch"]);
  });
});
