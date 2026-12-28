// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { bandTogether, nobodyTogether } from "../../../../src/presentation/dom/games/bandTogether";
import type { StandingBand } from "../../../../src/presentation/dom/games/bandTogether";
import { largestIn } from "../../../../src/presentation/camp/groupPortrait";
import { fighter, LOOK, PICTURES, settle } from "./campFixtures";

const BAND = [fighter("Griet", { leader: true, recruitId: "leader" }), fighter("Aechte", { recovering: true }), fighter("Baet"), fighter("Trui", { recruitId: "ghost" }), fighter("Lijn"), fighter("Neel")];
const pictures = PICTURES;

describe("a band shown together", () => {
  let band: StandingBand;
  let places: HTMLElement[];

  beforeEach(() => {
    band = bandTogether({ look: LOOK, pictures }, BAND);
    places = [...band.element.querySelectorAll<HTMLElement>('[role="img"]')];
  });

  it("shows everybody by name, each by their own picture, and a painted figure where there is none", async () => {
    await settle();
    expect(places.map((place) => place.getAttribute("aria-label"))).toEqual(BAND.map(({ figure }) => `${figure.name}, ${figure.role}`));
    expect(places.map((place) => place.querySelector("img")?.getAttribute("src") ?? null)).toEqual(["leader.png", "rioter-hurt.png", "rioter.png", null, "rioter.png", "rioter.png"]);
    expect(places[3]?.querySelector("svg")).not.toBeNull();
  });

  it("is seen once everybody's picture is there, not one fighter after another", async () => {
    let come: () => void = () => undefined;
    const late = new Promise<string | null>((resolve) => (come = () => resolve("late.png")));
    const { element } = bandTogether({ look: LOOK, pictures: { ...pictures, fighter: (look, likeness, wounded, room) => (wounded ? late : pictures.fighter(look, likeness, wounded, room)) } }, BAND);
    await settle();
    expect(element.classList.contains("band-awaited")).toBe(true);
    come();
    await settle();
    expect(element.classList.contains("band-awaited")).toBe(false);
    expect(element.querySelectorAll(".picture-pending")).toHaveLength(0);
  });

  it("stands as it is told to, those in front drawn over those behind, its leader foremost", () => {
    band.stand(largestIn(band.portraits, 1, 1), 120);
    expect(band.element.style.getPropertyValue("--metre")).toBe("120px");
    const frontFirst = places.toSorted((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex));
    const rows = frontFirst.map((place) => Number(place.style.getPropertyValue("--row")));
    expect(rows).toEqual(rows.toSorted((a, b) => a - b));
    expect(new Set(rows).size).toBeGreaterThan(1);
    expect(frontFirst[0]).toBe(places[0]);
  });

  it("keeps an empty place for a band that can't be shown", () => {
    const nobody = nobodyTogether();
    expect(nobody.element.childElementCount).toBe(0);
    expect(nobody.portraits).toHaveLength(1);
  });
});
