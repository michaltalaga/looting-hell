// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { LookChoice } from "../../../../src/application/view/offeredOptions";
import { stylePicker } from "../../../../src/presentation/battle/stylePicker";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";

const STYLES: LookChoice[] = [
  { id: "as-made", name: "As made", picture: null },
  { id: "inked", name: "Inked", picture: "styles/inked/picture.jpg" },
  { id: "painted", name: "Painted", picture: "styles/painted/picture.jpg" },
];

/** The picker on a page that shows it anew with whatever is chosen, as those that use it do. */
function pickerOn(chosen: string): { page: HTMLElement; asked: string[] } {
  const page = document.createElement("div");
  document.body.replaceChildren(page);
  const surface = new PageSurface(page);
  const asked: string[] = [];
  const show = (now: string) =>
    surface.show(stylePicker(STYLES, now, (id) => {
      asked.push(id);
      show(id);
    }));
  show(chosen);
  return { page, asked };
}

const toggle = (page: HTMLElement) => page.querySelector("[aria-expanded]") as HTMLButtonElement;
const cards = (page: HTMLElement) => [...page.querySelectorAll<HTMLButtonElement>(".tray:not([hidden]) .look-card")];

describe("the style picker", () => {
  it("shows the look now, and opens a tray with a card for every look, the one now marked", () => {
    const { page } = pickerOn("inked");
    expect(toggle(page).textContent).toContain("Inked");
    expect(cards(page)).toHaveLength(0);
    toggle(page).click();
    expect(toggle(page).getAttribute("aria-expanded")).toBe("true");
    expect(cards(page).map((card) => card.dataset["look"])).toEqual(["as-made", "inked", "painted"]);
    expect(cards(page).filter((card) => card.getAttribute("aria-pressed") === "true").map((card) => card.dataset["look"])).toEqual(["inked"]);
    // A look with a picture shows it; one without shows a plain card.
    expect(cards(page)[2]?.querySelector("img")?.getAttribute("src")).toBe("styles/painted/picture.jpg");
    expect(cards(page)[0]?.querySelector("img")).toBeNull();
    toggle(page).click();
    expect(cards(page)).toHaveLength(0);
  });

  it("chooses the card picked, closes the tray, and says nothing when the look now is picked again", () => {
    const { page, asked } = pickerOn("as-made");
    toggle(page).click();
    cards(page)[2]?.click();
    expect(asked).toEqual(["painted"]);
    expect(cards(page)).toHaveLength(0);
    expect(toggle(page).textContent).toContain("Painted");
    toggle(page).click();
    cards(page)[2]?.click();
    expect(asked).toEqual(["painted"]);
  });
});
