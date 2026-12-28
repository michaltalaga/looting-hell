import type { PictureSize, Turntable } from "./campScene";
import "./turnable.css";

/** How far somebody is turned by each pixel of a drag, in degrees: right round by a drag about as long as their card is wide. */
const DEGREES_PER_PIXEL = 1;

/**
 * Lets whoever is pictured in a place be turned round by a drag across it. They are made ready as the mouse comes over
 * the place, so that they follow the first drag, and stay for as long as the place is on the page.
 */
export function turnable(place: HTMLElement, standThere: () => Promise<Turntable | null>): HTMLElement {
  place.classList.add("turnable");
  const canvas = document.createElement("canvas");
  let table: Promise<Turntable | null> | null = null;
  let turned = 0;
  /** Where the pointer that turns them is, across the window. */
  let heldAt: number | null = null;
  /** The turn being drawn, and whether they were turned further since. */
  let drawing = false;
  let isBehind = false;

  const stand = () => {
    if (table) return table;
    table = standThere();
    whenGone(place, () => void table?.then((stood) => stood?.leave()));
    return table;
  };
  const draw = async (): Promise<void> => {
    isBehind = drawing;
    if (drawing) return;
    drawing = true;
    try {
      const size: PictureSize = { width: place.clientWidth, height: place.clientHeight };
      const stood = await stand();
      await stood?.draw(turned, canvas, size);
      if (stood && turned !== 0 && canvas.parentNode !== place) place.replaceChildren(canvas);
    } catch (error) {
      console.warn("Nobody could be turned round", error);
      isBehind = false;
    } finally {
      drawing = false;
    }
    if (isBehind) await draw();
  };

  place.addEventListener("pointerenter", () => void (table ?? draw()));
  place.addEventListener("pointerdown", ({ pointerId, clientX }) => {
    place.setPointerCapture(pointerId);
    heldAt = clientX;
  });
  place.addEventListener("pointermove", ({ clientX }) => {
    if (heldAt === null || clientX === heldAt) return;
    turned += (clientX - heldAt) * DEGREES_PER_PIXEL;
    heldAt = clientX;
    void draw();
  });
  place.addEventListener("lostpointercapture", () => (heldAt = null));
  return place;
}

/** Calls back once something that is on the page isn't there any more. */
function whenGone(element: HTMLElement, then: () => void): void {
  // It has no size then, which is told of.
  const sizes = new ResizeObserver(() => {
    if (element.isConnected) return;
    sizes.disconnect();
    then();
  });
  sizes.observe(element);
}
