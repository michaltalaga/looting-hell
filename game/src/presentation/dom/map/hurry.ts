/**
 * Whether the player is in a hurry while a way down is opened before their eyes: a click or a key has all of it there at once, however
 * much there still is to come. It does nothing besides, unless it is a click on a button: so nobody who is in a hurry is out of the map at once.
 */
export class Hurry {
  private readonly listening = new AbortController();
  private readonly told: (() => void)[] = [];
  private asked = false;

  /** `place`: where it is clicked. A key is heard wherever the keyboard is, as whatever had it may be gone meanwhile. */
  constructor(place: HTMLElement) {
    for (const [type, where] of [["click", place], ["keydown", place.ownerDocument]] as const) where.addEventListener(type, (event: Event) => this.hear(event, place), { capture: true, signal: this.listening.signal });
  }

  get isAsked(): boolean {
    return this.asked;
  }

  /** Calls back once the player is in a hurry, or at once if they are already. */
  whenAsked(tell: () => void): void {
    if (this.asked) tell();
    else this.told.push(tell);
  }

  /** There is nothing left to be hurried. */
  isOver(): void {
    this.listening.abort();
  }

  private hear(event: Event, place: HTMLElement): void {
    if (!place.isConnected || (event instanceof KeyboardEvent && event.repeat)) return;
    if (!(event.target instanceof Element && event.target.closest("button"))) event.stopPropagation();
    this.asked = true;
    for (const tell of this.told.splice(0)) tell();
  }
}
