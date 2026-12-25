/** Keys that say nothing by themselves: those pressed on the way to another key, or to leave the page. */
const IGNORED_KEYS = new Set(["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock"]);

/** Keeps every key from the rest of the page and calls `pressed` for each instead, until told to stop. */
export function takeAnyKey(page: Document, pressed: () => void): () => void {
  const stop = new AbortController();
  page.addEventListener("keydown", (event) => {
    if (IGNORED_KEYS.has(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) pressed();
  }, { capture: true, signal: stop.signal });
  return () => stop.abort();
}
