/** What the eye reads of a part of a page: "$" where a gold icon stands, and none of the words kept for whoever has the page read to them. */
export function asSeen(part: Element): string {
  const copy = part.cloneNode(true) as Element;
  for (const unseen of copy.querySelectorAll(".unseen")) unseen.remove();
  for (const icon of copy.querySelectorAll(".gold-icon")) icon.replaceWith("$");
  return copy.textContent;
}

/** The texts of a page that tell a sum of gold in words, where the player should see the icon (Michal, 2026-12-26). */
export function sumsInWords(page: Element): readonly string[] {
  const sums: string[] = [];
  const texts = page.ownerDocument.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode;
    if (/\d gold\b/.test(text.nodeValue ?? "")) sums.push(text.nodeValue ?? "");
  }
  return sums;
}
