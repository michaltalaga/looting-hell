import type { RandomSource } from "../../../domain/ports/randomSource";

/** Where the title screens' pictures are served from. */
export const TITLE_ART = "/title/";

export const TAU = Math.PI * 2;

export function between(random: RandomSource, min: number, max: number): number {
  return min + random.next() * (max - min);
}

export function oneOf<T>(random: RandomSource, items: readonly T[]): T {
  return items[Math.floor(random.next() * items.length)] as T;
}

/** Restarts a CSS animation tied to a class: reading the layout between takes and puts makes the browser see both. */
export function replay(element: Element, className: string): void {
  element.classList.remove(className);
  element.getBoundingClientRect();
  element.classList.add(className);
}

/** The centre of an element on screen. */
export function centreOf(element: Element): { x: number; y: number } {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** A point of an element's box, given as fractions of its width and height. */
export function pointIn(element: Element, fx: number, fy: number): { x: number; y: number } {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width * fx, y: box.top + box.height * fy };
}
