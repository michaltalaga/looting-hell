import { boxOf, PickOne } from "./pickOne.ts";
import type { StageLookFactory } from "./stageLook.ts";

/** A version things are looked at in. */
export interface Version {
  readonly id: string;
  readonly label: string;
  /** Which of the models made of a thing it shows, by the name a page knows them by: only what has such models is offered it. */
  readonly shows: string;
  /** How a 3D view draws in it. */
  readonly look: StageLookFactory;
}

/** The versions there are, the one shown at first in front. */
export type Versions = readonly [Version, ...Version[]];

/**
 * The switch between the versions, for the top of one 3D view: a button for each, the one in use pressed. Every view
 * has a switch of its own, so what is chosen over one leaves all the others as they are. Where only one is offered there is nothing to choose, and no switch.
 */
export class VersionSwitch {
  readonly element: HTMLElement;
  private readonly versions: PickOne<Version>;
  private readonly all: Versions;

  /** `changed` is told whenever another version is to be shown. */
  constructor(document: Document, versions: Versions, changed: () => void) {
    this.all = versions;
    this.versions = new PickOne(document, versions, changed);
    this.element = boxOf(document, "version-switch", [this.versions.element]);
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", "Version");
    this.offer(() => true);
  }

  /** The version to show now. */
  get current(): Version {
    return this.versions.current;
  }

  /** Offers only the versions that this says yes to: the one chosen is in use again once it is offered again, the first meanwhile. */
  offer(isOffered: (version: Version) => boolean): void {
    this.versions.offer(isOffered);
    this.element.hidden = this.all.filter(isOffered).length < 2;
  }
}
