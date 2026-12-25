/** What a drag, a wheel or a pinch over the camp asks for: to move with the pointer, or to go nearer (positive) or further. A wheel turned sideways moves it as a drag does. */
export interface Dragged {
  /** The pointer moved this many pixels, the ground under it with it. */
  drag(right: number, down: number): void;
  /** Goes this many notches of a wheel nearer. */
  nearer(notches: number): void;
}

/** A pointer that has moved less than this many pixels was a click. */
const CLICK_WITHIN = 6;
/** One notch of a mouse wheel, in the pixels it reports, and how far two fingers part for as much, in pixels. */
const NOTCH = 100;
const PINCH_NOTCH = 40;

/** Listens to an element, buttons over it included, for drags, wheels and pinches; a drag that ends over a button doesn't press it. Returns what stops it. */
export function listenForDrags(element: HTMLElement, dragged: Dragged): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let swept = false;
  const spanOf = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const listeners = {
    pointerdown: (event: PointerEvent) => {
      if (pointers.size === 0) {
        moved = 0;
        swept = false;
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    },
    pointermove: (event: PointerEvent) => {
      const from = pointers.get(event.pointerId);
      if (!from) return;
      const before = spanOf();
      const step = { x: event.clientX - from.x, y: event.clientY - from.y };
      moved += Math.hypot(step.x, step.y);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (moved < CLICK_WITHIN) return;
      swept = true;
      if (pointers.size === 1) dragged.drag(step.x, step.y);
      else dragged.nearer((spanOf() - before) / PINCH_NOTCH);
    },
    pointerup: (event: PointerEvent) => {
      pointers.delete(event.pointerId);
    },
    pointercancel: (event: PointerEvent) => {
      pointers.delete(event.pointerId);
    },
    wheel: (event: WheelEvent) => {
      event.preventDefault();
      dragged.nearer(-event.deltaY / NOTCH);
      if (event.deltaX !== 0) dragged.drag(-event.deltaX, 0);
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
  element.addEventListener("wheel", listeners.wheel, { passive: false });
  element.addEventListener("click", listeners.click, { capture: true });
  view.addEventListener("pointermove", listeners.pointermove);
  view.addEventListener("pointerup", listeners.pointerup);
  view.addEventListener("pointercancel", listeners.pointercancel);
  return () => {
    element.removeEventListener("pointerdown", listeners.pointerdown);
    element.removeEventListener("wheel", listeners.wheel);
    element.removeEventListener("click", listeners.click, { capture: true });
    view.removeEventListener("pointermove", listeners.pointermove);
    view.removeEventListener("pointerup", listeners.pointerup);
    view.removeEventListener("pointercancel", listeners.pointercancel);
  };
}
