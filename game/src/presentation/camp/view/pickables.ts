import type { Vector3 } from "../../space/vector3";
import { TagOver } from "../../ui/parts/tagOver";
import type { TagNow } from "../../ui/parts/tagOver";
import type { Child, PieceOf } from "../../ui/piece";
import { pressable } from "../../ui/pieces";
import type { Ringed } from "../campEngine";
import { RING_COLOURS } from "../campEngine";
import type { CampTarget } from "../campScene";
import { behind, isSameTarget } from "../campScene";
import type { CampStage } from "../stage/campStage";
import type { Overlay } from "./overlay";

/** What something is to be picked as, and how its button looks and is read out. */
export interface PickedAs extends Pick<Ringed, "at" | "ring"> {
  readonly target: CampTarget;
  /** What its button looks like, as names. */
  readonly look: string;
  /** What gives its button the keyboard's focus back. */
  readonly key: string;
  readonly label: string;
  readonly marks?: Readonly<Record<string, string>>;
  /** What is on its button. */
  readonly face: readonly Child[];
  /** Whether it is only a part of what the viewer comes up to, as a relic is of the building it lies in: it lights up from near too, where that no longer does, and has no ring. */
  readonly isPart?: boolean;
  /** The points of it furthest out on every side: what it covers, from wherever it is seen. What the stage says of the target when left out. */
  readonly outline?: (stage: CampStage) => readonly Vector3[];
  /** The same of what alone lights up, where the mouse is caught by more than that, as by a relic's whole window. */
  readonly lit?: (stage: CampStage) => readonly Vector3[];
}

/** Something the player can pick: its button, and the ring that shows it picked. The thing itself is covered too, in its own outline, to be pointed at and clicked anywhere, and to light up. */
export interface Pickable extends PickedAs, Ringed {
  readonly over: TagOver;
  readonly isPicked: boolean;
  readonly lightsUp: boolean;
}

/** What the things that can be picked need of the view around them. */
export interface PickablesHost {
  readonly pick: (target: CampTarget) => void;
  /** What is picked now. */
  readonly selected: () => CampTarget | null;
  /** Whether the viewer has come up to it: it is neither lit nor ringed then, as that would lie over what they came to see. */
  readonly isVisited: (target: CampTarget) => boolean;
  /** Draws a ring round what is picked, and no other. */
  readonly ring: (picked: Ringed | null) => void;
  /** Called when something else is pointed at. */
  readonly pointedElsewhere: () => void;
}

/** All that can be picked in the camp, each by a name of its own: laid over the picture, so that it works with a keyboard and a screen reader as well, lit up while it is pointed at, and with a ring round it once it is picked. */
export class Pickables {
  private readonly overlay: Overlay;
  private readonly host: PickablesHost;
  private readonly all = new Map<string, Pickable>();
  /** The name of what is pointed at: one of the dead may be there twice, in their grave and on the way to it. */
  private pointedName: string | null = null;

  constructor(overlay: Overlay, host: PickablesHost) {
    this.overlay = overlay;
    this.host = host;
  }

  /** What is pointed at. */
  get pointed(): Pickable | null {
    return this.pointedName === null ? null : (this.all.get(this.pointedName) ?? null);
  }

  has(name: string): boolean {
    return this.all.has(name);
  }

  buttonOf(name: string): PieceOf<"live"> | null {
    return this.all.get(name)?.over.tag ?? null;
  }

  /** Whether the name of somebody who can be picked shows over them now. */
  isNamed(name: string): boolean {
    return name === this.pointedName || this.all.get(name)?.isPicked === true;
  }

  /** The button of something that can be picked, the same one each time; where it stands and what is on it may change. */
  put(name: string, as: PickedAs): PieceOf<"live"> {
    const before = this.all.get(name);
    const over = before?.over ?? new TagOver(name, () => this.shownOf(name), (isPointedAt) => this.pointAt(isPointedAt ? name : null));
    this.all.set(name, { isPicked: false, lightsUp: true, ...before, ...as, over, ...(as.target.kind === "villager" && { colour: RING_COLOURS.villager }) });
    over.changed();
    return over.tag;
  }

  /** Something has gone to another place. */
  move(name: string, at: Vector3): void {
    const pickable = this.all.get(name);
    if (pickable) this.all.set(name, { ...pickable, at });
  }

  /** Takes away what can no longer be picked. */
  keepOnly(isThere: (name: string) => boolean): void {
    for (const [name, { over }] of this.all) {
      if (isThere(name)) continue;
      this.overlay.take(over.tag);
      this.overlay.take(over.covering);
      this.all.delete(name);
      if (this.pointedName === name) this.pointedName = null;
    }
  }

  /** Covers each thing where it is seen now, lit or not as the stage says, and rings what is picked, as the viewer may have come up to it or gone. */
  cover(stage: CampStage): void {
    for (const [name, { target, isPart, over, outline, lit }] of this.all) {
      this.overlay.cover(over.covering, outline?.(stage) ?? stage.outlines.of(target), lit?.(stage), isPart ? this.wholeOf(target) : null);
      this.change(name, { lightsUp: stage.lightsUp(target) && (isPart === true || !this.host.isVisited(target)) });
    }
    this.ring();
  }

  /** What covers the thing that this one is a part of. */
  private wholeOf(part: CampTarget): PieceOf<"live"> | null {
    const whole = behind(part);
    return [...this.all.values()].find(({ target }) => isSameTarget(target, whole))?.over.covering ?? null;
  }

  /** Shows what is picked. */
  mark(): void {
    const selected = this.host.selected();
    for (const [name, { target }] of this.all) this.change(name, { isPicked: isSameTarget(target, selected) });
    this.ring();
  }

  /** Only what is picked has a ring: what is pointed at lights up, and that is enough. */
  ring(): void {
    const selected = this.host.selected();
    // One of the dead who is still carried has it round their grave, which came first.
    this.host.ring([...this.all.values()].find(({ target, isPart }) => !isPart && isSameTarget(target, selected) && !this.host.isVisited(target)) ?? null);
  }

  /** Something is picked, or lights up, or no longer: only what isn't as it was is drawn anew, as this is asked at every frame. */
  private change(name: string, now: Partial<Pick<Pickable, "isPicked" | "lightsUp">>): void {
    const before = this.all.get(name);
    if (!before) return;
    const after = { ...before, ...now };
    if (after.isPicked === before.isPicked && after.lightsUp === before.lightsUp) return;
    this.all.set(name, after);
    after.over.changed();
  }

  private shownOf(name: string): TagNow {
    const { target, look, key, label, marks, face, isPicked, lightsUp } = this.all.get(name) as Pickable;
    const also = `${target.kind === "villager" ? " villager" : ""}${isPicked ? " selected" : ""}`;
    return {
      tag: pressable({ name: look + also, key, label, marks, isOn: isPicked, press: () => this.host.pick(target) }, ...face),
      thing: also + (lightsUp ? "" : " unlit"),
    };
  }

  private pointAt(name: string | null): void {
    this.pointedName = name;
    this.host.pointedElsewhere();
  }
}
