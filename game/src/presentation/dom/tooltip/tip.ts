/** Where an element keeps what it says of itself to whoever points at it. */
const TIP = "data-tip";

/**
 * Has an element say these words to whoever points at it, or nothing any more: the page's `Tooltip` shows them, never the browser, as
 * it would a `title`. They are read to whoever has the page read to them too, unless the element says them already.
 */
export function setTip(element: Element, words: string | null): void {
  const isNews = words !== element.getAttribute("aria-label") && words !== element.textContent;
  for (const [name, value] of [[TIP, words], ["aria-description", isNews ? words : null]] as const) {
    if (value) element.setAttribute(name, value);
    else element.removeAttribute(name);
  }
}

/** What an element says of itself, or null. */
export const tipOf = (element: Element): string | null => element.getAttribute(TIP);

/** The element that has something to say where the player points: the innermost one that does. */
export const tippedAt = (target: EventTarget | null): Element | null => (target instanceof Element ? target.closest(`[${TIP}]`) : null);
