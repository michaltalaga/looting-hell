import type { CampCanvas, CampEngine } from "../camp/campEngine";
import { campPlaceOf } from "../camp/campEngine";
import type { FramePace } from "../camp/framePace";
import { CampBand } from "../camp/people/campBand";
import type { CastMember } from "../camp/people/cast";
import type { CampLook } from "../camp/road/campLook";
import type { GroundPoint } from "../camp/road/ground";
import { groundUnderfoot } from "../camp/road/roadLand";
import { isScenery } from "../camp/road/gathering";
import { isThereWith } from "../camp/road/sceneryNow";
import { pointAt } from "../camp/road/thing";
import { CampModels } from "../camp/stage/campModels";
import { glowingAlongTheRoad } from "../camp/stage/glowing";
import { Curtain } from "../camp/view/curtain";
import { Overlay } from "../camp/view/overlay";
import type { CampDrawnWith } from "../camp/view/roadCampScene";
import type { Box } from "../space/spot";
import type { Vector3 } from "../space/vector3";
import { Speech } from "../speech/speech";
import type { Piece } from "../ui/piece";
import type { Place } from "../ui/place";
import type { View } from "../ui/view";
import { FieldCamera } from "./fieldCamera";
import { FIRST_ROW, gateGround } from "./gateGround";
import type { Picture } from "./picture";

/** What stands along the camp's road from here on up stands before the gate too, in metres: only what is at its foot, as nothing should draw the eye from it. */
const SCENERY_FROM = FIRST_ROW + 20;
const MS = 1000;

/** What one view before the gate wants of the place. */
export interface GateSetting {
  readonly look: CampLook;
  /** Where the lamp over the band hangs, and how high, in metres. */
  readonly lamp: GroundPoint & { readonly high: number };
  /** How much of the camp's daylight there is, from 0 to 1. */
  readonly daylight?: number;
  /** What the view is on its screen, and what is read over it until it can be seen. */
  readonly name: string;
  readonly waiting: string;
}

/** What goes on before the gate: who is there and what is laid over them, asked anew at each drawing. */
export interface GatePlay {
  /** Everybody as they are, this many seconds after the last time. */
  cast(seconds: number): readonly CastMember[];
  /** Lays what is read and clicked over the picture. */
  layTags(overlay: Overlay): void;
  /** What of that has somebody's name over their head just now, for what they say to stand clear of it. */
  nameOver?(id: string): Piece | null;
  /** The view has another size, or its first one. */
  resized(): void;
  /** All of it can be seen, for the first time. */
  onOpen(): void;
  /** How many seconds pass there while so many pass for the viewer; as many when left out. */
  passing?(seconds: number): number;
  /** Everybody is in place, this many seconds after the last time: for what goes by where they are, such as the light on them. */
  moved?(seconds: number): void;
}

/**
 * The road's end before the gate of Hell, in the style the camp is drawn in, for whatever a warband does there: the place,
 * its light, the viewer and the curtain over it until all of it can be seen. Who stands there is the play's.
 */
export class GateStage {
  private readonly view: View;
  /** The view as a part of a screen. */
  readonly piece: Piece;
  readonly viewer: FieldCamera;
  readonly band: CampBand;
  readonly models: CampModels;
  /** What people there say. */
  readonly speech = new Speech();
  /** Whether everything goes from place to place at once. */
  readonly still: boolean;
  private readonly ground = gateGround();
  readonly engine: CampEngine;
  private readonly canvas: CampCanvas;
  private readonly pace: FramePace;
  private readonly overlay: Overlay;
  private readonly curtain: Curtain;
  private play: GatePlay | null = null;
  private isReady = false;
  private last = performance.now();

  constructor({ seenIn, drawOn, still, pace }: CampDrawnWith, { look, lamp, daylight = 1, name, waiting }: GateSetting) {
    this.still = still();
    this.pace = pace;
    const view = this.view = seenIn({ name, marks: { view: "gate", state: "loading" } });
    this.piece = view.piece;
    this.overlay = new Overlay(view.layer);
    this.canvas = drawOn(view.canvas);
    this.curtain = new Curtain(view, waiting);
    this.viewer = new FieldCamera();
    const { gate } = this.ground;
    this.engine = this.canvas.camp(campPlaceOf(this.ground, lamp, () => this.viewer.eye, daylight));
    this.models = new CampModels(this.engine.things, () => undefined, (at) => this.heightAt(at));
    this.models.place("gate", { ...gate, model: look.models.gate, height: this.ground.heightAt(gate) });
    const roadside = look.roadside.filter(({ z }) => z > SCENERY_FROM);
    for (const [index, { model, ...at }] of roadside.filter(isScenery).entries()) if (isThereWith(at, [])) this.models.place(`roadside ${index}`, { ...at, model: look.sceneryModel(model), height: this.ground.heightAt(at) });
    this.engine.shine(glowingAlongTheRoad({ ...look, roadside }, [], (at) => this.ground.heightAt(at)));
    this.band = new CampBand(this.engine.figures);
  }

  /** The view's width for each point of its height; 1 while it has no size. */
  get aspect(): number {
    const { width, height } = this.view.size;
    return width > 0 && height > 0 ? width / height : 1;
  }

  /** The view's size, in pixels, and how much of the place it shows; null while it is on no screen. */
  get picture(): Picture | null {
    const { width: wide, height: high } = this.view.size;
    return wide > 0 && high > 0 ? { wide, high, halfUp: this.viewer.halfUp } : null;
  }

  /** Where a part of the screen lies over the picture; null while it isn't there. */
  boxOf({ box }: Place): Box | null {
    const { left, top } = this.view.box;
    return box && { left: box.left - left, right: box.right - left, top: box.top - top, bottom: box.bottom - top };
  }

  /** Has its look go by something that holds there or doesn't. */
  mark(name: string, holds: boolean): void {
    this.view.mark(name, holds);
  }

  /** Where the gate stands. */
  get gate(): GroundPoint {
    return this.ground.gate;
  }

  /** The curtain is up, and everybody in sight. */
  get isOpen(): boolean {
    return !this.curtain.isClosed;
  }

  /** Raises the curtain on a play as soon as all of it can be seen. */
  begin(play: GatePlay): void {
    this.play = play;
    play.resized();
    this.band.show(play.cast(0));
    this.view.listen(() => this.fit());
    this.canvas.onFrame(() => this.draw(play));
  }

  /** How high the ground is underfoot there, in metres. */
  heightAt(at: GroundPoint): number {
    return groundUnderfoot(this.ground, at);
  }

  footOf(at: GroundPoint): Vector3 {
    return pointAt(at, this.heightAt(at));
  }

  dispose(): void {
    this.overlay.clear();
    this.view.remove();
    this.canvas.dispose();
  }

  private draw(play: GatePlay): void {
    const now = performance.now();
    const passed = (now - this.last) / MS;
    this.last = now;
    for (const seen of this.pace(passed)) this.moveOn(play, play.passing?.(seen) ?? seen);
    this.curtain.draw({ loading: this.models.loading || this.band.loading, isReady: () => this.engine.isReady(), draw: () => this.engine.draw(this.band.poses) }, passed);
    if (this.curtain.isClosed) return;
    play.layTags(this.overlay);
    this.overlay.say(this.speech.spoken, { headOf: (id) => this.band.crownOf(id), nameOver: (id) => play.nameOver?.(id) ?? null });
    const { width, height } = this.view.size;
    this.overlay.arrange(this.viewer.eye, width, height);
    if (this.isReady) return;
    this.isReady = true;
    this.view.sayState("ready");
    play.onOpen();
  }

  private moveOn(play: GatePlay, seconds: number): void {
    this.band.show(play.cast(seconds));
    this.band.update(seconds, this.curtain.isClosed);
    play.moved?.(seconds);
    this.speech.pass(this.curtain.isClosed ? 0 : seconds);
    this.engine.update(seconds);
    this.viewer.update(seconds, this.canvas.aspect, this.still || this.curtain.isClosed);
  }

  private fit(): void {
    if (this.view.size.width === 0) return;
    this.canvas.resize();
    this.play?.resized();
  }
}
