/** The wheel with Ctrl held, or two fingers on a touchpad, go nearer in the game's 3D views, and never make the page itself larger or smaller, wherever on it the mouse is. Ctrl with + and - still does that. Every page of the game calls it. */
export function noPageZoom(page: Document): void {
  // Told that it listens in earnest: a browser may otherwise zoom before it asks.
  page.addEventListener("wheel", (event) => {
    if (event.ctrlKey) event.preventDefault();
  }, { passive: false });
}
