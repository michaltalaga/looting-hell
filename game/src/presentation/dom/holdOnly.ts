/**
 * Has an element hold these, in this order, and nothing else, without taking off the page what it holds already: whatever is
 * taken off and put back blinks, as its animations begin anew and a 3D picture is gone until it is drawn again.
 */
export function holdOnly(element: Element, children: readonly Element[]): void {
  for (const child of [...element.childNodes]) if (!children.some((each) => each === child)) child.remove();
  let next = element.firstChild;
  for (const child of children) {
    if (child === next) next = child.nextSibling;
    else element.insertBefore(child, next);
  }
}
