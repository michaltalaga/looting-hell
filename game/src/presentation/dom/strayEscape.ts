/**
 * Has Escape heard where the player clicked last while nothing on the page has the keys, as after a click on a thing in a 3D
 * picture, on a card's bare paper, or on a button that is gone since: whatever lies open there closes as it would had the click
 * been on a button. `root` holds all the screens.
 */
export function hearStrayEscape(root: HTMLElement): void {
  const page = root.ownerDocument;
  /** What was clicked last, and all that it lay in, from the inside out. */
  let clicked: readonly EventTarget[] = [];
  root.addEventListener("pointerdown", (event) => void (clicked = event.composedPath()), { capture: true });
  page.addEventListener("keydown", ({ key, target }) => {
    if (key !== "Escape" || target !== page.body) return;
    const there = clicked.find((each) => each instanceof Element && each.isConnected);
    if (there instanceof Element && root.contains(there)) there.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}
