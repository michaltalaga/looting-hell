// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { ART_STYLES, startingStyle } from "../../../../src/presentation/battle/artStyles";
import type { StyleChoice } from "../../../../src/presentation/battle/stylePicker";
import { StylePicker } from "../../../../src/presentation/battle/stylePicker";

const STYLES: StyleChoice[] = [
  { id: "as-made", name: "As made", picture: null },
  { id: "inked", name: "Inked", picture: "styles/inked/picture.jpg" },
  { id: "painted", name: "Painted", picture: "styles/painted/picture.jpg" },
];

const toggle = (picker: StylePicker) => picker.element.querySelector(".look-button") as HTMLButtonElement;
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

describe("the looks offered", () => {
  it("start as made, and every other look has its picture and a texture for every surface it changes", () => {
    expect(ART_STYLES[0]?.id).toBe("as-made");
    for (const style of ART_STYLES.slice(1)) {
      expect(style.picture).toMatch(new RegExp(`${style.id}/picture\\.jpg$`));
      expect(Object.keys(style.textures)).toEqual(expect.arrayContaining(["skin", "linen", "wool", "leather", "iron", "plaster", "stone", "wood", "roof", "road", "ground"]));
    }
    expect(new Set(ART_STYLES.map((style) => style.id)).size).toBe(ART_STYLES.length);
  });

  it("start in the look the address asks for, else the one last chosen, else the first", () => {
    const [first, second, third] = ART_STYLES;
    expect(startingStyle(ART_STYLES, third?.id ?? null, second?.id ?? null)).toBe(third);
    expect(startingStyle(ART_STYLES, "no-such-look", second?.id ?? null)).toBe(second);
    expect(startingStyle(ART_STYLES, null, null)).toBe(first);
    expect(() => startingStyle([], null, null)).toThrow();
  });
});
