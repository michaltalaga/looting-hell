import { boxOf, PickOne, pressable } from "./pickOne.ts";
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
  private inPerspective = true;
  private readonly versions: PickOne<Version>;
  private readonly perspective: HTMLButtonElement;

  /** `changed` is told whenever another version is to be shown. */
  constructor(document: Document, versions: Versions, changed: () => void) {
    this.versions = new PickOne(document, versions, () => {
      this.mark();
      changed();
    });
    this.perspective = pressable(document, "Perspective", () => {
      this.inPerspective = !this.inPerspective;
      this.mark();
      changed();
    });
    this.element = boxOf(document, "version-switch", [boxOf(document, "version-buttons", [this.perspective]), this.versions.element]);
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", "Version");
    this.mark();
  }

  /** The version to show now. */
  get current(): Version {
    const chosen = this.versions.current;
    return this.inPerspective ? chosen : (chosen.flat ?? chosen);
  }

  /** Offers only the versions that this says yes to: the one chosen is in use again once it is offered again, the first meanwhile. */
  offer(isOffered: (version: Version) => boolean): void {
    this.versions.offer(isOffered);
    this.mark();
  }

  private mark(): void {
    this.perspective.setAttribute("aria-pressed", String(this.inPerspective));
    (this.perspective.parentElement as HTMLElement).hidden = !this.versions.current.flat;
  }
}
