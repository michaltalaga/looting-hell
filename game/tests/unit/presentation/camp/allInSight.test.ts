// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { keepAllInSight } from "../../../../src/presentation/dom/camp/allInSight";

const GAP = 10;
/** How many columns the grid's own style gives it. */
const USUAL_COLUMNS = 4;

/** A room of the given size with cards as tall as they are wide, laid out as a browser would. */
function roomOf({ cards, width, height }: { cards: number; width: number; height: number }) {
  const room = document.createElement("div");
  const grid = document.createElement("div");
  grid.append(...Array.from({ length: cards }, () => document.createElement("button")));
  grid.style.columnGap = `${GAP}px`;
  grid.style.gridTemplateColumns = Array(USUAL_COLUMNS).fill("1fr").join(" ");
  room.append(grid);
  document.body.replaceChildren(room);
  const asked = () => grid.style.getPropertyValue("--columns");
  const columns = () => Number(asked()) || USUAL_COLUMNS;
  const card = () => (width - (columns() - 1) * GAP) / columns();
  const rows = () => Math.ceil(grid.children.length / columns());
  Object.defineProperties(room, { clientHeight: { value: height }, scrollHeight: { get: () => Math.max(height, rows() * card() + (rows() - 1) * GAP) } });
  Object.defineProperty(grid, "clientWidth", { value: width });
  return { room, grid, asked };
}

describe("keeping every card in sight", () => {
  it("leaves the cards as their style has them where they fit", () => {
    const { room, grid, asked } = roomOf({ cards: 6, width: 1000, height: 600 });
    keepAllInSight(room, grid, 100).fit();
    expect(asked()).toBe("");
  });

  it("puts them in only as many columns as it takes to fit a low room", () => {
    const { room, grid, asked } = roomOf({ cards: 6, width: 1000, height: 300 });
    keepAllInSight(room, grid, 100).fit();
    expect(asked()).toBe("6");
  });

  it("lets the room scroll, with cards of the usual size, when they are too many", () => {
    const { room, grid, asked } = roomOf({ cards: 40, width: 1000, height: 200 });
    keepAllInSight(room, grid, 100).fit();
    expect(asked()).toBe("");
  });

  it("goes back to the usual columns once fewer cards fit in them", () => {
    const { room, grid, asked } = roomOf({ cards: 6, width: 1000, height: 300 });
    const sight = keepAllInSight(room, grid, 100);
    sight.fit();
    [...grid.children].slice(2).forEach((card) => card.remove());
    sight.fit();
    expect(asked()).toBe("");
  });
});
