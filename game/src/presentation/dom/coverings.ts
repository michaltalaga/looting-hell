import "./coverings.css";
import { el } from "./elements";

/** A spot in the picture, in pixels. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/**
 * Lays an element over all of a thing in the picture, whatever its shape, by spots all over it: as large as the thing is seen, and the
 * page's style cuts it to the thing's own outline, `--outline`. It goes where the thing isn't seen; says whether it is there.
 */
export function coverSpots(element: HTMLElement, spots: readonly Spot[]): boolean {
  const outline = outlineOf(spots);
  const isSeen = outline.length > 2;
  element.style.display = isSeen ? "" : "none";
  if (!isSeen) return false;
  const [left, top] = [Math.min(...outline.map(({ x }) => x)), Math.min(...outline.map(({ y }) => y))];
  element.style.width = `${(Math.max(...outline.map(({ x }) => x)) - left).toFixed(1)}px`;
  element.style.height = `${(Math.max(...outline.map(({ y }) => y)) - top).toFixed(1)}px`;
  element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  element.style.setProperty("--outline", `polygon(${outline.map(({ x, y }) => `${(x - left).toFixed(1)}px ${(y - top).toFixed(1)}px`).join(", ")})`);
  return true;
}

/** What covers that which a button stands for, named for what that is: the two light up together while either is pointed at, and a click on it is a click on the button. */
export function coveringFor(button: HTMLButtonElement, name: string): HTMLElement {
  const covering = el("div", { className: "covering", attrs: { "aria-hidden": "true", "data-covers": name }, onClick: () => button.click() });
  pointTogether([button, covering]);
  return covering;
}

/** Has all of these be `pointed` while any of them is pointed at, as they stand for one thing. */
export function pointTogether(all: readonly HTMLElement[]): void {
  for (const each of all) {
    for (const [event, isPointed] of [["pointerenter", true], ["pointerleave", false]] as const) {
      each.addEventListener(event, () => {
        for (const { classList } of all) classList.toggle("pointed", isPointed);
      });
    }
  }
}

/** The line drawn tight round these spots, from one of them to the next, with no dents (Andrew's monotone chain). */
export function outlineOf(spots: readonly Spot[]): readonly Spot[] {
  const sorted = spots.toSorted((one, other) => one.x - other.x || one.y - other.y);
  const half = (along: readonly Spot[]) => {
    const line: Spot[] = [];
    for (const spot of along) {
      while (line.length > 1 && turnAt(line.at(-2) as Spot, line.at(-1) as Spot, spot) <= 0) line.pop();
      line.push(spot);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/** Which way the line from one spot over the next to a third turns: 0 for straight on. */
function turnAt(from: Spot, over: Spot, to: Spot): number {
  return (over.x - from.x) * (to.y - from.y) - (over.y - from.y) * (to.x - from.x);
}
