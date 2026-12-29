import type { MusterChoiceModel } from "../../../application/view/viewModel";
import { roomsOf } from "../../camp/babylon/bandRooms";
import { walkerOf } from "../../camp/babylon/bandWalker";
import type { CastMember } from "../../camp/babylon/band/cast";
import type { Overlay } from "../../camp/babylon/overlay";
import type { CampDrawnWith } from "../../camp/babylon/roadCampScene";
import { ThingRooms } from "../../camp/babylon/thingRooms";
import type { CampSetting } from "../../camp/campScene";
import { inPlace } from "../../camp/onFoot/going/goer";
import { Goings } from "../../camp/onFoot/goings";
import type { Stance } from "../../camp/onFoot/performer";
import { passageFor, sideBySide } from "../../camp/onFoot/rooms";
import type { Rooms } from "../../camp/onFoot/rooms";
import { isLow } from "../../camp/onFoot/upAndDown";
import type { Arrangement, Placement } from "../../camp/road/arrangeBand";
import type { CampFigure, CampLook } from "../../camp/road/campLook";
import type { GroundPoint } from "../../camp/road/ground";
import { walking } from "../../camp/road/poses";
import { GateStage } from "../../gate/babylon/gateStage";
import type { GatePlay } from "../../gate/babylon/gateStage";
import { FIRST_ROW } from "../../gate/gateGround";
import { boxOf } from "../../gate/picture";
import { musterLine } from "../musterLineUp";
import type { Apart, MusterLine, Places, Room } from "../musterLineUp";
import { MusterTag } from "../musterTag";
import type { MusterPlace, MusterView, MusterViewMaker } from "../musterView";
import { isFarEnough, lookedAfter, middleOf, placesInTheMouth } from "../settingOut";

/** Where the lamp hangs whose light those who go step into, in metres: over the middle of their row, only so far before it that their faces are lit. */
const LAMP = { x: 0, z: FIRST_ROW - 1.6, high: 5.4 } as const;
/** Little daylight, so that the lamp and Hell's own fire are what one steps into. */
const DAYLIGHT = 0.4;
/** How much of the light on them shows on whoever stands in the dark, and on one of those the player points at. */
const LIT = { dark: 0.25, pointed: 0.85 } as const;
/** The room somebody takes to the pointer: how tall they are, in metres, and how wide, as a share of that. */
const TAKES = { standing: { tall: 1.85, wide: 0.38 }, sitting: { tall: 1.3, wide: 0.6 } } as const;
const BENCH = "camp/bench";
/** How many rounds of steps whoever steps forward or back takes a second: briskly, as the player waits to see it. */
const BRISK = 1.6;
/** Whoever is picked right after another sets off this soon after them, in seconds, so that each is seen to come at once however quickly the player clicks. */
const RIGHT_AFTER = 0.1;
/** Under the feet of whoever stands nearest there is this much room for their name, in pixels. */
const NAME_ROOM = 46;
/** What is told of somebody under the mission's sheet stands so far beside it, in pixels, so that the bill stays in sight. */
const BESIDE_SHEET = 12;
/** How far apart any two stand until all of them are measured, before anybody is seen, in metres. */
const UNMEASURED: Apart = () => 1.2;
/** A view that isn't on the page yet, so nobody sees it. */
const UNSEEN: Room = { picture: { wide: 1, high: 1, halfUp: 1 }, free: { left: 0, right: 1, top: 0, bottom: 1 }, sheet: null };

/** The band in 3D before the gate of Hell, in the style the camp is drawn in: whoever goes steps forward into the light, the others stand back. */
export function musterAtGate(drawing: CampDrawnWith): MusterViewMaker {
  return ({ look }: CampSetting, place) => new MusterAtGate(drawing, look, place);
}

/** Somebody of the band before the gate. */
interface Member {
  choice: MusterChoiceModel;
  readonly tag: MusterTag;
}

/** Nobody comes in while a team is picked: a band that has changed is laid out anew. */
const COMES_IN: GroundPoint = { x: 0, z: FIRST_ROW };
const NOWHERE: Places = { stays: { x: 0, z: FIRST_ROW, turn: 0 }, goes: null, named: "at their feet" };

class MusterAtGate implements MusterView, GatePlay {
  private readonly stage: GateStage;
  private readonly look: CampLook;
  private readonly place: MusterPlace;
  private readonly goings: Goings;
  private readonly rooms: Rooms;
  /** How far apart two of a row stand for others to come through between them, in metres; 0 until that is measured. */
  private passage = 0;
  private apart: Apart = UNMEASURED;
  private band = new Map<string, Member>();
  private room = UNSEEN;
  private line: MusterLine = musterLine([], this.room, UNMEASURED);
  /** What the line-up was last laid out for. */
  private laidFor = "";
  /** Those who left the band since the picture was last drawn. */
  private readonly gone: MusterTag[] = [];
  /** The sheet's height goes by what is written on it, and by fonts that may still be loading. */
  private readonly sheetChanges = new ResizeObserver(() => this.resized());
  private hasBegun = false;
  /** Those on their way into Hell, how far up the road their middle was as they set out, and what is told once they have been looked after; null until then. */
  private setsOut: { readonly going: readonly string[]; readonly from: number; readonly seen: () => void } | null = null;

  constructor(drawing: CampDrawnWith, look: CampLook, place: MusterPlace) {
    this.look = look;
    this.place = place;
    this.stage = new GateStage(drawing, { look, lamp: LAMP, daylight: DAYLIGHT, className: "muster-view", waiting: "Calling the band together…" });
    const figureOf = (id: string): CampFigure | null => this.figureOf(id);
    const rooms = this.rooms = roomsOf(this.stage.band, figureOf);
    const benches = new ThingRooms(this.stage.models, () => this.line.benches.map((_, index) => benchName(index)));
    this.goings = new Goings({
      walker: walkerOf(this.stage.band, figureOf),
      hasReady: (id, moves) => {
        const figure = figureOf(id);
        return !figure || this.stage.band.hasReady(figure, moves);
      },
      rooms,
      things: () => benches.all,
      rounds: BRISK,
      apart: RIGHT_AFTER,
    });
    this.stage.viewer.look(() => this.stage.footOf({ x: 0, z: FIRST_ROW }), () => this.line);
  }

  get element(): HTMLElement {
    return this.stage.element;
  }

  show(choices: readonly MusterChoiceModel[]): void {
    const before = this.band;
    this.band = new Map(choices.map((choice) => [choice.fighterId, this.member(choice, before.get(choice.fighterId))]));
    for (const [id, { tag }] of before) if (!this.band.has(id)) this.gone.push(tag);
    if (this.hasBegun) {
      if (!this.layOut()) this.goings.settle(this.arrangement, this.isMoving ? COMES_IN : null);
      return;
    }
    this.hasBegun = true;
    // Everybody can take a step the moment they are clicked.
    for (const choice of choices) {
      const figure = this.look.figureOf(choice);
      if (figure && choice.note === null) this.stage.band.makeReady(figure, walking(0));
    }
    this.stage.begin(this);
    this.sheetChanges.observe(this.place.sheet);
  }

  setOut(): Promise<void> {
    const going = [...this.band.values()].flatMap(({ choice: { checked, fighterId } }) => (checked ? [{ id: fighterId, from: this.stanceOf(fighterId) }] : []));
    if (going.length === 0 || !this.isMoving) return Promise.resolve();
    for (const [id, place] of placesInTheMouth(this.stage.gate, going, this.passage)) this.goings.send(id, { ...place, doing: "stand" });
    const ids = going.map(({ id }) => id);
    const before = this.line;
    let looked = 0;
    const seen = () => lookedAfter(before, this.middleOf(ids), looked);
    this.stage.viewer.look(() => this.stage.footOf(seen().at), (seconds) => {
      looked = seconds;
      return seen().framing;
    });
    return new Promise((resolve) => {
      this.setsOut = { going: ids, from: this.middleOf(ids), seen: resolve };
    });
  }

  dispose(): void {
    this.setsOut?.seen();
    this.sheetChanges.disconnect();
    this.stage.dispose();
  }

  cast(seconds: number): readonly CastMember[] {
    // How much room everybody takes is only known once their models are there.
    if (this.passage === 0 && !this.stage.isOpen && !this.stage.band.loading) {
      this.passage = passageFor(this.rooms, [...this.band.values()].flatMap(({ choice: { fighterId, note } }) => (note === null ? [fighterId] : [])));
      this.apart = (left, right) => sideBySide(this.rooms, left, right);
      this.layOut();
    }
    this.goings.pass(seconds);
    if (this.setsOut && isFarEnough(this.setsOut.from, this.middleOf(this.setsOut.going))) this.setsOut.seen();
    return [...this.band].flatMap(([id, { choice }]): readonly CastMember[] => {
      const figure = this.look.figureOf(choice);
      const { x, z, turn, pose } = this.stanceOf(id);
      return figure ? [{ id, figure, x, z, turn, pose, flows: this.goings.isOnTheMove(id), height: this.stage.heightAt({ x, z }), lit: this.litAt(id, { x, z }) }] : [];
    });
  }

  layTags(overlay: Overlay): void {
    for (const { button, covering } of this.gone.splice(0)) for (const left of [button, covering]) overlay.take(left);
    for (const [id, { tag }] of this.band) {
      const stance = this.stanceOf(id);
      const { tall, wide } = isLow(stance.pose) ? TAKES.sitting : TAKES.standing;
      overlay.lay(tag.button, this.stage.footOf(stance), tall, wide);
      overlay.cover(tag.covering, this.stage.band.roomOf(id));
    }
  }

  /** The mission's sheet may grow and shrink with every click, as the bill on it does. So once the band is seen, only a window of another size has it laid out anew, or everybody on their way would be put in their place at once. */
  resized(): void {
    const room = this.measured();
    if (this.stage.isOpen && isSamePicture(room, this.room)) return;
    this.room = room;
    this.layOut();
  }

  onOpen(): void {}

  /** Whether whoever is picked is seen to walk. */
  private get isMoving(): boolean {
    return this.stage.isOpen && !this.stage.still;
  }

  private figureOf(id: string): CampFigure | null {
    const member = this.band.get(id);
    return member ? this.look.figureOf(member.choice) : null;
  }

  private placesOf(id: string): Places {
    return this.line.places.get(id) ?? NOWHERE;
  }

  /** Where everybody belongs now: in front those who go, further back those who stay. */
  private get arrangement(): Arrangement {
    return { fighters: [...this.band.keys()].map((id) => this.placementOf(id)), villagers: [], beds: [] };
  }

  private placementOf(id: string): Placement {
    const { stays, goes } = this.placesOf(id);
    return { id, ...(goes && this.band.get(id)?.choice.checked ? goes : stays), doing: goes ? "stand" : "sit" };
  }

  private stanceOf(id: string): Stance {
    return this.goings.stanceOf(id) ?? inPlace(this.placementOf(id));
  }

  /** How far up the road the middle of these is now. */
  private middleOf(ids: readonly string[]): number {
    return middleOf(ids.map((id) => this.stanceOf(id)));
  }

  /** How much of the light somebody shows: all of it once they have stepped forward. */
  private litAt(id: string, at: GroundPoint): number {
    const { stays, goes } = this.placesOf(id);
    const way = goes ? Math.hypot(at.x - goes.x, at.z - goes.z) / Math.hypot(stays.x - goes.x, stays.z - goes.z) : 1;
    const lit = LIT.dark + (1 - LIT.dark) * (1 - Math.min(1, way));
    return goes && this.band.get(id)?.tag.isPointed ? Math.max(LIT.pointed, lit) : lit;
  }

  /** How far to the right of somebody the mission's sheet has ended, in pixels; they are seen as far to a side wherever they stand on their line. */
  private toBesideSheet(at: GroundPoint): number {
    const { picture, sheet } = this.room;
    if (!sheet) return -picture.wide;
    const { left, right } = boxOf({ at, tall: 0, wide: 0 }, { x: 0, z: FIRST_ROW }, this.line, picture);
    return sheet.right + BESIDE_SHEET - (left + right) / 2;
  }

  /** The part of the picture that is left for the band, over the names under their feet. */
  private measured(): Room {
    const { picture } = this.stage;
    if (!picture) return UNSEEN;
    const free = this.stage.boxOf(this.place.room) ?? { left: 0, right: picture.wide, top: 0, bottom: picture.high };
    return { picture, free: { ...free, bottom: free.bottom - NAME_ROOM }, sheet: this.stage.boxOf(this.place.sheet) };
  }

  private member(choice: MusterChoiceModel, before: Member | undefined): Member {
    if (before) {
      before.choice = choice;
      before.tag.tell(choice);
      return before;
    }
    return { choice, tag: new MusterTag(choice, this.place.press) };
  }

  /** Gives everybody their places anew where the band or the room for it has changed, and puts them there; says whether it has. */
  private layOut(): boolean {
    const mustered = [...this.band.values()].map(({ choice: { fighterId, figure, note } }) => ({ id: fighterId, leads: figure.leader, hurt: note !== null }));
    const key = JSON.stringify([mustered, this.room, this.passage]);
    if (key === this.laidFor) return false;
    this.laidFor = key;
    this.line = musterLine(mustered, this.room, this.apart);
    this.element.classList.toggle("crowded", this.line.crowded);
    for (const [id, { tag }] of this.band) {
      const { stays, named } = this.placesOf(id);
      tag.button.classList.toggle("named-lower", named === "lower");
      // What is told of somebody stands on the side where there is more room for it.
      tag.button.classList.toggle("leftward", stays.x > 0);
      tag.button.style.setProperty("--beside-sheet", `${this.toBesideSheet(stays).toFixed(1)}px`);
    }
    const benches = new Map(this.line.benches.map((bench, index) => [benchName(index), bench]));
    this.stage.models.keepOnly((name) => !name.startsWith("bench ") || benches.has(name));
    for (const [name, bench] of benches) this.stage.models.place(name, { ...bench, model: this.look.sceneryModel(BENCH), height: this.stage.heightAt(bench) });
    this.goings.settle(this.arrangement, null);
    return true;
  }
}

const isSamePicture = (one: Room, other: Room): boolean => JSON.stringify(one.picture) === JSON.stringify(other.picture);

const benchName = (index: number): string => `bench ${index}`;
