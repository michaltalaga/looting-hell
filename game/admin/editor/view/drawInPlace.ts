/** The parts of a page that scroll on their own: a record's fields, and its long lists. */
const RECORD = "[data-record]";
const LIST = "details.list";
const ITEM = "[data-item]";

/** Draws a page again with each part of it scrolled as far as it was, and with what was just added to a list brought into sight. */
export function drawInPlace(page: HTMLElement, draw: () => void): void {
  const scroll = page.scrollTop;
  const before = new Map(scrolledParts(page).map((part) => [nameOf(part), { scroll: part.scrollTop, items: new Set(itemsOf(part).map(itemName)) }]));
  draw();
  page.scrollTop = scroll;
  const kept = scrolledParts(page).flatMap((part) => {
    const was = before.get(nameOf(part));
    return was ? [{ part, was }] : [];
  });
  for (const { part, was } of kept) part.scrollTop = was.scroll;
  for (const { part, was } of kept) itemsOf(part).findLast((item) => !was.items.has(itemName(item)))?.scrollIntoView?.({ block: "nearest" });
}

const scrolledParts = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>(`${RECORD}, ${LIST}`)];

/** A part's name, the same each time it is drawn: the record it is on, and which of its lists it is. */
const nameOf = (part: HTMLElement) => JSON.stringify([part.closest(RECORD)?.getAttribute("data-record"), part.getAttribute("data-fold"), part.closest(ITEM)?.getAttribute("data-item")]);

const itemName = (item: HTMLElement) => item.getAttribute("data-item");

const itemsOf = (part: HTMLElement) => (part.matches(LIST) ? [...part.querySelectorAll<HTMLElement>(ITEM)].filter((item) => item.closest(LIST) === part) : []);
