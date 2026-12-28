import { takeAnyKey } from "../../anyKey";

/** Has every click on an element and every key do one thing, in place of all else, for as long as it is asked to. */
export class AnyInput {
  private readonly element: HTMLElement;
  private told: (() => void) | undefined;
  private letGo: (() => void) | null = null;

  constructor(element: HTMLElement) {
    this.element = element;
  }

  show(told: (() => void) | undefined): void {
    this.told = told;
    if (!told) this.leave();
    else this.letGo ??= this.take();
  }

  leave(): void {
    this.letGo?.();
    this.letGo = null;
  }

  private take(): () => void {
    const tell = () => this.told?.();
    this.element.addEventListener("pointerdown", tell);
    const giveKeysBack = takeAnyKey(this.element.ownerDocument, tell);
    return () => {
      this.element.removeEventListener("pointerdown", tell);
      giveKeysBack();
    };
  }
}
