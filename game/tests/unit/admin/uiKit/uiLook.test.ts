import { describe, expect, it } from "vitest";
import { wordsFor } from "../../../../admin/lootingHell/uiKit/uiLook.ts";

describe("a warband's words for its interface", () => {
  const LOOK = { sheet: " torn parchment ", button: "", seal: "red wax", mood: "grim" };

  it("are its look's own for each material", () => {
    expect(wordsFor({ uiLook: LOOK, styleWords: ["ink"] }, "sheet")).toEqual({ material: "torn parchment", mood: "grim" });
    expect(wordsFor({ uiLook: LOOK }, "seal")).toEqual({ material: "red wax", mood: "grim" });
  });

  it("fall back on its concept art's style where the look says nothing", () => {
    expect(wordsFor({ uiLook: LOOK, styleWords: ["bold ink", 3, ""] }, "button")?.material).toContain("bold ink, 3");
    const [button, seal] = (["button", "seal"] as const).map((material) => wordsFor({ styleWords: ["ink"] }, material));
    expect(button?.material).not.toBe(seal?.material);
    expect(button?.mood).toBe("");
  });

  it("are none where the warband has neither", () => {
    expect(wordsFor({ uiLook: LOOK }, "button")).toBeNull();
    expect(wordsFor({}, "sheet")).toBeNull();
  });
});
