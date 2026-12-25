import type { SoundPlayer } from "../../application/sound/soundPlayer";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { PICKED } from "../dom/clicks";

/** What a click on answers with a click of its own. */
const CLICKABLE = "button, a[href], summary, [role='menuitem'], input";
/** What the player does that a browser takes as leave to be heard. */
const TOUCHES = ["pointerdown", "pointerup", "keydown", "click"] as const;

/** Every button, link and slider of the page clicks when used, and so does whatever is picked in a 3D view. */
export function clicksHeard(page: Document, player: Pick<SoundPlayer, "play">): void {
  page.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest(CLICKABLE)) player.play("click");
  }, { capture: true });
  // A slider let go: its click is heard at the volume just set.
  page.addEventListener("change", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.type === "range") player.play("click");
  });
  page.addEventListener(PICKED, () => player.play("click"));
}

/** Tells of each time the player touches the page, which is when the browser first lets it be heard. */
export function onTouch(page: Document, touched: () => void): void {
  for (const type of TOUCHES) page.addEventListener(type, touched, { capture: true, passive: true });
}

/** Tells whether the game is in the background, now and whenever it changes: its tab is hidden, or the player is at another window. */
export function onBackground(window: Window, told: (inBackground: boolean) => void): Unsubscribe {
  const { document } = window;
  const tell = () => told(document.hidden || !document.hasFocus());
  document.addEventListener("visibilitychange", tell);
  window.addEventListener("focus", tell);
  window.addEventListener("blur", tell);
  tell();
  return () => {
    document.removeEventListener("visibilitychange", tell);
    window.removeEventListener("focus", tell);
    window.removeEventListener("blur", tell);
  };
}
