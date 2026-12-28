// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { buttonClass } from "../../../src/presentation/dom/button";
import { actionButton, button } from "../../../src/presentation/dom/elements";

describe("a button", () => {
  it("says what a click does by its class, beside that of its place, and sends no form unless it is to", () => {
    const made = button("make", { className: "in-its-place" }, "Build");
    expect([...made.classList]).toEqual(["button", "button-make", "in-its-place"]);
    expect(made.type).toBe("button");
    expect(button("make", { attrs: { type: "submit" } }, "Save").type).toBe("submit");
    expect(buttonClass("other")).toBe("button button-other");
  });

  it("for an action does it at a click, and one that can't be done yet says why and keeps its meaning", () => {
    const emit = vi.fn();
    const action = { label: "Tear down", intent: "tear", enabled: true, reason: null };
    actionButton(action, emit, "destroy").click();
    expect(emit).toHaveBeenCalledExactlyOnceWith("tear");
    const refused = actionButton({ ...action, enabled: false, reason: "Somebody is in it." }, emit, "destroy", "there");
    refused.click();
    expect(emit).toHaveBeenCalledTimes(1);
    expect(refused.dataset["tip"]).toBe("Somebody is in it.");
    expect([...refused.classList]).toEqual(["button", "button-destroy", "there"]);
  });
});
