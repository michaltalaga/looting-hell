/** What the mouse does to the camera. */
export interface CameraHand {
  /** Turned by dragging, in pixels right and down. */
  turnBy(right: number, down: number): void;
  /** Pushed across the board by dragging with the right button, in pixels right and down. */
  pushBy(right: number, down: number): void;
  /** Zoomed by this many steps (see BoardStage.zoom). */
  zoomBy(steps: number): void;
}

const LEFT_BUTTON = 0;
/** How far the wheel turns for one step of zoom. */
const WHEEL_STEP = 700;

/** Passes drags and the wheel on a canvas to the camera; returns how to stop. */
export function steerByMouse(canvas: HTMLCanvasElement, hand: CameraHand): () => void {
  const listening = new AbortController();
  const { signal } = listening;
  let drag: { x: number; y: number; turns: boolean } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    drag = { x: event.clientX, y: event.clientY, turns: event.button === LEFT_BUTTON };
    canvas.setPointerCapture?.(event.pointerId);
  }, { signal });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const [right, down] = [event.clientX - drag.x, event.clientY - drag.y];
    drag = { ...drag, x: event.clientX, y: event.clientY };
    if (drag.turns) hand.turnBy(right, down);
    else hand.pushBy(right, down);
  }, { signal });
  for (const end of ["pointerup", "pointercancel"] as const) canvas.addEventListener(end, () => (drag = null), { signal });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    hand.zoomBy(-event.deltaY / WHEEL_STEP);
  }, { signal, passive: false });
  return () => listening.abort();
}
