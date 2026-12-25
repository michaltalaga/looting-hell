// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CampPictures } from "../../../../src/presentation/camp/campScene";
import { bandTogether } from "../../../../src/presentation/camp/bandTogether";
import { fighter, LOOK, settle } from "./campFixtures";

/** Tells the bands on the page that their place has another size. */
let resized: (() => void)[] = [];

beforeEach(() => {
  resized = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(tell: () => void) {
        resized.push(tell);
      }
      observe(): void {}
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

const BAND = [fighter("Griet", { leader: true, recruitId: "leader" }), fighter("Aechte", { recovering: true }), fighter("Baet"), fighter("Trui", { recruitId: "ghost" })];
const pictures: CampPictures = { fighter: (_look, recruitId, recovering) => Promise.resolve(recruitId === "ghost" ? null : `${recruitId}${recovering ? "-hurt" : ""}.png`), building: () => Promise.resolve(null) };

function placed(wide: number, high: number) {
  const band = bandTogether({ look: LOOK, pictures }, BAND);
  Object.defineProperties(band, { clientWidth: { value: wide, configurable: true }, clientHeight: { value: high, configurable: true } });
  for (const tell of resized) tell();
  const places = [...band.querySelectorAll<HTMLElement>('[role="img"]')];
  return { band, places, metre: Number.parseFloat(band.style.getPropertyValue("--metre")) };
}

describe("a band shown together", () => {
  it("shows everybody by name, each by their own picture, and a painted figure where there is none", async () => {
    const { places } = placed(600, 400);
    await settle();
    expect(places.map((place) => place.getAttribute("aria-label"))).toEqual(BAND.map(({ figure }) => `${figure.name}, ${figure.role}`));
    expect(places.map((place) => place.querySelector("img")?.getAttribute("src") ?? null)).toEqual(["leader.png", "rioter-hurt.png", "rioter.png", null]);
    expect(places[3]?.querySelector("svg")).not.toBeNull();
  });

  it("is as large as its place lets it be, those in front drawn over those behind", () => {
    const { places, metre } = placed(600, 400);
    expect(metre).toBeGreaterThan(placed(300, 200).metre);
    const inFront = places.toSorted((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex)).map((place) => Number(place.style.getPropertyValue("--row")));
    expect(inFront).toEqual(inFront.toSorted((a, b) => a - b));
  });

  it("waits to be arranged until it has a place on the page", () => {
    expect(placed(0, 0).metre).toBeNaN();
  });
});
