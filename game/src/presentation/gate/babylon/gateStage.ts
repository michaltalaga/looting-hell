import { Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, Mesh } from "@babylonjs/core";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { retireEngine } from "../../battle/babylon/retireEngine";
import { CampBand } from "../../camp/babylon/campBand";
import type { BandDrawn, CastMember } from "../../camp/babylon/campBand";
import type { CampDrawing, CampDrawingMaker } from "../../camp/babylon/campDrawing";
import { CampModels, pointAt } from "../../camp/babylon/campModels";
import { Curtain } from "../../camp/babylon/curtain";
import { Overlay } from "../../camp/babylon/overlay";
import type { CampEngineFactory } from "../../camp/babylon/roadCampScene";
import { groundUnderfoot } from "../../camp/babylon/roadLand";
import type { CampLook } from "../../camp/road/campLook";
import type { GroundPoint } from "../../camp/road/ground";
import { el } from "../../dom/elements";
import { FIRST_ROW, gateGround } from "../gateGround";
import { FieldCamera } from "./fieldCamera";

/** What stands along the camp's road from here on up stands before the gate too, in metres: only the rocks at its foot, as nothing should draw the eye from it. */
const SCENERY_FROM = FIRST_ROW + 20;
/** How wide a ring round somebody is, in metres. */
const RING = 1.05;
/** Frames further apart than this many seconds are drawn as if they weren't. */
const LONGEST_FRAME = 0.1;
const MS = 1000;

/** What every view before the gate is drawn with. */
export interface GateDrawing {
  readonly makeEngine: CampEngineFactory;
  readonly readModel: ReadModel;
  readonly drawn: CampDrawingMaker;
  /** Whether everything is taken from place to place at once, for somebody who wants no motion. */
  readonly still: () => boolean;
}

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
  /** For a band whose moves flow into each other: how many of it may be seen at once. */
  readonly flowing?: number;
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
  readonly models: CampModels;
  /** Whether everything goes from place to place at once. */
  readonly still: boolean;
  private readonly ground = gateGround();
  readonly scene: Scene;
  readonly library: ModelLibrary;
  readonly drawing: CampDrawing;
  private readonly engine: AbstractEngine;
  private readonly overlay: Overlay;
  private readonly curtain: Curtain;
  private readonly resize = new ResizeObserver(() => this.fit());
  private play: GatePlay | null = null;
  private restood = true;
  private last = performance.now();

  constructor({ makeEngine, readModel, drawn, still }: GateDrawing, { look, lamp, daylight = 1, className, waiting, flowing }: GateSetting) {
    this.still = still();
    const canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true" } });
    const layer = el("div", { className: "camp-overlay" });
    this.element = el("div", { className, attrs: { "data-view": "gate", "data-state": "loading" } }, canvas, layer);
    this.overlay = new Overlay(layer);
    this.engine = makeEngine(canvas);
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.curtain = new Curtain(this.element, waiting);
    this.viewer = new FieldCamera(this.scene);
    const { gate, throat } = this.ground;
    this.drawing = drawn(this.scene, {
      plan: this.ground,
      lamp: pointAt(lamp, this.ground.heightAt(lamp) + lamp.high),
      throat: pointAt(throat, this.ground.heightAt(throat)),
      daylight,
      viewer: this.viewer.camera,
    });
    this.library = new ModelLibrary(this.scene, readModel);
    this.models = new CampModels(this.scene, this.library, this.drawing, () => {
      this.restood = true;
    });
    this.models.place("gate", { ...gate, model: look.models.gate, height: this.ground.heightAt(gate) });
    for (const [index, { model, ...at }] of look.roadside.entries()) if (at.z > SCENERY_FROM) this.models.place(`roadside ${index}`, { ...at, model: look.sceneryModel(model), height: this.ground.heightAt(at) });
    this.band = new CampBand(this.scene, this.library, this.drawing, flowing);
  }

  /** Puts a ring round somebody pointed at there, or none. */
  point(at: GroundPoint | null): void {
    this.drawing.ring(null, at && { at: this.footOf(at), ring: RING });
  }

  /** The view's width for each point of its height; 1 while it has no size. */
  get aspect(): number {
    const { clientWidth, clientHeight } = this.element;
    return clientWidth > 0 && clientHeight > 0 ? clientWidth / clientHeight : 1;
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
    const seen = Math.min(LONGEST_FRAME, passed);
    const seconds = play.passing?.(seen) ?? seen;
    this.band.show(play.cast(seconds));
    this.band.update(seconds);
    play.moved?.(seconds);
    if (this.restood) this.drawing.stand(this.models.drawn, []);
    this.restood = false;
    this.drawing.update(seconds);
    this.viewer.update(seconds, this.engine.getRenderWidth() / this.engine.getRenderHeight(), this.still || this.curtain.isClosed);
    this.curtain.draw({ loading: this.models.loading || this.band.loading || play.things?.loading === true, isReady: () => this.drawing.isReady(), draw: () => this.drawing.draw(this.drawn(play)) }, passed);
    if (this.curtain.isClosed) return;
    play.layTags(this.overlay);
    this.overlay.arrange(this.viewer.camera, this.element.clientWidth, this.element.clientHeight);
    if (this.element.dataset["state"] === "ready") return;
    this.element.dataset["state"] = "ready";
    play.onOpen();
  }

  private drawn({ things }: GatePlay): BandDrawn {
    const { poses, meshes, souls } = this.band;
    return { poses, meshes: things ? [...meshes, ...things.meshes] : meshes, souls };
  }

  private fit(): void {
    if (this.element.clientWidth === 0) return;
    this.engine.resize();
    this.play?.resized();
  }
}
