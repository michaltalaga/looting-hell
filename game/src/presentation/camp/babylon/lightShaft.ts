import { Color3, Constants, CreatePlane, Matrix, Mesh, StandardMaterial } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import { shaftSpot } from "../../battle/babylon/atmosphere/softSpots";
import type { Shaft } from "./campDrawing";

/** The light that falls on somebody: its colour, how wide it is where they stand and how high up it is seen, in metres, and how far behind them its sheet hangs. */
export const SHAFT_COLOUR = "#ffd08a";
const SHEET = { width: 1.7, height: 5.6, behind: 0.3 } as const;
/** How narrow it begins, as a share of how wide it grows. */
const BEGINS = 0.35;
const BRIGHTEST = 0.6;

/** A shaft of light: one sheet that stands upright and turns to the viewer, made of whatever a look draws light with. */
export class LightShaft {
  readonly mesh: Mesh;
  private readonly glow: (share: number) => void;

  /** `show`: has its material show so much of it, from 0 to 1. */
  constructor(scene: Scene, material: Material, show: (share: number) => void) {
    this.mesh = CreatePlane("light shaft", { width: SHEET.width, height: SHEET.height }, scene);
    this.mesh.bakeTransformIntoVertices(Matrix.Translation(0, SHEET.height / 2, 0));
    this.mesh.billboardMode = Mesh.BILLBOARDMODE_Y;
    this.mesh.isPickable = false;
    this.mesh.material = material;
    this.glow = show;
    this.show(null);
  }

  show(shaft: Shaft | null): void {
    const share = shaft?.share ?? 0;
    this.mesh.isVisible = share > 0;
    if (!shaft || share <= 0) return;
    this.mesh.position.set(shaft.at.x, shaft.at.y, shaft.at.z + SHEET.behind);
    this.mesh.scaling.x = BEGINS + share * (1 - BEGINS);
    this.glow(share);
  }
}

/** The shaft in ordinary 3D: soft light over what is behind it. */
export function softShaft(scene: Scene): LightShaft {
  const light = new StandardMaterial("light shaft", scene);
  light.disableLighting = true;
  light.emissiveColor = Color3.FromHexString(SHAFT_COLOUR).toLinearSpace();
  light.opacityTexture = shaftSpot(scene);
  light.alphaMode = Constants.ALPHA_ADD;
  light.backFaceCulling = false;
  light.fogEnabled = false;
  const shaft = new LightShaft(scene, light, (share) => {
    light.alpha = share * BRIGHTEST;
  });
  shaft.mesh.alphaIndex = 60;
  return shaft;
}
