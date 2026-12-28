import type { AbstractEngine, Mesh } from "@babylonjs/core";
import { Scene } from "@babylonjs/core";
import { BabylonFigures } from "../../battle/babylon/babylonFigures";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import { retireEngine } from "../../battle/babylon/retireEngine";
import type { BandDrawn, CampDrawing } from "../../camp/babylon/campDrawing";
import { campPlaceOf } from "../../camp/babylon/campDrawing";
import { CampModels } from "../../camp/babylon/campModels";
import { Curtain } from "../../camp/babylon/curtain";
import { Overlay } from "../../camp/babylon/overlay";
import type { CampDrawnWith } from "../../camp/babylon/roadCampScene";
import { groundUnderfoot } from "../../camp/babylon/roadLand";
import type { FramePace } from "../../camp/framePace";
import { CampBand } from "../../camp/people/campBand";
import type { CastMember } from "../../camp/people/cast";
import type { CampLook } from "../../camp/road/campLook";
import type { GroundPoint } from "../../camp/road/ground";
import { pointAt } from "../../camp/road/thing";
import { el } from "../../dom/elements";
import type { Vector3 } from "../../space/vector3";
import { FIRST_ROW, gateGround } from "../gateGround";
import type { Box, Picture } from "../picture";
import { FieldCamera } from "./fieldCamera";

/** What stands along the camp's road from here on up stands before the gate too, in metres: only the rocks at its foot, as nothing should draw the eye from it. */
const SCENERY_FROM = FIRST_ROW + 20;
const MS = 1000;

/** What one view before the gate wants of the place. */
export interface GateSetting {
  readonly look: CampLook;
  /** Where the lamp over the band hangs, and how high, in metres. */
  readonly lamp: GroundPoint & { readonly high: number };
  /** How much of the camp's daylight there is, from 0 to 1. */
  readonly daylight?: number;
  /** The class of the view's element, and what is read over it until it can be seen. */
  readonly className: string;
  readonly waiting: string;
}

/** What goes on before the gate: who is there and what is laid over them, asked anew at each drawing. */
export interface GatePlay {
  /** Everybody as they are, this many seconds after the last time. */
  cast(seconds: number): readonly CastMember[];
  /** Lays what is read and clicked over the picture. */
  layTags(overlay: Overlay): void;
  /** The view has another size, or its first one. */
  resized(): void;
  /** All of it can be seen, for the first time. */
  onOpen(): void;
  /** How many seconds pass there while so many pass for the viewer; as many when left out. */
  passing?(seconds: number): number;
  /** Everybody is in place, this many seconds after the last time: for what goes by how they are held, such as things that fall from their hands. */
  moved?(seconds: number): void;
  /** Things of its own that move, drawn as the band is. */
  readonly things?: { readonly loading: boolean; readonly meshes: readonly Mesh[] };
}

/**
 * The road's end before the gate of Hell, in the style the camp is drawn in, for whatever a warband does there: the place,
 * its light, the viewer and the curtain over it until all of it can be seen. Who stands there is the play's.
 */
export class GateStage {
  readonly element: HTMLElement;
  readonly viewer: FieldCamera;
  readonly band: CampBand;
  private readonly figures: BabylonFigures;
  readonly models: CampModels;
  /** Whether everything goes from place to place at once. */
  readonly still: boolean;
  private readonly ground = gateGround();
  readonly scene: Scene;
  readonly library: ModelLibrary;
  readonly drawing: CampDrawing;
  private readonly engine: AbstractEngine;
  private readonly pace: FramePace;
  private readonly overlay: Overlay;
  private readonly curtain: Curtain;
  private readonly resize = new ResizeObserver(() => this.fit());
  private play: GatePlay | null = null;
  private restood = true;
  private last = performance.now();

  constructor({ makeEngine, readModel, drawn, still, pace }: CampDrawnWith, { look, lamp, daylight = 1, className, waiting }: GateSetting) {
    this.still = still();
    this.pace = pace;
    const canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true" } });
    const layer = el("div", { className: "camp-overlay" });
    this.element = el("div", { className, attrs: { "data-view": "gate", "data-state": "loading" } }, canvas, layer);
    this.overlay = new Overlay(layer);
    this.engine = makeEngine(canvas);
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.curtain = new Curtain(this.element, waiting);
    this.viewer = new FieldCamera();
    const { gate } = this.ground;
    this.drawing = drawn(this.scene, campPlaceOf(this.ground, lamp, () => this.viewer.eye, daylight));
    this.library = new ModelLibrary(this.scene, readModel);
    this.models = new CampModels(this.scene, this.library, this.drawing, () => {
      this.restood = true;
    }, (at) => this.heightAt(at));
    this.models.place("gate", { ...gate, model: look.models.gate, height: this.ground.heightAt(gate) });
    for (const [index, { model, ...at }] of look.roadside.entries()) if (at.z > SCENERY_FROM) this.models.place(`roadside ${index}`, { ...at, model: look.sceneryModel(model), height: this.ground.heightAt(at) });
    this.figures = new BabylonFigures(this.scene, this.library, this.drawing.fighters, this.drawing.footSpot);
    this.band = new CampBand(this.figures);
  }

  /** The view's width for each point of its height; 1 while it has no size. */
  get aspect(): number {
    const { clientWidth, clientHeight } = this.element;
    return clientWidth > 0 && clientHeight > 0 ? clientWidth / clientHeight : 1;
  }

  /** The view's size, in pixels, and how much of the place it shows; null while it isn't on the page. */
  get picture(): Picture | null {
    const { clientWidth: wide, clientHeight: high } = this.element;
    return wide > 0 && high > 0 ? { wide, high, halfUp: this.viewer.halfUp } : null;
  }

  /** Where a part of the screen lies over the picture; null while it isn't there. */
  boxOf(part: HTMLElement): Box | null {
    const [whole, box] = [this.element.getBoundingClientRect(), part.getBoundingClientRect()];
    return box.width > 0 ? { left: box.left - whole.left, right: box.right - whole.left, top: box.top - whole.top, bottom: box.bottom - whole.top } : null;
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
    this.resize.observe(this.element);
    this.engine.runRenderLoop(() => this.draw(play));
  }

  /** How high the ground is underfoot there, in metres. */
  heightAt(at: GroundPoint): number {
    return groundUnderfoot(this.ground, at);
  }

  footOf(at: GroundPoint): Vector3 {
    return pointAt(at, this.heightAt(at));
  }

  dispose(): void {
    this.resize.disconnect();
    this.element.remove();
    retireEngine(this.engine, () => this.scene.dispose());
  }

  private draw(play: GatePlay): void {
    const now = performance.now();
    const passed = (now - this.last) / MS;
    this.last = now;
    if (this.restood) this.drawing.stand(this.models.drawn, []);
    this.restood = false;
    for (const seen of this.pace(passed)) this.moveOn(play, play.passing?.(seen) ?? seen);
    this.curtain.draw({ loading: this.models.loading || this.band.loading || play.things?.loading === true, isReady: () => this.drawing.isReady(), draw: () => this.drawing.draw(this.drawn(play)) }, passed);
    if (this.curtain.isClosed) return;
    play.layTags(this.overlay);
    this.overlay.arrange(this.viewer.eye, this.element.clientWidth, this.element.clientHeight);
    if (this.element.dataset["state"] === "ready") return;
    this.element.dataset["state"] = "ready";
    play.onOpen();
  }

  private moveOn(play: GatePlay, seconds: number): void {
    this.band.show(play.cast(seconds));
    this.band.update(seconds);
    play.moved?.(seconds);
    this.drawing.update(seconds);
    this.viewer.update(seconds, this.engine.getRenderWidth() / this.engine.getRenderHeight(), this.still || this.curtain.isClosed);
  }

  private drawn({ things }: GatePlay): BandDrawn {
    const { meshes } = this.figures;
    return { poses: this.band.poses, meshes: things ? [...meshes, ...things.meshes] : meshes };
  }

  private fit(): void {
    if (this.element.clientWidth === 0) return;
    this.engine.resize();
    this.play?.resized();
  }
}
