import type { Spot } from "../space/spot";
import type { Dragged, MoreUses } from "../ui/steering";
import { CLICK_SLOP, MAIN_BUTTON } from "./clicks";

/** One notch of a mouse wheel, in the pixels it reports, and how far two fingers part for as much, in pixels. */
const NOTCH = 100;
const PINCH_NOTCH = 40;
/** How far one looks round for each pixel of a drag, in radians. */
const LOOK_PER_PIXEL = 0.005;
const MIDDLE_BUTTON = 1;

/** A pointer that is down: where it is, whether it looks round, as every button of a mouse but the main one does, and where the box it draws was begun, if it draws one. */
interface Down extends Spot {
  readonly looks: boolean;
  readonly boxFrom: Spot | null;
}

/** Listens to an element, buttons over it included, for drags, wheels and pinches; a drag that ends over a button doesn't press it. What scrolls by itself in it, as a long list on a phone, keeps them for that. Returns what stops it. */
export function listenForDrags(element: HTMLElement, dragged: Dragged, { boxing, rising }: MoreUses = {}): () => void {
  const pointers = new Map<number, Down>();
  let moved = 0;
  let swept = false;
  /** How far apart two fingers are, which way one is from the other, and the middle between them. */
  const fingers = () => {
    const [a, b] = [...pointers.values()];
    if (!a || !b) return null;
    return { span: Math.hypot(a.x - b.x, a.y - b.y), way: Math.atan2(b.y - a.y, b.x - a.x), middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };
  const turnWheel = (notches: number, to: Spot, isToRise: boolean) => {
    // Turned toward the player it takes the view away from the ground, so with Ctrl held it goes up as well.
    if (isToRise && rising?.begins()) rising.rise(-notches);
    else dragged.nearer(notches, to);
  };
  const listeners = {
    pointerdown: (event: PointerEvent) => {
      if (scrolls(event.target, element)) return;
      if (pointers.size === 0) {
        moved = 0;
        swept = false;
      }
      const at = { x: event.clientX, y: event.clientY };
      const isMain = event.button === MAIN_BUTTON;
      pointers.set(event.pointerId, { ...at, looks: !isMain, boxFrom: isMain && event.shiftKey && pointers.size === 0 && boxing?.begins() ? at : null });
    },
    pointermove: (event: PointerEvent) => {
      const from = pointers.get(event.pointerId);
      if (!from) return;
      const before = fingers();
      const step = { x: event.clientX - from.x, y: event.clientY - from.y };
      moved += Math.hypot(step.x, step.y);
      pointers.set(event.pointerId, { ...from, x: event.clientX, y: event.clientY });
      if (moved <= CLICK_SLOP) return;
      swept = true;
      const now = fingers();
      if (from.boxFrom) boxing?.draw(from.boxFrom, { x: event.clientX, y: event.clientY });
      else if (before && now) {
        dragged.nearer((now.span - before.span) / PINCH_NOTCH, now.middle);
        // The ground turns with the fingers, so the viewer turns the other way.
        dragged.look(-turnBetween(before.way, now.way), 0);
      } else if (from.looks) dragged.look(step.x * LOOK_PER_PIXEL, step.y * LOOK_PER_PIXEL);
      else dragged.drag(step.x, step.y, { x: from.x, y: from.y });
    },
    pointerup: (event: PointerEvent) => {
      const boxFrom = pointers.get(event.pointerId)?.boxFrom;
      pointers.delete(event.pointerId);
      if (boxFrom && swept) boxing?.end(boxFrom, { x: event.clientX, y: event.clientY });
    },
    pointercancel: (event: PointerEvent) => {
      if (pointers.get(event.pointerId)?.boxFrom) boxing?.giveUp();
      pointers.delete(event.pointerId);
    },
    wheel: (event: WheelEvent) => {
      if (scrolls(event.target, element)) return;
      event.preventDefault();
      const at = { x: event.clientX, y: event.clientY };
      if (event.deltaY !== 0) turnWheel(-event.deltaY / NOTCH, at, event.ctrlKey || event.metaKey);
      if (event.deltaX !== 0) dragged.drag(-event.deltaX, 0, at);
    },
    // The middle button looks round, so it doesn't start the browser's own scrolling.
    mousedown: (event: MouseEvent) => {
      if (event.button === MIDDLE_BUTTON) event.preventDefault();
    },
    // The right button looks round, so it opens no menu, wherever it is let go.
    contextmenu: (event: MouseEvent) => {
      if (swept || (event.target instanceof Node && element.contains(event.target))) event.preventDefault();
    },
    click: (event: MouseEvent) => {
      if (!swept) return;
      swept = false;
      event.stopPropagation();
      event.preventDefault();
    },
  };
  // Moves and lifts are heard wherever they happen, so a drag off the edge still ends.
  const view = element.ownerDocument.defaultView ?? window;
  element.addEventListener("pointerdown", listeners.pointerdown);
  element.addEventListener("mousedown", listeners.mousedown);
  element.addEventListener("wheel", listeners.wheel, { passive: false });
  element.addEventListener("click", listeners.click, { capture: true });
  view.addEventListener("pointermove", listeners.pointermove);
  view.addEventListener("pointerup", listeners.pointerup);
  view.addEventListener("pointercancel", listeners.pointercancel);
  view.addEventListener("contextmenu", listeners.contextmenu);
  return () => {
    element.removeEventListener("pointerdown", listeners.pointerdown);
    element.removeEventListener("mousedown", listeners.mousedown);
    element.removeEventListener("wheel", listeners.wheel);
    element.removeEventListener("click", listeners.click, { capture: true });
    view.removeEventListener("pointermove", listeners.pointermove);
    view.removeEventListener("pointerup", listeners.pointerup);
    view.removeEventListener("pointercancel", listeners.pointercancel);
    view.removeEventListener("contextmenu", listeners.contextmenu);
  };
}

/** Whether something at which a pointer is, or anything round it up to an element, has more in it than it shows, and scrolls to that. */
function scrolls(at: EventTarget | null, upTo: HTMLElement): boolean {
  for (let each = at instanceof HTMLElement ? at : null; each && upTo.contains(each); each = each.parentElement) {
    if (each.scrollHeight > each.clientHeight && /auto|scroll/.test(getComputedStyle(each).overflowY)) return true;
  }
  return false;
}

/** How far from one way to another, the shorter way round, in radians. */
function turnBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
