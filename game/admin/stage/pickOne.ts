/** A row of buttons over a 3D view, one for each thing it can be shown as, of which one is always pressed. */
export class PickOne<T extends { readonly label: string }> {
  readonly element: HTMLElement;
  private readonly first: T;
  private picked: T;
  private isOffered: (option: T) => boolean = () => true;
  private readonly changed: () => void;
  private readonly buttons: readonly { readonly option: T; readonly button: HTMLButtonElement }[];

  /** `changed` is told whenever another one is to be shown. */
  constructor(document: Document, options: readonly [T, ...T[]], changed: () => void) {
    this.changed = changed;
    this.first = this.picked = options[0];
    this.buttons = options.map((option) => ({ option, button: pressable(document, option.label, () => this.pick(option)) }));
    this.element = boxOf(document, "version-buttons", this.buttons.map(({ button }) => button));
    this.mark();
  }

  /** The one in use: the one picked, or the first while that one isn't offered. */
  get current(): T {
    return this.isOffered(this.picked) ? this.picked : this.first;
  }

  /** Offers only those that this says yes to. */
  offer(isOffered: (option: T) => boolean): void {
    this.isOffered = isOffered;
    this.mark();
  }

  private pick(option: T): void {
    const before = this.current;
    this.picked = option;
    if (this.current === before) return;
    this.mark();
    this.changed();
  }

  private mark(): void {
    for (const { option, button } of this.buttons) {
      button.hidden = !this.isOffered(option);
      button.setAttribute("aria-pressed", String(option === this.current));
    }
  }
}

export function pressable(document: Document, label: string, press: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", press);
  return button;
}

export function boxOf(document: Document, className: string, inside: readonly HTMLElement[]): HTMLElement {
  const box = document.createElement("div");
  box.className = className;
  box.append(...inside);
  return box;
}
