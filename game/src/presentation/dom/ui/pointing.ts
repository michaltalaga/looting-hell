import type { PointedBy } from "../../ui/piece";

/** Tells as an element begins to be pointed at and as it no longer is, by the mouse and by the keyboard. Gives what is to be called as it goes, as a browser tells of no pointer leaving what is gone. */
export function hearPointing(element: HTMLElement, tell: (isPointedAt: boolean, by: PointedBy) => void): () => void {
  const by = new Set<PointedBy>();
  const come = (one: PointedBy) => {
    by.add(one);
    tell(true, one);
  };
  const go = (one: PointedBy) => {
    if (by.delete(one)) tell(false, one);
  };
  element.addEventListener("pointerenter", () => come("mouse"));
  element.addEventListener("pointerleave", () => go("mouse"));
  // A click gives a button the keyboard's focus too, which nobody has come to by the keyboard then.
  element.addEventListener("focus", () => element.matches(":focus-visible") && come("keys"));
  element.addEventListener("blur", () => go("keys"));
  return () => {
    for (const one of [...by]) go(one);
  };
}
