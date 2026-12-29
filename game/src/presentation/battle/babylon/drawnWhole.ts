import type { Scene } from "@babylonjs/core";

/**
 * Whether everything meant to show in this scene does, its textures there and its shaders made: until then Babylon
 * leaves a mesh out. Asked once the scene has been drawn, and only of the meshes shown: `scene.isReady()` has shaders
 * made for the hidden ones too, and for lights not yet set, which nothing ever uses.
 */
export function drawnWhole({ meshes }: Scene): boolean {
  return meshes.filter((mesh) => mesh.isVisible && mesh.isEnabled()).every((mesh) => mesh.isReady(true));
}
