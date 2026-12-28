import { el } from "../../../dom/elements";
import type { Vector3 } from "../../../space/vector3";
import type { CampTarget } from "../../campScene";
import { isSameTarget } from "../../campScene";
import type { Ringed } from "../campDrawing";
import type { CampStage } from "../campStage";
import type { Overlay } from "../overlay";
import { RING_COLOURS } from "../rings";

/** Something the player can pick: its button, and the ring that shows it picked. The thing itself is covered too, in its own outline, to be pointed at and clicked anywhere, and to light up. */
export interface Pickable extends Ringed {
  readonly target: CampTarget;
  /** Whether it is only a part of its target, as a relic is of the building it lies in: it lights up by itself, and isn't shown as picked with the rest. */
  readonly isPart: boolean;
  /** The points of it furthest out on every side: what it covers, from wherever it is seen. */
  readonly outline: (stage: CampStage) => readonly Vector3[];
  readonly button: HTMLButtonElement;
  readonly covering: HTMLElement;
}

/** What something is to be picked as, and how its button looks and is read out. */
export interface PickedAs extends Pick<Ringed, "at" | "ring"> {
  readonly target: CampTarget;
  readonly className: string;
  readonly label: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly isPart?: boolean;
  /** Where that isn't what the stage says of the target. */
  readonly outline?: Pickable["outline"];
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

  buttonOf(name: string): HTMLButtonElement | null {
    return this.all.get(name)?.button ?? null;
  }

  /** The button of something that can be picked, made the first time; where it stands may change. */
  put(name: string, { target, className, label, at, ring, attrs, isPart = false, outline = (stage) => stage.outlines.of(target) }: PickedAs): HTMLButtonElement {
    const before = this.all.get(name);
    const button = before?.button ?? this.pointable(el("button", { className, attrs: { type: "button", ...attrs }, onClick: () => this.host.pick(target) }), name);
    const covering = before?.covering ?? this.coveringOf(name, target);
    button.setAttribute("aria-label", label);
    const isVillager = target.kind === "villager";
    for (const { classList } of [button, covering]) classList.toggle("villager", isVillager);
    this.all.set(name, { target, isPart, outline, button, covering, at, ring, ...(isVillager && { colour: RING_COLOURS.villager }) });
    return button;
  }

  /** Something has gone to another place. */
  move(name: string, at: Vector3): void {
    const pickable = this.all.get(name);
    if (pickable) this.all.set(name, { ...pickable, at });
  }

  /** Takes away what can no longer be picked. */
  keepOnly(isThere: (name: string) => boolean): void {
    for (const [name, { button, covering }] of this.all) {
      if (isThere(name)) continue;
      this.overlay.take(button);
      this.overlay.take(covering);
      this.all.delete(name);
      if (this.pointedName === name) this.pointedName = null;
    }
  }

  /** Covers each thing where it is seen now, lit or not as the stage says, and rings what is picked, as the viewer may have come up to it or gone. */
  cover(stage: CampStage): void {
    for (const { target, isPart, covering, outline } of this.all.values()) {
      this.overlay.cover(covering, outline(stage));
      covering.classList.toggle("unlit", !stage.lightsUp(target) || (!isPart && this.host.isVisited(target)));
    }
    this.ring();
  }

  /** Nothing is pointed at any more, wherever the pointer is. */
  pointAtNothing(): void {
    this.pointedName = null;
    this.mark();
  }

  /** Shows what is picked and what is pointed at. */
  mark(): void {
    const selected = this.host.selected();
    for (const [name, { target, isPart, button, covering }] of this.all) {
      const picked = !isPart && isSameTarget(target, selected);
      for (const { classList } of [button, covering]) {
        classList.toggle("selected", picked);
        classList.toggle("pointed", name === this.pointedName);
      }
      button.setAttribute("aria-pressed", String(picked));
    }
    this.ring();
  }

  /** Only what is picked has a ring: what is pointed at lights up, and that is enough. */
  ring(): void {
    const selected = this.host.selected();
    // One of the dead who is still carried has it round their grave, which came first.
    this.host.ring([...this.all.values()].find(({ target, isPart }) => !isPart && isSameTarget(target, selected) && !this.host.isVisited(target)) ?? null);
  }

  /** What covers a thing in the picture; a keyboard and a screen reader have its button. */
  private coveringOf(name: string, target: CampTarget): HTMLElement {
    return this.pointable(el("div", { className: "covering", attrs: { "aria-hidden": "true", "data-covers": name }, onClick: () => this.host.pick(target) }), name);
  }

  /** Shows what an element stands for, by its name, as pointed at while the pointer is over it. */
  private pointable<E extends HTMLElement>(element: E, name: string): E {
    const point = (to: string | null) => () => {
      this.pointedName = to;
      this.mark();
      this.host.pointedElsewhere();
    };
    element.addEventListener("pointerenter", point(name));
    element.addEventListener("pointerleave", point(null));
    return element;
  }
}
