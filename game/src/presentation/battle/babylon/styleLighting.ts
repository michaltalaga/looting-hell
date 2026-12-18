import { Color3, ColorCurves } from "@babylonjs/core";
import type { StyleLight } from "../../../domain/model/artStyle";
import type { StageRig } from "./artStyle";

/** The board's own light, as its mood set it, put back when a style that keeps it is chosen. */
interface BoardLight {
  readonly skyStrength: number;
  readonly skyColour: Color3;
  readonly groundColour: Color3;
  readonly sunStrength: number;
  readonly sunColour: Color3;
  readonly fogDensity: number;
}

/** The picture's grading as the board's atmosphere set it. */
interface BoardGrading {
  readonly filmic: boolean;
  readonly exposure: number;
  readonly contrast: number;
  readonly curves: ColorCurves | null;
  readonly curvesOn: boolean;
}

/**
 * Lights the board as a style asks, over its own mood: the light from all round and from one direction take the style's
 * colours and at least its strengths (a dark board stays darker than a bright one, but never too dark to read the fighters),
 * the fog thins, and the picture is graded the style's way. A style with no light of its own leaves the board's.
 */
export class StyleLighting {
  private readonly rig: StageRig;
  private board: BoardLight | null = null;
  private grading: BoardGrading | null = null;
  private light: StyleLight | null = null;

  constructor(rig: StageRig) {
    this.rig = rig;
  }

  /** Lights in this style's way from now on; null for the board's own. */
  use(light: StyleLight | null): void {
    this.restore();
    this.light = light;
    this.apply();
  }

  /** The board's mood was just set: that is the board's own light now, and the style goes over it. */
  boardLit(): void {
    this.board = null;
    this.apply();
  }

  private apply(): void {
    const light = this.light;
    if (!light) return;
    const { scene, sky, sun } = this.rig;
    this.board ??= { skyStrength: sky.intensity, skyColour: sky.diffuse.clone(), groundColour: sky.groundColor.clone(), sunStrength: sun.intensity, sunColour: sun.diffuse.clone(), fogDensity: scene.fogDensity };
    sky.intensity = Math.max(this.board.skyStrength, light.sky.least);
    sky.diffuse = Color3.FromHexString(light.sky.colour);
    sky.groundColor = Color3.FromHexString(light.ground);
    sun.intensity = Math.max(this.board.sunStrength, light.sun.least);
    sun.diffuse = Color3.FromHexString(light.sun.colour);
    scene.fogDensity = this.board.fogDensity * light.fog;
    this.grade(light);
  }

  private grade(light: StyleLight): void {
    const grading = this.rig.scene.imageProcessingConfiguration;
    this.grading ??= { filmic: grading.toneMappingEnabled, exposure: grading.exposure, contrast: grading.contrast, curves: grading.colorCurves, curvesOn: grading.colorCurvesEnabled };
    grading.toneMappingEnabled = light.filmic;
    grading.exposure = light.exposure;
    grading.contrast = light.contrast;
    grading.colorCurvesEnabled = true;
    grading.colorCurves = Object.assign(new ColorCurves(), { globalSaturation: light.saturation });
  }

  /** Puts the board's own light and grading back. */
  private restore(): void {
    const { scene, sky, sun } = this.rig;
    if (this.board) {
      sky.intensity = this.board.skyStrength;
      sky.diffuse = this.board.skyColour;
      sky.groundColor = this.board.groundColour;
      sun.intensity = this.board.sunStrength;
      sun.diffuse = this.board.sunColour;
      scene.fogDensity = this.board.fogDensity;
      this.board = null;
    }
    if (this.grading) {
      const grading = scene.imageProcessingConfiguration;
      grading.toneMappingEnabled = this.grading.filmic;
      grading.exposure = this.grading.exposure;
      grading.contrast = this.grading.contrast;
      grading.colorCurves = this.grading.curves;
      grading.colorCurvesEnabled = this.grading.curvesOn;
      this.grading = null;
    }
  }
}
