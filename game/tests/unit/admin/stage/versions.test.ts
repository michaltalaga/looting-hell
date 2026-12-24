// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { versionSwitch } from "../../../../admin/stage/versions.ts";
import { FULL, twoVersions } from "./fakeVersions.ts";

const pressed = (element: HTMLElement) => [...element.querySelectorAll("button")].map((button) => button.getAttribute("aria-pressed"));

describe("the switch between versions", () => {
  it("starts at the first, and tells whoever listens only when the choice changes", () => {
    const { choice, pixel } = twoVersions();
    let told = 0;
    const stop = choice.onChange(() => told++);
    expect(choice.current).toBe(FULL);
    choice.choose(FULL);
    expect(told).toBe(0);
    choice.choose(pixel);
    expect(choice.current).toBe(pixel);
    expect(told).toBe(1);
    stop();
    choice.choose(FULL);
    expect(told).toBe(1);
  });

  it("shows which is chosen, on every switch of the same choice, until it is stopped", () => {
    const { choice, pixel } = twoVersions();
    const [first, second] = [versionSwitch(document, choice), versionSwitch(document, choice)];
    expect(pressed(first.element)).toEqual(["true", "false"]);
    first.element.querySelectorAll("button")[1]!.click();
    expect(choice.current).toBe(pixel);
    expect(pressed(first.element)).toEqual(["false", "true"]);
    expect(pressed(second.element)).toEqual(["false", "true"]);
    second.stop();
    choice.choose(FULL);
    expect(pressed(first.element)).toEqual(["true", "false"]);
    expect(pressed(second.element)).toEqual(["false", "true"]);
  });
});
