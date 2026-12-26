import type { StageLookFactory } from "./stageLook.ts";

/** A version things are looked at in. */
export interface Version {
  readonly id: string;
  readonly label: string;
  /** Whether it shows what was made for pixel art, where a thing has it: otherwise the best there is. */
  readonly pixelArt: boolean;
  /** Whether it shows figures as an AI drew them, where they have been: only what has such figures is offered it. */
  readonly drawn?: boolean;
  /** How a 3D view draws in it. */
  readonly look: StageLookFactory;
  /** The same seen without perspective, where that is a choice: a thing then keeps its size however far off it stands. */
  readonly flat?: Version;
}

/** The versions there are, the one shown at first in front. */
export type Versions = readonly [Version, ...Version[]];

/**
 * The switch between the versions, for the top of one 3D view: a button for each, the one in use pressed, and one
 * that turns perspective off and on again while a version that offers the choice is shown. Every view has a switch
 * of its own, so what is chosen over one leaves all the others as they are.
 */
export class VersionSwitch {
  readonly element: HTMLElement;
  private readonly first: Version;
  private chosen: Version;
  private isOffered: (version: Version) => boolean = () => true;
  private inPerspective = true;
  private readonly buttons: readonly { readonly version: Version; readonly button: HTMLButtonElement }[];
  private readonly perspective: HTMLButtonElement;
  private readonly changed: () => void;

  /** `changed` is told whenever another version is to be shown. */
  constructor(document: Document, versions: Versions, changed: () => void) {
    this.first = this.chosen = versions[0];
    this.changed = changed;
    this.buttons = versions.map((version) => ({ version, button: pressable(document, version.label, () => this.choose(version, this.inPerspective)) }));
    this.perspective = pressable(document, "Perspective", () => this.choose(this.chosen, !this.inPerspective));
    this.element = boxOf(document, "version-switch", [boxOf(document, "version-buttons", [this.perspective]), boxOf(document, "version-buttons", this.buttons.map(({ button }) => button))]);
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", "Version");
    this.mark();
  }

  /** The version to show now. */
  get current(): Version {
    const { inUse } = this;
    return this.inPerspective ? inUse : (inUse.flat ?? inUse);
  }

  /** Offers only the versions that this says yes to: the one chosen is in use again once it is offered again, the first meanwhile. */
  offer(isOffered: (version: Version) => boolean): void {
    this.isOffered = isOffered;
    this.mark();
  }

  private get inUse(): Version {
    return this.isOffered(this.chosen) ? this.chosen : this.first;
  }

  private choose(version: Version, inPerspective: boolean): void {
    const before = this.current;
    this.chosen = version;
    this.inPerspective = inPerspective;
    if (this.current === before) return;
    this.mark();
    this.changed();
  }

  private mark(): void {
    const { inUse } = this;
    for (const { version, button } of this.buttons) {
      button.hidden = !this.isOffered(version);
      button.setAttribute("aria-pressed", String(version === inUse));
    }
    this.perspective.setAttribute("aria-pressed", String(this.inPerspective));
    (this.perspective.parentElement as HTMLElement).hidden = !inUse.flat;
  }
}

function pressable(document: Document, label: string, press: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", press);
  return button;
}

function boxOf(document: Document, className: string, inside: readonly HTMLElement[]): HTMLElement {
  const box = document.createElement("div");
  box.className = className;
  box.append(...inside);
  return box;
}
