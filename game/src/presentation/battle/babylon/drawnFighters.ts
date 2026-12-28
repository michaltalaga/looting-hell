import type { Camera, Mesh, Scene } from "@babylonjs/core";
import { Color3, PBRMaterial, Vector3 } from "@babylonjs/core";
import type { Spot } from "../../space/vector3";
import { engineVector } from "./engineSpace";
import type { FighterLightFactory } from "./fighterLight";
import { litForTheViewer } from "./fighterLight";
import { firstStandsAt } from "./instanceBatch";
import { takeLights } from "./lightCap";

/** Film-like grading at exposure 1 takes a drawing this much brighter than it was drawn, for it to come out of the grading as it was. */
const UNDONE_GRADING = 1.43;
/** The dark line round a fighter: its colour, how many page pixels wide, and how wide at most, in metres, so that far-off hands don't turn into lumps. */
const LINE = { colour: Color3.FromHexString("#0d0807"), pagePixels: 2.4, most: 0.024 } as const;

/**
 * Fighters whose models were painted by hand, or by an AI (`pipeline/drawn/`), light and shade with them: such a model says that it
 * takes no light (`unlit`), and is shown as it was drawn. What they hold, and whoever has no drawing, is lit for the viewer. A dark line goes round them all.
 */
export const drawnForTheViewer: FighterLightFactory = (scene, camera) => {
  const lit = litForTheViewer(scene, camera);
  const drawn = new Set<PBRMaterial>();
  const lined = new Set<Mesh>();
  const line = (mesh: Mesh): void => {
    mesh.renderOutline = true;
    mesh.outlineColor = LINE.colour;
    lined.add(mesh);
  };
  const widths = scene.onBeforeRenderObservable.add(() => {
    for (const mesh of lined) mesh.outlineWidth = Math.min(LINE.most, LINE.pagePixels * metresAPixel(scene, camera, firstStandsAt(mesh)));
  });
  return {
    body(mesh) {
      line(mesh);
      const { material } = mesh;
      if (!(material instanceof PBRMaterial && material.unlit)) return lit.body(mesh);
      // All bodies of one model share it.
      if (drawn.has(material)) return;
      material.albedoColor = Color3.White().scale(asDrawn(scene));
      // Its shader is then the same whatever lamps the board has, and is made once.
      takeLights(material, 0);
      drawn.add(material);
    },
    held(mesh) {
      line(mesh);
      lit.held(mesh);
    },
    dim(share) {
      lit.dim(share);
      for (const { albedoColor } of drawn) albedoColor.setAll(asDrawn(scene) * share);
    },
    dispose() {
      scene.onBeforeRenderObservable.remove(widths);
      lit.dispose();
    },
  };
};

/** How brightly a drawing is shown to come out as it was drawn, however bright this scene's picture is made. */
function asDrawn({ imageProcessingConfiguration: { toneMappingEnabled, exposure } }: Scene): number {
  return toneMappingEnabled ? UNDONE_GRADING / exposure : 1;
}

/** How many metres a page pixel covers at a spot, seen by this camera; none where nobody stands. */
function metresAPixel(scene: Scene, camera: Camera, at: Spot | null): number {
  const engine = scene.getEngine();
  const high = engine.getRenderHeight() * engine.getHardwareScalingLevel();
  return at ? (2 * Math.tan(camera.fov / 2) * Vector3.Distance(engineVector(at), camera.globalPosition)) / high : 0;
}
