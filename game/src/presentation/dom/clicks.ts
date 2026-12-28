import type { PointerPlace } from "./dragging";

/** How far a press may move and still count as a click rather than a drag, in pixels. */
export const CLICK_SLOP = 6;
/** The one button of a mouse that picks things: the others only look round. A finger counts as it. */
export const MAIN_BUTTON = 0;
/** The button that looks round as it drags, and lets go of what was picked where it doesn't. */
export const RIGHT_BUTTON = 2;

/** Calls back for each press of this button on the element that didn't drag, as a drag moves the camera there; neither a second finger, wherever it lands, nor another button of the mouse ever clicks. */
export function listenForClicks(element: HTMLElement, onClick: (event: PointerEvent) => void, button = MAIN_BUTTON): void {
  let press: { readonly x: number; readonly y: number } | null = null;
  element.addEventListener("pointerdown", (event) => {
    press = event.isPrimary && event.button === button ? { x: event.offsetX, y: event.offsetY } : null;
  });
  element.addEventListener("pointerup", (event) => {
    const began = press;
    press = null;
    if (began && Math.hypot(event.offsetX - began.x, event.offsetY - began.y) <= CLICK_SLOP) onClick(event);
  });
}

/** Where the mouse rests on an element, in its pixels, told whenever asked: nowhere once it has left, while it drags, nor for a finger, which points at nothing until it clicks. */
export function restingMouse(element: HTMLElement): () => PointerPlace | null {
  let at: PointerPlace | null = null;
  const follow = ({ pointerType, buttons, offsetX, offsetY }: PointerEvent) => {
    at = pointerType === "touch" || buttons !== 0 ? null : { x: offsetX, y: offsetY };
  };
  for (const type of ["pointermove", "pointerup"] as const) element.addEventListener(type, follow);
  for (const type of ["pointerleave", "pointercancel"] as const) {
    element.addEventListener(type, () => {
      at = null;
    });
  }
  return () => at;
}

/** Told by an element when something drawn in it, such as a building in the 3D camp, was picked. */
export const PICKED = "picked";
