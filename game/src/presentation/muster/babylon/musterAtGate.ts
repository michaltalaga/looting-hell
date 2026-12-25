import type { MusterChoiceModel } from "../../../application/view/viewModel";
import type { CastMember } from "../../camp/babylon/campBand";
import type { Overlay } from "../../camp/babylon/overlay";
import type { CampDrawnWith } from "../../camp/babylon/roadCampScene";
import type { CampSetting } from "../../camp/campScene";
import type { CampLook } from "../../camp/road/campLook";
import type { Standing } from "../../camp/road/ground";
import { POSES, walking } from "../../camp/road/poses";
import { GateStage } from "../../gate/babylon/gateStage";
import type { GatePlay } from "../../gate/babylon/gateStage";
import { FIRST_ROW } from "../../gate/gateGround";
import { musterLine } from "../musterLineUp";
import type { MusterLine, Places, Room } from "../musterLineUp";
import { MusterTag } from "../musterTag";
import type { MusterPlace, MusterView, MusterViewMaker } from "../musterView";
import { Steps } from "../steps";

/** Where the lamp hangs whose light those who go step into, in metres: over the middle of their row, only so far before it that their faces are lit. */
const LAMP = { x: 0, z: FIRST_ROW - 1.6, high: 5.4 } as const;
/** Little daylight, so that the lamp and Hell's own fire are what one steps into. */
const DAYLIGHT = 0.4;
/** How much of the light on them shows on whoever stands in the dark, and on one of those the player points at. */
const LIT = { dark: 0.38, pointed: 0.85 } as const;
/** The room somebody takes to the pointer: how tall they are, in metres, and how wide, as a share of that. */
const TAKES = { standing: { tall: 1.85, wide: 0.38 }, sitting: { tall: 1.3, wide: 0.6 } } as const;
const BENCH = "camp/bench";
/** Under the feet of whoever stands nearest there is this much room for their name, in pixels. */
const NAME_ROOM = 46;
const EVERYWHERE = { left: 0, right: 1, top: 0, bottom: 1 } as const;

/** The band in 3D before the gate of Hell, in the style the camp is drawn in: whoever goes steps forward into the light, the others stand back. */
export function musterAtGate(drawing: CampDrawnWith): MusterViewMaker {
  return ({ look }: CampSetting, place) => new MusterAtGate(drawing, look, place);
}

/** Somebody of the band before the gate. */
interface Member {
  choice: MusterChoiceModel;
  readonly tag: MusterTag;
  readonly steps: Steps;
}

const NOWHERE: Places = { stays: { x: 0, z: FIRST_ROW, turn: 0 }, goes: null, named: "at their feet" };

class MusterAtGate implements MusterView, GatePlay {
  private readonly stage: GateStage;
  private readonly look: CampLook;
  private readonly place: MusterPlace;
  private band = new Map<string, Member>();
  private room: Room = { ...EVERYWHERE, perMetre: { across: 1, up: 1 } };
  private line: MusterLine = musterLine([], this.room);
  /** What the line-up was last laid out for. */
  private laidFor = "";
  private pointed: string | null = null;
  private hasBegun = false;

  constructor(drawing: CampDrawnWith, look: CampLook, place: MusterPlace) {
    this.look = look;
    this.place = place;
    this.stage = new GateStage(drawing, { look, lamp: LAMP, daylight: DAYLIGHT, className: "muster-view", waiting: "Calling the band together…" });
    this.stage.viewer.look(() => this.stage.footOf({ x: 0, z: FIRST_ROW }), () => ({ ...this.line, over: this.over }));
  }

  get element(): HTMLElement {
    return this.stage.element;
  }

  show(choices: readonly MusterChoiceModel[]): void {
    const before = this.band;
    this.band = new Map(choices.map((choice) => [choice.fighterId, this.member(choice, before.get(choice.fighterId))]));
    for (const [id, { tag }] of before) if (!this.band.has(id)) tag.button.remove();
    if (this.hasBegun) {
      this.layOut();
      return;
    }
    this.hasBegun = true;
    this.stage.begin(this);
    // Everybody can take a step the moment they are clicked.
    for (const choice of choices) {
      const figure = this.look.figureOf(choice);
      if (figure && choice.note === null) this.stage.band.makeReady(figure, walking(0));
    }
  }

  dispose(): void {
    this.stage.dispose();
  }

  cast(seconds: number): readonly CastMember[] {
    return [...this.band].flatMap(([id, { choice, steps }]): readonly CastMember[] => {
      const { stays, goes } = this.placesOf(id);
      const bound = choice.checked && goes ? goes : stays;
      if (this.stage.isOpen && !this.stage.still) steps.toward(bound, seconds);
      else steps.put(bound);
      const figure = this.look.figureOf(choice);
      if (!figure) return [];
      const { at, walked } = steps;
      const pose = walked === null ? (goes ? POSES.stand : POSES.sit) : walking(walked);
      return [{ id, figure, pose, ...at, height: this.stage.heightAt(at), lit: this.litAt(id, at) }];
    });
  }

  layTags(overlay: Overlay): void {
    for (const [id, { tag, steps }] of this.band) {
      const { tall, wide } = this.placesOf(id).goes ? TAKES.standing : TAKES.sitting;
      overlay.lay(tag.button, this.stage.footOf(steps.at), tall, wide);
    }
    const pointed = this.pointed === null ? undefined : this.band.get(this.pointed);
    this.stage.point(pointed && !pointed.tag.button.disabled ? pointed.steps.at : null);
  }

  resized(): void {
    this.room = this.measured();
    this.layOut();
  }

  onOpen(): void {}

  /** How far under the middle of the picture the first row's feet are, in radians: as low as leaves room for the names under them. */
  private get over(): number {
    return Math.atan((this.room.bottom * 2 - 1) * this.stage.viewer.halfUp);
  }

  private placesOf(id: string): Places {
    return this.line.places.get(id) ?? NOWHERE;
  }

  /** How much of the light somebody shows: all of it once they have stepped forward. */
  private litAt(id: string, at: Standing): number {
    const { stays, goes } = this.placesOf(id);
    const way = goes ? Math.hypot(at.x - goes.x, at.z - goes.z) / Math.hypot(stays.x - goes.x, stays.z - goes.z) : 1;
    const lit = LIT.dark + (1 - LIT.dark) * (1 - Math.min(1, way));
    return goes && this.pointed === id ? Math.max(LIT.pointed, lit) : lit;
  }

  /** The part of the picture that is left for the band. */
  private measured(): Room {
    const { halfUp } = this.stage.viewer;
    const perMetre = { across: halfUp * this.stage.aspect, up: halfUp };
    const [whole, room] = [this.element.getBoundingClientRect(), this.place.room.getBoundingClientRect()];
    if (whole.width === 0 || whole.height === 0 || room.width === 0) return { ...EVERYWHERE, perMetre };
    return {
      left: (room.left - whole.left) / whole.width,
      right: (room.right - whole.left) / whole.width,
      top: (room.top - whole.top) / whole.height,
      bottom: (room.bottom - NAME_ROOM - whole.top) / whole.height,
      perMetre,
    };
  }

  private member(choice: MusterChoiceModel, before: Member | undefined): Member {
    if (before) {
      before.choice = choice;
      before.tag.tell(choice);
      return before;
    }
    const { fighterId } = choice;
    const tag = new MusterTag(choice, this.place.press);
    const point = (isPointed: boolean) => {
      if (isPointed) this.pointed = fighterId;
      else if (this.pointed === fighterId) this.pointed = null;
    };
    for (const [event, isPointed] of [["pointerenter", true], ["focus", true], ["pointerleave", false], ["blur", false]] as const) tag.button.addEventListener(event, () => point(isPointed));
    return { choice, tag, steps: new Steps(NOWHERE.stays) };
  }

  /** Gives everybody their places anew where the band or the room for it has changed, and puts them there. */
  private layOut(): void {
    const mustered = [...this.band.values()].map(({ choice: { fighterId, figure, note } }) => ({ id: fighterId, leads: figure.leader, hurt: note !== null }));
    const key = JSON.stringify([mustered, this.room]);
    if (key === this.laidFor) return;
    this.laidFor = key;
    this.line = musterLine(mustered, this.room);
    this.element.classList.toggle("crowded", this.line.rows > 1);
    for (const [id, { choice, steps, tag }] of this.band) {
      const { stays, goes, named } = this.placesOf(id);
      steps.put(choice.checked && goes ? goes : stays);
      tag.button.classList.toggle("named-lower", named === "lower");
      // What is told of somebody stands on the side where there is more room for it.
      tag.button.classList.toggle("leftward", stays.x > 0);
    }
    const benches = new Map(this.line.benches.map((bench, index) => [`bench ${index}`, bench]));
    this.stage.models.keepOnly((name) => !name.startsWith("bench ") || benches.has(name));
    for (const [name, bench] of benches) this.stage.models.place(name, { ...bench, model: this.look.sceneryModel(BENCH), height: this.stage.heightAt(bench) });
  }
}
