// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { addressWith } from "../../../../src/presentation/battle/tactics/addressWith";
import { linkPicker } from "../../../../src/presentation/battle/tactics/linkPicker";
import { moodPicker } from "../../../../src/presentation/battle/tactics/moodPicker";
import { openingOnBand } from "../../../../src/presentation/battle/tactics/openingView";
import { placePicker } from "../../../../src/presentation/battle/tactics/placePicker";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { shownBoard } from "../../support/battleShown";

describe("the trial battle's page", () => {
  it("links to the battle in each size and marks the one being fought", () => {
    const choices = ["6", "12"].map((size) => ({ id: size, name: size }));
    const links = [...elementOf(linkPicker({ what: "Fighters a side", choices, chosen: "12", addressOf: (size) => `?fighters=${size}` })).querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["?fighters=6", "?fighters=12"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page"]);
  });

  it("names the place fought in, and opens a tray of places that each lead to a battle there", () => {
    const places = [{ id: "farm", name: "Farm", picture: "farm.webp" }, { id: "woods", name: "Woods", picture: "woods.webp" }];
    const picker = elementOf(placePicker(places, "woods", (id) => `?place=${id}`));
    const links = () => [...picker.querySelectorAll(".tray:not([hidden]) a")];
    const button = picker.querySelector("button")!;
    expect(button.textContent).toContain("Woods");
    expect(links()).toHaveLength(0);
    button.click();
    expect(links().map((link) => link.getAttribute("href"))).toEqual(["?place=farm", "?place=woods"]);
    expect(links().map((link) => link.getAttribute("aria-current"))).toEqual([null, "page"]);
    expect(links().map((link) => link.querySelector("img")?.getAttribute("src"))).toEqual(["farm.webp", "woods.webp"]);
  });

  it("marks the mood shown, and tells which other one is chosen", () => {
    const choose = vi.fn();
    const buttons = [...elementOf(moodPicker([{ id: "dark", name: "Dark" }, { id: "light", name: "Light" }], "dark", choose)).querySelectorAll("button")];
    expect(buttons.map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false"]);
    for (const button of buttons) button.click();
    expect(choose.mock.calls).toEqual([["light"]]);
  });

  it("keeps what else the address asks for when one thing of it is chosen anew", () => {
    expect(addressWith("", "place", "farm")).toBe("?place=farm");
    expect(new URLSearchParams(addressWith("?place=farm&fighters=12", "place", "woods"))).toEqual(new URLSearchParams("?place=woods&fighters=12"));
  });

  it("opens on the band at the near edge, closer on a wide screen than on an upright one", () => {
    const board = shownBoard({ width: 30, depth: 30 });
    const [wide, upright] = [openingOnBand(1280, 800)(board), openingOnBand(412, 839)(board)];
    expect(wide.aim.x).toBe(board.width / 2);
    expect(wide.aim.z).toBeLessThan(board.depth / 4);
    expect(upright.aim).toEqual(wide.aim);
    expect(upright.metresHigh).toBeGreaterThan(wide.metresHigh);
  });
});
