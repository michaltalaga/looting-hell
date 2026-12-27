import type { Scene } from "@babylonjs/core";

/**
 * Whether everything meant to show in this scene does, its textures there and its shaders made: until then Babylon
 * leaves a mesh out. Asked once the scene has been drawn, and only of the meshes shown: `scene.isReady()` has shaders
 * made for the hidden ones too, and for lights not yet set, which nothing ever uses.
 */
export function drawnWhole(scene: Scene): boolean {
  return shownIn(scene).every((mesh) => mesh.isReady(true)) && linesReady(scene);
}

/** Whether the lines round the meshes that have one can be drawn. Babylon asks nobody to wait for them: it draws a mesh without its line until the line's own shader is made. */
export function linesReady(scene: Scene): boolean {
  return shownIn(scene).every((mesh) => !mesh.renderOutline || mesh.subMeshes.every((part) => scene.getOutlineRenderer().isReady(part, mesh.hasThinInstances)));
}

const shownIn = ({ meshes }: Scene) => meshes.filter((mesh) => mesh.isVisible && mesh.isEnabled());
