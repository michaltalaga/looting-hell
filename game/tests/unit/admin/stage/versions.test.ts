// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { VersionSwitch } from "../../../../admin/stage/versions.ts";
import type { Version } from "../../../../admin/stage/versions.ts";
import { FULL, pressVersion, twoVersions } from "./fakeVersions.ts";

let told: Version[];
let picker: VersionSwitch;
let pixel: Version;
let flat: Version;

const buttons = () => [...picker.element.querySelectorAll("button")];
const pressed = () => buttons().filter((button) => button.getAttribute("aria-pressed") === "true" && !button.parentElement!.hidden).map((button) => button.textContent);
const press = (name: string) => pressVersion(picker.element.ownerDocument.body, name);

beforeEach(() => {
  const made = twoVersions();
  ({ pixel, flat } = made);
  told = [];
  picker = new VersionSwitch(document, made.versions, () => told.push(picker.current));
  document.body.replaceChildren(picker.element);
});

describe("the switch between versions", () => {
  it("starts at the first, marks the one chosen, and tells of it only when the choice changes", () => {
    expect(picker.current).toBe(FULL);
    expect(pressed()).toEqual([FULL.label]);
    press(FULL.label);
    expect(told).toEqual([]);
    press(pixel.label);
    expect(told).toEqual([pixel]);
    expect(pressed()).toEqual(["Perspective", pixel.label]);
  });

  it("offers to turn perspective off only for a version that can do without it, and keeps that choice from one to another", () => {
    const offered = () => !buttons().find((button) => button.textContent === "Perspective")!.parentElement!.hidden;
    expect(offered()).toBe(false);
    press(pixel.label);
    expect(offered()).toBe(true);
    press("Perspective");
    expect(pressed()).toEqual([pixel.label]);
    press(FULL.label);
    expect(offered()).toBe(false);
    press(pixel.label);
    press("Perspective");
    expect(told).toEqual([pixel, flat, FULL, flat, pixel]);
  });

  it("shows the first while the one chosen isn't offered, and the one chosen again once it is", () => {
    press(pixel.label);
    picker.offer((version) => version !== pixel);
    expect(picker.current).toBe(FULL);
    expect(pressed()).toEqual([FULL.label]);
    expect(buttons().find((button) => button.textContent === pixel.label)!.hidden).toBe(true);
    picker.offer(() => true);
    expect(picker.current).toBe(pixel);
  });

  it("leaves the switch of another view as it is", () => {
    const other = new VersionSwitch(document, twoVersions().versions, () => told.push(FULL));
    press(pixel.label);
    expect(other.current).toBe(FULL);
    expect(told).toEqual([pixel]);
  });
});
