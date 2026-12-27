import { replay } from "../title/styles/kit";

/** A sign over the field that is up for a while and gone again by itself: the player looks at the field and may click there meanwhile. While it is up it has the class `up`. */
export class PassingSign {
  readonly element: HTMLElement;
  private readonly upFor: number;
  private falling: ReturnType<typeof setTimeout> | null = null;

  /** It is up for this many milliseconds, from its coming until it is gone, as its style has it. */
  constructor(element: HTMLElement, upFor: number) {
    this.element = element;
    this.upFor = upFor;
  }

  show(): void {
    this.forget();
    replay(this.element, "up");
    this.falling = setTimeout(() => this.takeDown(), this.upFor);
  }

  /** Nothing of it is left on the screen. */
  takeDown(): void {
    this.forget();
    this.element.classList.remove("up");
  }

  dispose(): void {
    this.takeDown();
    this.element.remove();
  }

  private forget(): void {
    if (this.falling !== null) clearTimeout(this.falling);
    this.falling = null;
  }
}
