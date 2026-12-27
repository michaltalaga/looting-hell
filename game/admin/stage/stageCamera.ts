import { ArcRotateCamera, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, Scene } from "@babylonjs/core";
import type { Figure } from "./figure.ts";
import { boundsOf, meshesOf } from "./modelParts.ts";
import type { Shown } from "./shownFigure.ts";

/** How much room the camera leaves round what it shows. */
const FRAMING_MARGIN = 1.25;
/** How much more it leaves on each side of a thing in focus, in metres, so the hand that holds it is seen too. */
const FOCUS_ROOM = 0.25;
/** The camera's angle from straight overhead, in radians. */
const CAMERA_TILT = 1.2;
/** The camera faces the figures: glTF models face +Z, so it stands on that side. */
const CAMERA_TURN = Math.PI / 2;
/** At a thing in focus it looks from the side of the hand that holds it, where blades show their flat and no clothes are in the way. */
const FOCUS_TURN = CAMERA_TURN - 0.9;
/** How much room a label takes over a figure's head, as a share of the figure's height. */
const LABEL_ROOM = 0.12;

/** How a stage's camera looks: which way it is turned, from how far, at what, and how many figures it shows. */
export interface CameraSight {
  readonly figures: number;
  readonly turn: number;
  readonly tilt: number;
  readonly radius: number;
  readonly aim: Vector3;
  /** Whether the user came nearer, went further or moved aside: otherwise it is looked at as the stage itself framed it. */
  readonly moved: boolean;
}

/** The camera of a stage, which the user turns: it is pointed at new figures by itself, and left where it is while the same ones are only dressed otherwise. */
export class StageCamera {
  readonly camera: ArcRotateCamera;
  private readonly engine: AbstractEngine;
  private readonly draw: () => void;
  private figures: readonly Shown[] = [];
  /** The models of the figures the camera was last pointed at. */
  private framed = "";
  /** From how far, and at what, the stage itself last set the camera to look. */
  private framing: { readonly radius: number; readonly aim: Vector3 } | null = null;
  /** The camera is turned as another stage's was. */
  private turned = false;
  /** The camera stays as it was set if this many figures are shown next. */
  private setFor = 0;

  /** `draw` draws a frame of the scene. */
  constructor(engine: AbstractEngine, scene: Scene, draw: () => void) {
    this.engine = engine;
    this.draw = draw;
    this.camera = new ArcRotateCamera("camera", CAMERA_TURN, CAMERA_TILT, 4, new Vector3(0, 0.9, 0), scene);
    this.camera.minZ = 0.05;
    this.camera.lowerRadiusLimit = 0.3;
    this.camera.wheelDeltaPercentage = 0.01;
  }

  /** How it looks now; null before it was pointed at anything. */
  get sight(): CameraSight | null {
    const { alpha: turn, beta: tilt, radius, target } = this.camera;
    const moved = !this.framing || radius !== this.framing.radius || !target.equals(this.framing.aim);
    return this.framed === "" ? null : { figures: this.figures.length, turn, tilt, radius, aim: target.clone(), moved };
  }

  /** Looks at what is shown next as another stage's did: from the same side, and as near where the user chose how near and as many figures stand. */
  lookAs({ figures, turn, tilt, radius, aim, moved }: CameraSight): void {
    this.camera.target = aim.clone();
    this.camera.alpha = turn;
    this.camera.beta = tilt;
    this.camera.radius = radius;
    this.turned = true;
    this.setFor = moved ? figures : 0;
  }

  /** Points the camera at figures that have come to stand on the stage: `asked` as they were asked for. */
  lookAt(figures: readonly Shown[], asked: readonly Figure[]): void {
    this.figures = figures;
    // The same figures dressed otherwise are looked at from where the camera was left, such as close to a head.
    const models = JSON.stringify(asked.map((figure) => figure.body ?? figure.model));
    // What a hand holds is elsewhere in another version, whose figure is another size.
    const isSet = this.setFor === figures.length && figures.every(({ inFocus }) => inFocus.length === 0);
    if (this.framed === "" && !this.turned) this.camera.alpha = this.front;
    if (models !== this.framed && !isSet) this.frame();
    this.setFor = 0;
    this.framed = models;
  }

  /** Turns the camera back to the front of what is shown, far enough back to see all of it, as after the user moved it about. */
  reset(): void {
    this.camera.alpha = this.front;
    this.camera.beta = CAMERA_TILT;
    this.frame();
  }

  /** The side to look at what is shown from. */
  private get front(): number {
    return this.figures.some(({ inFocus }) => inFocus.length > 0) ? FOCUS_TURN : CAMERA_TURN;
  }

  /** Points the camera at the figures shown, or at what is in focus, far enough back to see all of it, and all that the figures hold. */
  private frame(): void {
    if (this.figures.length === 0) return;
    // A thing in hand is where the pose has it only once a frame of that was drawn.
    this.draw();
    const inFocus = this.figures.flatMap((shown) => shown.inFocus).flatMap(({ rootNodes }) => rootNodes);
    const roots = inFocus.length > 0 ? inFocus : this.figures.flatMap(({ entries }) => entries.slice(0, 1)).flatMap(({ rootNodes }) => rootNodes);
    const held = new Set(this.figures.flatMap(({ attached }) => meshesOf(attached)));
    const around = boundsOf(roots);
    if (inFocus.length === 0 && this.figures.some((shown) => shown.label)) around.max.y += (around.max.y - around.min.y) * LABEL_ROOM;
    // At the figures themselves, wherever what they hold reaches: they look no smaller for a sword held out in front.
    const aim = inFocus.length > 0 ? around : boundsOf(roots, (mesh) => !held.has(mesh));
    const centre = new Vector3((aim.min.x + aim.max.x) / 2, (around.min.y + around.max.y) / 2, (aim.min.z + aim.max.z) / 2);
    const across = (axis: "x" | "z") => 2 * Math.max(around.max[axis] - centre[axis], centre[axis] - around.min[axis]);
    // From the same side as before: by itself the camera would stay where it is and turn to its new target.
    this.camera.setTarget(centre, false, false, true);
    const aspect = this.engine.getAspectRatio(this.camera) || 1;
    const size = Math.max(around.max.y - around.min.y, across("x") / aspect, across("z")) + (inFocus.length > 0 ? 2 * FOCUS_ROOM : 0);
    this.camera.radius = (size / 2 / Math.tan(this.camera.fov / 2)) * FRAMING_MARGIN;
    this.framing = { radius: this.camera.radius, aim: centre };
  }
}
