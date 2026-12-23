// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";
import { addressWith } from "../../../../src/presentation/battle/tactics/addressWith";
import { bandSizePicker } from "../../../../src/presentation/battle/tactics/bandSizePicker";
import { lookAtBand } from "../../../../src/presentation/battle/tactics/openingView";
import { placePicker } from "../../../../src/presentation/battle/tactics/placePicker";

describe("the trial battle's page", () => {
  it("links to the battle in each size and marks the one being fought", () => {
    const links = [...bandSizePicker([6, 12], 12, (size) => `?fighters=${size}`).querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["?fighters=6", "?fighters=12"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page"]);
  });

  it("names the place fought in, and opens a tray of places that each lead to a battle there", () => {
    const places = [{ id: "farm", name: "Farm", picture: "farm.webp" }, { id: "woods", name: "Woods", picture: "woods.webp" }];
    const picker = placePicker(places, "woods", (id) => `?place=${id}`);
    const button = picker.querySelector("button")!;
    expect(button.textContent).toContain("Woods");
    expect(picker.querySelectorAll("a")).toHaveLength(0);
    button.click();
    const links = [...picker.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["?place=farm", "?place=woods"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page"]);
    expect(links.map((link) => link.querySelector("img")?.getAttribute("src"))).toEqual(["farm.webp", "woods.webp"]);
  });

  it("keeps what else the address asks for when one thing of it is chosen anew", () => {
    expect(addressWith("", "place", "farm")).toBe("?place=farm");
    expect(new URLSearchParams(addressWith("?place=farm&fighters=12", "place", "woods"))).toEqual(new URLSearchParams("?place=woods&fighters=12"));
  });

  it("opens on the band at the near edge, closer on a wide screen than on an upright one", () => {
    const moves = (width: number, height: number) => {
      const made = { forward: 0, zoom: 0 };
      lookAtBand({ pan: (_right: number, forward: number) => (made.forward += forward), zoom: (steps: number) => (made.zoom += steps) } as unknown as BoardStage, width, height);
      return made;
    };
    const [wide, upright] = [moves(1280, 800), moves(412, 839)];
    expect(wide.forward).toBeLessThan(0);
    expect(upright.forward).toBe(wide.forward);
    expect(upright.zoom).toBeGreaterThan(0);
    expect(wide.zoom).toBeGreaterThan(upright.zoom);
  });
});
