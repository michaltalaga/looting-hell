// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { VersionChoice, versionSwitch } from "../../../../admin/stage/versions.ts";

const pressed = (element: HTMLElement) => [...element.querySelectorAll("button")].map((button) => button.getAttribute("aria-pressed"));

describe("the switch between full quality and pixel art", () => {
  it("starts at full quality, and tells whoever listens only when the choice changes", () => {
    const choice = new VersionChoice();
    let told = 0;
    const stop = choice.onChange(() => told++);
    expect(choice.current).toBe("full");
    choice.choose("full");
    expect(told).toBe(0);
    choice.choose("pixel");
    expect(choice.current).toBe("pixel");
    expect(told).toBe(1);
    stop();
    choice.choose("full");
    expect(told).toBe(1);
  });

  it("shows which is chosen, on every switch of the same choice, until it is stopped", () => {
    const choice = new VersionChoice();
    const [first, second] = [versionSwitch(document, choice), versionSwitch(document, choice)];
    expect(pressed(first.element)).toEqual(["true", "false"]);
    first.element.querySelectorAll("button")[1]!.click();
    expect(choice.current).toBe("pixel");
    expect(pressed(first.element)).toEqual(["false", "true"]);
    expect(pressed(second.element)).toEqual(["false", "true"]);
    second.stop();
    choice.choose("full");
    expect(pressed(first.element)).toEqual(["true", "false"]);
    expect(pressed(second.element)).toEqual(["false", "true"]);
  });
});
