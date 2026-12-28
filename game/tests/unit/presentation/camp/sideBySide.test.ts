// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bandTogether } from "../../../../src/presentation/dom/games/bandTogether";
import type { StandingBand } from "../../../../src/presentation/dom/games/bandTogether";
import { SideBySide } from "../../../../src/presentation/dom/games/sideBySide";
import { fighter, LOOK } from "./campFixtures";

const LEAST = 200;

/** Tells whoever watches a size that it has changed. */
let resized: () => void;
let watched: Set<Element>;

beforeEach(() => {
  watched = new Set();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(tell: () => void) {
        resized = tell;
      }
      observe(element: Element): void {
        watched.add(element);
      }
      disconnect(): void {
        watched.clear();
      }
    },
  );
  vi.stubGlobal("requestAnimationFrame", (frame: () => void) => frame());
});

afterEach(() => vi.unstubAllGlobals());

const sized = (element: HTMLElement, size: { readonly wide?: number; readonly high?: number }) => Object.defineProperties(element, { clientWidth: { value: size.wide ?? 0, configurable: true }, clientHeight: { value: size.high ?? 0, configurable: true } });

/** The grid that these bands stand in, each in a cell of it. */
function gridOf(...bands: readonly StandingBand[]): HTMLElement {
  const grid = document.createElement("div");
  grid.className = "troops";
  for (const { element } of bands) grid.appendChild(document.createElement("article")).append(element);
  return grid;
}

const bandOf = (count: number): StandingBand => bandTogether({ look: LOOK, pictures: { fighter: () => Promise.resolve(null), turntable: () => Promise.resolve(null), relic: () => Promise.resolve(null), weapon: () => Promise.resolve(null) } }, Array.from({ length: count }, (_, index) => fighter(String(index))));

const metreOf = ({ element }: StandingBand) => Number.parseFloat(element.style.getPropertyValue("--metre"));
const columnsOf = (grid: HTMLElement) => grid.style.gridTemplateColumns.split(" ").map(Number.parseFloat);

describe("bands side by side", () => {
  it("draws a crowd and a leader alone at one size, the crowd in a wider column", () => {
    const [crowd, alone] = [bandOf(14), bandOf(1)];
    const grid = sized(gridOf(crowd, alone), { wide: 1000 });
    for (const { element } of [crowd, alone]) sized(element, { high: 300 });
    new SideBySide(LEAST).show([crowd, alone]);
    expect(metreOf(crowd)).toBeGreaterThan(0);
    expect(metreOf(alone)).toBe(metreOf(crowd));
    expect(columnsOf(grid)[0]).toBeGreaterThan(columnsOf(grid)[1]!);
  });

  it("goes by the lowest of the places, as words under one band may leave it less height", () => {
    const bands = [bandOf(3), bandOf(3)];
    sized(gridOf(...bands), { wide: 1000 });
    bands.forEach(({ element }, index) => sized(element, { high: index === 0 ? 400 : 100 }));
    new SideBySide(LEAST).show(bands);
    for (const band of bands) expect(metreOf(band)).toBeLessThan(100);
  });

  it("waits until it has a place on the page, then follows its size", () => {
    const band = bandOf(6);
    const grid = gridOf(band);
    new SideBySide(LEAST).show([band]);
    expect(metreOf(band)).toBeNaN();
    sized(grid, { wide: 1000 });
    sized(band.element, { high: 300 });
    resized();
    const before = metreOf(band);
    sized(band.element, { high: 150 });
    resized();
    expect(before).toBeGreaterThan(metreOf(band));
  });

  it("lets go of the bands shown before", () => {
    const sideBySide = new SideBySide(LEAST);
    const [before, now] = [bandOf(2), bandOf(2)];
    const grid = gridOf(before, now);
    sideBySide.show([before]);
    sideBySide.show([now]);
    expect([...watched]).toEqual([grid, now.element]);
    sideBySide.show([]);
    expect(watched.size).toBe(0);
  });
});
