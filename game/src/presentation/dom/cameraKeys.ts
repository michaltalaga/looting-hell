import type { HeldKeys, KeyPress } from "../ui/heldKeys";
import { movesCamera } from "../ui/heldKeys";

/** Where keys are typed or pick something, so they aren't the camera's. */
const TAKES_KEYS = "input, textarea, select, [contenteditable], [role=slider], [role=dialog]";

/** Where held keys are heard, and which. */
export interface HeldAt {
  readonly view: Window;
  /** The part of the page they are heard from; all of it unless told otherwise. */
  readonly from?: GlobalEventHandlers;
  /** The keys that do something for as long as they are down, beside the camera's. */
  readonly holdable: () => readonly string[];
}

/**
 * Has the camera's keys and the holdable ones heard: the camera's not where they do something else, nor together with
 * others, as those are the browser's. Alt is kept from the browser once it is held for the game, and so is whatever the
 * camera's keys do there with it. Returns what stops it.
 */
export function hearHeldKeys(keys: HeldKeys, { view, from = view, holdable }: HeldAt): () => void {
  const listening = new AbortController();
  const { signal } = listening;
  from.addEventListener("keydown", (event) => {
    const { code, target, altKey, ctrlKey, metaKey, defaultPrevented } = event;
    if (defaultPrevented) return;
    const isWithOthers = ctrlKey || metaKey || (altKey && !keys.isAnyHeld(isAlt));
    const isCameras = movesCamera(code) && !isWithOthers && !(target instanceof Element && target.closest(TAKES_KEYS));
    if (!isCameras && !holdable().includes(code)) return;
    keys.press(code);
    // Held with Alt, these keys are the browser's too: its menu, the page before this one, the address bar.
    if (altKey) event.preventDefault();
  }, { signal });
  from.addEventListener("keyup", (event) => {
    // Let go on its own, Alt opens the browser's menu.
    if (keys.letGo(event.code) && isAlt(event.code)) event.preventDefault();
  }, { signal });
  for (const left of [from, view]) left.addEventListener("blur", () => keys.letGoOfAll(), { signal });
  // Firefox may open its menu all the same, and then the page never hears that Alt was let go: the mouse tells.
  view.addEventListener("pointermove", ({ altKey }) => {
    if (!altKey) keys.letGoOfAll(isAlt);
  }, { signal, capture: true });
  return () => listening.abort();
}

/** Where pressed keys are heard, and which aren't. */
export interface PressedAt {
  /** What they are pressed at, any of these; those pressed while nothing on the page has the keys count too. */
  readonly at: readonly HTMLElement[];
  /** The part of the page they are heard from. */
  readonly from: GlobalEventHandlers;
  readonly holdable: () => readonly string[];
}

/**
 * Tells of each key pressed there that isn't one to hold, or that is pressed with Ctrl, and of Escape wherever it is pressed, as no
 * button has a use for it. Where `pressed` did something with it, the page doesn't act on it too. Returns what stops it.
 */
export function hearPressedKeys({ at, from, holdable }: PressedAt, pressed: (press: KeyPress) => boolean): () => void {
  const listening = new AbortController();
  from.addEventListener("keydown", (event) => {
    const { code, target, shiftKey: shift, altKey, ctrlKey, metaKey } = event;
    if (code !== "Escape" && !at.some((element) => target === element || target === element.ownerDocument.body)) return;
    const ctrl = ctrlKey || metaKey;
    // Ctrl with Alt is how Windows tells of AltGr, which types letters.
    if (ctrl ? altKey : movesCamera(code) || holdable().includes(code)) return;
    if (pressed({ code, shift, ctrl })) event.preventDefault();
  }, { signal: listening.signal });
  return () => listening.abort();
}

function isAlt(code: string): boolean {
  return code.startsWith("Alt");
}
