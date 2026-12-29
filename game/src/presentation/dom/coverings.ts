import "./coverings.css";
import type { Spot } from "../space/spot";
import { el } from "./elements";

/**
 * Lays an element over all of a thing in the picture, whatever its shape, by spots all over it: as large as the thing is seen, and the
 * page's style cuts it to the thing's own outline, `--outline`. It goes where the thing isn't seen; says whether it is there.
 * `lit`: the spots of what alone lights up in it, `--lit-part`; all of it when left out.
 */
export function coverSpots(element: HTMLElement, spots: readonly Spot[], lit?: readonly Spot[]): boolean {
  const outline = outlineOf(spots);
  const isSeen = outline.length > 2;
  element.style.display = isSeen ? "" : "none";
  if (!isSeen) return false;
  const { left, top, width, height } = boxRound(outline);
  element.style.width = `${width.toFixed(1)}px`;
  element.style.height = `${height.toFixed(1)}px`;
  element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  element.style.setProperty("--outline", `polygon(${outline.map(({ x, y }) => `${(x - left).toFixed(1)}px ${(y - top).toFixed(1)}px`).join(", ")})`);
  if (lit && lit.length > 0) element.style.setProperty("--lit-part", lightRound(boxRound(lit), left, top));
  else element.style.removeProperty("--lit-part");
  return true;
}

function boxRound(spots: readonly Spot[]) {
  const [xs, ys] = [spots.map(({ x }) => x), spots.map(({ y }) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

/** The size and place of a light that goes all round this box, corners and all, as a gradient takes it, in what begins that far left and down. */
function lightRound({ left, top, width, height }: ReturnType<typeof boxRound>, fromLeft: number, fromTop: number): string {
  const inPixels = (length: number) => `${length.toFixed(1)}px`;
  return `${inPixels(width * Math.SQRT1_2)} ${inPixels(height * Math.SQRT1_2)} at ${inPixels(left + width / 2 - fromLeft)} ${inPixels(top + height / 2 - fromTop)}`;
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
