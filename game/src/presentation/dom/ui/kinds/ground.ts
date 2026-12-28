import type { Drawn } from "../../../ui/piece";

/** What lies under all that an element holds, such as a parchment, drawn on the element itself. */
export class Ground implements Drawn {
  readonly isDrawn = true;
  /** Lays it under what this element holds; gives what takes it away again. */
  readonly layUnder: (element: HTMLElement) => () => void;

  constructor(layUnder: (element: HTMLElement) => () => void) {
    this.layUnder = layUnder;
  }
}

/** Lays under an element what it is to stand on now, once each. */
export class Grounded {
  private readonly element: HTMLElement;
  private ground: Drawn | undefined;
  private take: () => void = () => undefined;

  constructor(element: HTMLElement) {
    this.element = element;
  }

  show(ground: Drawn | undefined): void {
    if (ground === this.ground) return;
    this.take();
    this.ground = ground;
    this.take = ground ? (ground as Ground).layUnder(this.element) : () => undefined;
  }

  leave(): void {
    this.show(undefined);
  }
}
