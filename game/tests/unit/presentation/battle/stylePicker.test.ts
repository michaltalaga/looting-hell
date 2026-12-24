// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { StyleChoice } from "../../../../src/presentation/battle/stylePicker";
import { startingStyle, StylePicker } from "../../../../src/presentation/battle/stylePicker";

const STYLES: StyleChoice[] = [
  { id: "as-made", name: "As made", picture: null },
  { id: "inked", name: "Inked", picture: "styles/inked/picture.jpg" },
  { id: "painted", name: "Painted", picture: "styles/painted/picture.jpg" },
];

const toggle = (picker: StylePicker) => picker.element.querySelector(".tray-button") as HTMLButtonElement;
const cards = (picker: StylePicker) => [...picker.element.querySelectorAll<HTMLButtonElement>(".look-card")];

describe("the style picker", () => {
  it("shows the look now, and opens a tray with a card for every look, the one now marked", () => {
    const picker = new StylePicker(STYLES, "inked", () => {});
    expect(toggle(picker).textContent).toContain("Inked");
    expect(cards(picker)).toHaveLength(0);
    toggle(picker).click();
    expect(toggle(picker).getAttribute("aria-expanded")).toBe("true");
    expect(cards(picker).map((card) => card.dataset["look"])).toEqual(["as-made", "inked", "painted"]);
    expect(cards(picker).filter((card) => card.getAttribute("aria-pressed") === "true").map((card) => card.dataset["look"])).toEqual(["inked"]);
    // A look with a picture shows it; one without shows a plain card.
    expect(cards(picker)[2]?.querySelector("img")?.getAttribute("src")).toBe("styles/painted/picture.jpg");
    expect(cards(picker)[0]?.querySelector("img")).toBeNull();
    toggle(picker).click();
    expect(cards(picker)).toHaveLength(0);
  });

  it("chooses the card picked, closes the tray, and says nothing when the look now is picked again", () => {
    const chosen: string[] = [];
    const picker = new StylePicker(STYLES, "as-made", (id) => chosen.push(id));
    toggle(picker).click();
    cards(picker)[2]?.click();
    expect(chosen).toEqual(["painted"]);
    expect(cards(picker)).toHaveLength(0);
    expect(toggle(picker).textContent).toContain("Painted");
    toggle(picker).click();
    cards(picker)[2]?.click();
    expect(chosen).toEqual(["painted"]);
  });
});

describe("the look to start in", () => {
  it("is the one the address asks for, else the one last chosen, else the first", () => {
    const [first, second, third] = STYLES;
    expect(startingStyle(STYLES, "painted", "inked")).toBe(third);
    expect(startingStyle(STYLES, "no-such-look", "inked")).toBe(second);
    expect(startingStyle(STYLES, null, null)).toBe(first);
    expect(() => startingStyle([], null, null)).toThrow();
  });
});
