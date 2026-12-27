// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { BundledUiKits } from "../../../src/presentation/dom/bundledUiKits";
import { UiKitDresser, kitStyle, onlyButtons, orKitOf, withButtonsOf } from "../../../src/presentation/dom/uiKit";
import type { KitPiece, UiKit, UiKits } from "../../../src/presentation/dom/uiKit";

const BUTTON: KitPiece = { scaling: "nine-slice", width: 160, height: 56, cornerWidth: 40, cornerHeight: 20, reach: 6, paper: "#c8bea0", ink: "#201010", accent: "#6b1a10", tip: null, looks: new Map([["normal", "ui/mob/button/normal.webp"], ["hover", "ui/mob/button/hover.webp"]]) };
const TOKEN: KitPiece = { scaling: "whole", width: 96, height: 96, cornerWidth: 0, cornerHeight: 0, reach: 0, paper: null, ink: null, accent: null, tip: null, looks: new Map([["normal", "ui/mob/token/normal.webp"]]) };

/** Kits by warband, answered when the test lets them be. */
class HeldKits implements UiKits {
  private readonly waiting: { theme: string; resolve: (kit: UiKit) => void; reject: (error: Error) => void }[] = [];
  kitFor(warband: string): Promise<UiKit> {
    return new Promise((resolve, reject) => this.waiting.push({ theme: warband, resolve, reject }));
  }
  answer(theme: string, kit: UiKit): void {
    this.waiting.find((wait) => wait.theme === theme)?.resolve(kit);
  }
  fail(theme: string): void {
    this.waiting.find((wait) => wait.theme === theme)?.reject(new Error("offline"));
  }
  get asked(): readonly string[] {
    return this.waiting.map((wait) => wait.theme);
  }
}

describe("a UI kit's style", () => {
  it("turns on each piece the kit has and gives its rules each look as a border image, corners and reach at half the picture's size, and its colours", () => {
    const style = kitStyle(new Map([["button", BUTTON], ["token", TOKEN]]));
    expect(style.classes).toEqual(["kit-button", "kit-token"]);
    expect(style.variables).toEqual({
      "--kit-button-normal": 'url("ui/mob/button/normal.webp") 20 40 fill / 10px 20px / 3px stretch',
      "--kit-button-hover": 'url("ui/mob/button/hover.webp") 20 40 fill / 10px 20px / 3px stretch',
      "--kit-button-paper": "#c8bea0",
      "--kit-button-ink": "#201010",
      "--kit-button-accent": "#6b1a10",
      "--kit-token-normal": 'url("ui/mob/token/normal.webp") 0 0 fill / 0px 0px / 0px stretch',
    });
  });

  it("leaves out a piece that is never stretched, as a cursor: nothing is dressed in it", () => {
    expect(kitStyle(new Map([["cursor", { ...TOKEN, scaling: "fixed" }]]))).toEqual({ classes: [], variables: {} });
  });
});

describe("dressing the screens in a kit", () => {
  it("wears the warband's kit once read, and takes it off for another warband", async () => {
    const element = document.createElement("div");
    const kits = new HeldKits();
    const dresser = new UiKitDresser(element, kits);
    const wearing = dresser.wear("mob");
    void dresser.wear("mob");
    expect(kits.asked).toEqual(["mob"]);
    kits.answer("mob", new Map([["button", BUTTON]]));
    await wearing;
    expect(element.classList.contains("kit-button")).toBe(true);
    expect(element.style.getPropertyValue("--kit-button-ink")).toBe("#201010");
    await dresser.wear(null);
    expect(element.classList.contains("kit-button")).toBe(false);
    expect(element.style.getPropertyValue("--kit-button-ink")).toBe("");
  });

  it("keeps the game's own look when a kit can't be read, and ignores a kit that arrives after another was asked for", async () => {
    const element = document.createElement("div");
    const kits = new HeldKits();
    const dresser = new UiKitDresser(element, kits);
    const first = dresser.wear("mob");
    const second = dresser.wear("saints");
    kits.answer("mob", new Map([["button", BUTTON]]));
    await first;
    expect(element.classList.contains("kit-button")).toBe(false);
    kits.fail("saints");
    await second;
    expect(element.classList.length).toBe(0);
  });
});

describe("a stand-in for warbands with no kit", () => {
  it("is worn only by a warband that has none of its own", async () => {
    const own: UiKit = new Map([["button", BUTTON]]);
    const standIn: UiKit = new Map([["token", TOKEN]]);
    const kits = orKitOf("mob", { kitFor: (warband) => Promise.resolve(warband === "mob" ? standIn : warband === "saints" ? own : new Map()) });
    expect(await kits.kitFor("saints")).toBe(own);
    expect(await kits.kitFor("beggars")).toBe(standIn);
  });
});

describe("buttons lent by another warband's kit", () => {
  const LENT: KitPiece = { ...BUTTON, ink: "#ffffff" };
  const kits: UiKits = {
    kitFor: (warband) => Promise.resolve(new Map(warband === "mob" ? [["button-make", LENT], ["button-other", LENT], ["token", TOKEN]] : warband === "saints" ? [["button-make", BUTTON], ["card", TOKEN]] : [])),
  };

  it("are the buttons a kit lacks, and nothing else", async () => {
    const dressed = withButtonsOf("mob", kits);
    expect(await dressed.kitFor("saints")).toEqual(new Map([["button-make", BUTTON], ["button-other", LENT], ["card", TOKEN]]));
    expect([...(await dressed.kitFor("beggars")).keys()]).toEqual(["button-make", "button-other"]);
  });

  it("can be all that is worn", async () => {
    expect([...(await onlyButtons(kits).kitFor("mob")).keys()]).toEqual(["button-make", "button-other"]);
  });
});

describe("kits bundled with the game", () => {
  const notes: Record<string, unknown> = {
    "./uiKits/mob/button/piece.json": { scaling: "nine-slice", width: 160, height: 56, cornerWidth: 40, cornerHeight: 20, reach: 6, paper: "#c8bea0", ink: "#201010", accent: "#6b1a10", looks: ["normal", "hover", "pressed", 3] },
    "./uiKits/mob/cursor/piece.json": { scaling: "fixed", width: 98, height: 128, cornerWidth: 0, cornerHeight: 0, reach: 0, tip: [6, 7], looks: ["normal"] },
    "./uiKits/mob/token/piece.json": { scaling: "whole", width: 96, height: 96, cornerWidth: 0, cornerHeight: 0, reach: 0, ink: "red", accent: 7, looks: ["normal"] },
    "./uiKits/mob/broken/piece.json": { scaling: "stretchy", width: 1, height: 1, cornerWidth: 0, cornerHeight: 0, reach: 0, looks: ["normal"] },
    "./uiKits/mob/odd/piece.json": { scaling: "whole", width: 1, height: 1, cornerWidth: 0, cornerHeight: 0, reach: 0, looks: ["hover"] },
    "./uiKits/mob/old/piece.json": { scaling: "nine-slice", width: 96, height: 96, border: 20, looks: ["normal"] },
    "./uiKits/mob/note/piece.json": "not a note",
    "./uiKits/mob/stray.json": {},
    "./uiKits/saints/token/piece.json": { scaling: "whole", width: 96, height: 96, cornerWidth: 0, cornerHeight: 0, reach: 0, paper: null, ink: null, accent: null, looks: ["normal"] },
  };
  const pictures: Record<string, string> = {
    "./uiKits/mob/button/normal.webp": "/assets/button-normal.webp",
    "./uiKits/mob/button/hover.webp": "/assets/button-hover.webp",
    "./uiKits/mob/cursor/normal.webp": "/assets/cursor.webp",
    "./uiKits/mob/token/normal.webp": "/assets/token.webp",
    "./uiKits/mob/broken/normal.webp": "/assets/broken.webp",
    "./uiKits/mob/old/normal.webp": "/assets/old.webp",
    "./uiKits/mob/odd/hover.webp": "/assets/odd.webp",
    "./uiKits/saints/token/normal.webp": "/assets/saints-token.webp",
  };
  const kits = new BundledUiKits(notes, pictures);

  it("hold each warband's pieces the game can use, with the looks that have a picture", async () => {
    const kit = await kits.kitFor("mob");
    expect([...kit.keys()]).toEqual(["button", "cursor", "token"]);
    expect(kit.get("button")).toEqual({ ...BUTTON, looks: new Map([["normal", "/assets/button-normal.webp"], ["hover", "/assets/button-hover.webp"]]) });
    expect(kit.get("token")).toMatchObject({ ink: null, accent: null, tip: null });
    expect(kit.get("cursor")).toMatchObject({ scaling: "fixed", tip: { x: 6, y: 7 } });
    expect([...(await kits.kitFor("saints")).keys()]).toEqual(["token"]);
  });

  it("are empty for a warband with nothing made", async () => {
    expect((await kits.kitFor("nobody")).size).toBe(0);
  });
});

describe("the UI kits bundled with Looting Hell", () => {
  it("have a picture for every look each piece's note names", async () => {
    const { UI_KIT_NOTES, UI_KIT_PICTURES } = await import("../../../src/themes/lootingHell/uiKits");
    for (const [path, note] of Object.entries(UI_KIT_NOTES)) {
      const folder = path.slice(0, path.lastIndexOf("/"));
      for (const look of (note as { looks: readonly string[] }).looks) expect(UI_KIT_PICTURES, `${folder}: ${look}`).toHaveProperty([`${folder}/${look}.webp`]);
    }
  });
});
