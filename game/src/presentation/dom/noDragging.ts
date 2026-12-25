import "./noDragging.css";

/** Where the player types, and words are picked up as anywhere else. */
const TYPED_IN = "input, textarea";

/** A game, not a web page: a drag of the mouse selects no words or pictures and picks none up. Every page of the game calls it. */
export function noDragging(page: Document): void {
  page.addEventListener("dragstart", (event) => {
    if (!(event.target instanceof Element && event.target.matches(TYPED_IN))) event.preventDefault();
  });
}
