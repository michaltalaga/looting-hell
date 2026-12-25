import { Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";
import type { Fate } from "../../../application/view/viewModel";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { retireEngine } from "../../battle/babylon/retireEngine";
import { CampBand } from "../../camp/babylon/campBand";
import type { CastMember } from "../../camp/babylon/campBand";
import type { CampDrawing, CampDrawingMaker } from "../../camp/babylon/campDrawing";
import { CampModels, pointAt } from "../../camp/babylon/campModels";
import { Curtain } from "../../camp/babylon/curtain";
import { Overlay } from "../../camp/babylon/overlay";
import type { CampEngineFactory } from "../../camp/babylon/roadCampScene";
import { groundUnderfoot } from "../../camp/babylon/roadLand";
import type { CampFigure, CampLook } from "../../camp/road/campLook";
import type { Standing } from "../../camp/road/ground";
import { POSES } from "../../camp/road/poses";
import type { Pose } from "../../camp/road/poses";
import type { CampSetting } from "../../camp/campScene";
import { el } from "../../dom/elements";
import type { AfterBattleView, AfterBattleViewMaker, Fought } from "../afterBattleView";
import { gateGround } from "../gateGround";
import { FIRST_ROW, lineUp } from "../lineUp";
import type { LineUp } from "../lineUp";
import { risen, stirring } from "../rising";
import { scarred } from "../scarred";
import { FieldCamera } from "./fieldCamera";

/** Where the light over the fallen hangs, in metres. */
const LIGHT = { x: -5, z: FIRST_ROW - 10, high: 9 } as const;
/** The room somebody takes to the pointer: how tall they are, in metres, and how wide, as a share of that. */
const TAKES = { lying: { tall: 0.75, wide: 2.6 }, standing: { tall: 1.85, wide: 0.62 } } as const;
/** From this far up, a fallen fighter is as tall to the pointer as somebody standing. */
const UPRIGHT = 0.25;
/** Frames further apart than this many seconds are drawn as if they weren't. */
const LONGEST_FRAME = 0.1;
const MS = 1000;

/** What is known of somebody who fell: since when their fate is awaited, and what it was shown to be. */
interface Downed {
  awaitedAt: number | null;
  shown: { readonly fate: Fate; readonly at: number; readonly from: number } | null;
}

/** Everybody in 3D on the road before the gate of Hell, in the style the camp is drawn in: the fallen lie in front, the others stand behind them. */
export function bandAtGate(makeEngine: CampEngineFactory, readModel: ReadModel, drawn: CampDrawingMaker, still: () => boolean): AfterBattleViewMaker {
  return ({ look }: CampSetting, fought) => new BandAtGate(look, fought, makeEngine, readModel, drawn, still());
}

class BandAtGate implements AfterBattleView {
  readonly element: HTMLElement;
  readonly opened: Promise<void>;
  private readonly look: CampLook;
  private readonly fought: readonly Fought[];
  /** Whether the viewer is taken from place to place at once, for somebody who wants no motion. */
  private readonly still: boolean;
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly ground = gateGround();
  private readonly viewer: FieldCamera;
  private readonly drawing: CampDrawing;
  private readonly models: CampModels;
  private readonly band: CampBand;
  private readonly overlay: Overlay;
  private readonly curtain: Curtain;
  private readonly downed: ReadonlyMap<string, Downed>;
  private readonly resize = new ResizeObserver(() => this.fit());
  private line: LineUp;
  private restood = true;
  private open: () => void = () => undefined;
  private time = 0;
  private last = performance.now();

  constructor(look: CampLook, fought: readonly Fought[], makeEngine: CampEngineFactory, readModel: ReadModel, drawn: CampDrawingMaker, still: boolean) {
    this.look = look;
    this.fought = fought;
    this.still = still;
    this.downed = new Map(fought.filter(({ fell }) => fell).map(({ id }) => [id, { awaitedAt: null, shown: null }]));
    this.opened = new Promise((resolve) => {
      this.open = resolve;
    });
    const canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true" } });
    const layer = el("div", { className: "camp-overlay" });
    this.element = el("div", { className: "after-battle-view", attrs: { "data-view": "gate", "data-state": "loading" } }, canvas, layer);
    this.overlay = new Overlay(layer);
    this.engine = makeEngine(canvas);
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.curtain = new Curtain(this.element, "Counting heads…");
    this.viewer = new FieldCamera(this.scene);
    const { gate, throat } = this.ground;
    this.drawing = drawn(this.scene, {
      plan: this.ground,
      lamp: pointAt(LIGHT, this.ground.heightAt(LIGHT) + LIGHT.high),
      throat: pointAt(throat, this.ground.heightAt(throat)),
      viewer: this.viewer.camera,
    });
    const library = new ModelLibrary(this.scene, readModel);
    this.models = new CampModels(this.scene, library, this.drawing, () => {
      this.restood = true;
    });
    this.models.place("gate", { ...gate, model: look.models.gate, height: this.ground.heightAt(gate) });
    this.band = new CampBand(this.scene, library, this.drawing);
    this.line = this.linedUp();
    this.band.show(this.cast());
    for (const fighter of fought) {
      const figure = look.figureOf(fighter);
      if (figure && fighter.fell) this.band.makeReady(figure, POSES.stand);
    }
    this.lookAtAll();
    this.resize.observe(this.element);
    this.engine.runRenderLoop(() => this.draw());
  }

  awaitFate(fighterId: string): void {
    const downed = this.downed.get(fighterId);
    if (!downed || downed.shown) return;
    downed.awaitedAt = this.time;
    this.viewer.lookAtOne(() => this.footOf(fighterId));
  }

  showFate(fighterId: string, fate: Fate): void {
    const downed = this.downed.get(fighterId);
    if (downed && !downed.shown) downed.shown = { fate, at: this.time, from: this.upOf(downed) };
  }

  lookAtAll(): void {
    this.viewer.lookAtAll(pointAt({ x: 0, z: FIRST_ROW }, this.ground.heightAt({ x: 0, z: FIRST_ROW })), () => this.line.halfWide);
  }

  dispose(): void {
    this.resize.disconnect();
    this.element.remove();
    retireEngine(this.engine, () => this.scene.dispose());
  }

  private draw(): void {
    const now = performance.now();
    const passed = (now - this.last) / MS;
    this.last = now;
    const seconds = Math.min(LONGEST_FRAME, passed);
    this.time += seconds;
    this.band.show(this.cast());
    this.band.update(seconds);
    if (this.restood) this.drawing.stand(this.models.drawn, []);
    this.restood = false;
    this.drawing.update(seconds);
    this.viewer.update(seconds, this.engine.getRenderWidth() / this.engine.getRenderHeight(), this.still || this.curtain.isClosed);
    this.curtain.draw({ loading: this.models.loading || this.band.loading, isReady: () => this.drawing.isReady(), draw: () => this.drawing.draw(this.band) }, passed);
    if (this.curtain.isClosed) return;
    this.layTags();
    if (this.element.dataset["state"] === "ready") return;
    this.element.dataset["state"] = "ready";
    this.open();
  }

  /** Everybody as they are now. */
  private cast(): readonly CastMember[] {
    return this.fought.flatMap((fighter) => {
      const { id } = fighter;
      const downed = this.downed.get(id);
      // A wound that marks them for good is part of their fate, so it isn't seen before that is.
      const figure = this.look.figureOf(downed?.shown ? scarred(fighter) : fighter);
      const spot = this.line.spots.get(id);
      if (!figure || !spot) return [];
      const up = downed ? this.upOf(downed) : 1;
      return [{ id, figure, pose: poseUp(up, figure), x: spot.x, z: spot.z, turn: spot.turn * (downed ? 1 - up : 1), height: groundUnderfoot(this.ground, spot) }];
    });
  }

  /** How far somebody who fell is on their way up, from lying to standing. */
  private upOf({ awaitedAt, shown }: Downed): number {
    if (shown) return risen(shown.fate, this.time - shown.at, shown.from);
    return awaitedAt === null ? 0 : stirring(this.time - awaitedAt);
  }

  private footOf(fighterId: string): Vector3 {
    const spot: Standing = this.line.spots.get(fighterId) ?? { x: 0, z: FIRST_ROW, turn: 0 };
    return pointAt(spot, groundUnderfoot(this.ground, spot));
  }

  private layTags(): void {
    for (const { id, tag } of this.fought) {
      const downed = this.downed.get(id);
      const { tall, wide } = downed && this.upOf(downed) < UPRIGHT ? TAKES.lying : TAKES.standing;
      this.overlay.lay(tag, this.footOf(id), tall, wide);
    }
    this.overlay.arrange(this.viewer.camera, this.element.clientWidth, this.element.clientHeight);
  }

  private linedUp(): LineUp {
    const { clientWidth, clientHeight } = this.element;
    return lineUp(this.fought.map(({ id, fell, figure }) => ({ id, fell, leads: figure.leader })), clientHeight > 0 ? clientWidth / clientHeight : 1);
  }

  private fit(): void {
    if (this.element.clientWidth === 0) return;
    this.engine.resize();
    this.line = this.linedUp();
  }
}

/** How a figure is held this far on its way up from the ground: a body with no such move falls backwards in time. */
function poseUp(up: number, { campClips }: CampFigure): Pose {
  if (up >= 1) return POSES.stand;
  return campClips ? { clip: "get-up", holds: true, raised: 0, at: up } : { clip: "death", holds: true, raised: 0, at: 1 - up };
}
