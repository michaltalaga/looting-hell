// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { VersionSwitch } from "../../../../admin/stage/versions.ts";
import type { Version } from "../../../../admin/stage/versions.ts";
import { FULL, pressVersion, twoVersions } from "./fakeVersions.ts";

let told: Version[];
let picker: VersionSwitch;
let pixel: Version;

const buttons = () => [...picker.element.querySelectorAll("button")];
const pressed = () => buttons().filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.textContent);
const press = (name: string) => pressVersion(picker.element.ownerDocument.body, name);

beforeEach(() => {
  const made = twoVersions();
  ({ pixel } = made);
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
    expect(pressed()).toEqual([pixel.label]);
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

  it("is there only where more than one is offered", () => {
    expect(picker.element.hidden).toBe(false);
    picker.offer((version) => version === pixel);
    expect(picker.element.hidden).toBe(true);
    expect(new VersionSwitch(document, [pixel], () => undefined).element.hidden).toBe(true);
  });

  it("leaves the switch of another view as it is", () => {
    const other = new VersionSwitch(document, twoVersions().versions, () => told.push(FULL));
    press(pixel.label);
    expect(other.current).toBe(FULL);
    expect(told).toEqual([pixel]);
  });
});
