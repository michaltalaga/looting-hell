import { Color3, CreateGround, PBRMaterial, StandardMaterial } from "@babylonjs/core";
import type { BaseTexture, Camera, Mesh, Scene, Texture } from "@babylonjs/core";
import type { FighterLight, FighterLightFactory } from "../../battle/babylon/fighterLight";
import { litForTheViewer, surroundings } from "../../battle/babylon/fighterLight";
import { takeLights } from "../../battle/babylon/lightCap";
import type { CampDress } from "./campDrawing";

/** What ordinary 3D may be drawn with: how its fighters are lit, and how many page pixels wide the squares of the picture are, if it is drawn in squares. */
export interface SmoothStyle {
  readonly fighterLight: FighterLightFactory;
  readonly squares?: number;
}
/** Fighters as they are modelled, in a picture as sharp as the screen. */
export const AS_MODELLED: SmoothStyle = { fighterLight: litForTheViewer };

/** How many lights shine on the camp's things at once: the sky's, the moon's, the gate's and the gathering place's. */
const LIGHTS = 4;
/** How strongly things mirror what is round them: enough for metal not to turn black. */
const MIRRORED = 0.45;
/** How brightly windows and coals shine, of what their pictures say: at full strength they would blind out what is round them. */
const GLOWING = 0.6;
/** How much of the camp's light pale paper gives back, and how much it shines of its own: so that it can be made out as well in a dim corner as beside a lamp, where it would glare. */
const PAPER = { lit: new Color3(0.2, 0.17, 0.13), own: new Color3(0.25, 0.222, 0.172) } as const;
/** The soft shadow under a fighter: how wide, in metres, and how dark. */
const SPOT = { width: 1.25, dark: 0.8 } as const;

/** The camp's things as their models are, in ordinary 3D. `spot`: a soft round spot, shared, not owned; `keyed`: things that stand still take the fighters' own light too. */
export function smoothDress(scene: Scene, camera: Camera, spot: Texture, { fighterLight }: SmoothStyle, keyed = false): CampDress & { readonly fighters: FighterLight } {
  const mirrored = surroundings(scene);
  const fighters = fighterLight(scene, camera);
  return {
    fighters,
    footSpot: softShadow(scene, spot),
    still(mesh) {
      mesh.receiveShadows = true;
      if (keyed) fighters.held(mesh);
      reflecting(mesh, mirrored);
    },
    paper(mesh) {
      mesh.receiveShadows = true;
      const { material } = mesh;
      if (!(material instanceof PBRMaterial)) return;
      material.albedoColor = PAPER.lit;
      material.emissiveTexture = material.albedoTexture;
      material.emissiveColor = PAPER.own;
      takeLights(material, LIGHTS);
    },
  };
}

function reflecting({ material }: Mesh, mirrored: BaseTexture): void {
  if (!(material instanceof PBRMaterial)) return;
  material.reflectionTexture = mirrored;
  material.environmentIntensity = MIRRORED;
  takeLights(material, LIGHTS);
  material.emissiveIntensity = GLOWING;
}

/** A dark spot on the ground, soft at its rim. */
function softShadow(scene: Scene, spot: Texture): Mesh {
  const mesh = CreateGround("camp band shadow", { width: SPOT.width, height: SPOT.width }, scene);
  const material = new StandardMaterial("camp band shadow", scene);
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  material.emissiveColor = Color3.Black();
  material.opacityTexture = spot;
  material.alpha = SPOT.dark;
  mesh.material = material;
  mesh.isPickable = false;
  // Over the ground's own layers.
  mesh.alphaIndex = 10;
  return mesh;
}
