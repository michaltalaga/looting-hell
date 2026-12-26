/** How far a press may move and still count as a click rather than a drag, in pixels. */
const CLICK_SLOP = 6;
/** The one button of a mouse that picks things: the others only look round. A finger counts as it. */
const MAIN_BUTTON = 0;

/** Calls back for each press on the element that didn't drag, as a drag moves the camera there; neither a second finger, wherever it lands, nor another button of the mouse ever clicks. */
export function listenForClicks(element: HTMLElement, onClick: (event: PointerEvent) => void): void {
  let press: { readonly x: number; readonly y: number } | null = null;
  element.addEventListener("pointerdown", (event) => {
    press = event.isPrimary && event.button === MAIN_BUTTON ? { x: event.offsetX, y: event.offsetY } : null;
  });
  element.addEventListener("pointerup", (event) => {
    const began = press;
    press = null;
    if (began && Math.hypot(event.offsetX - began.x, event.offsetY - began.y) <= CLICK_SLOP) onClick(event);
  });
}

/** Told by an element when something drawn in it, such as a building in the 3D camp, was picked. */
export const PICKED = "picked";
