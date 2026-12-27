import { Color3, PBRMaterial } from "@babylonjs/core";
import type { AbstractMesh, InstantiatedEntries, Material, Mesh } from "@babylonjs/core";
import type { Figure } from "./figure.ts";
import { meshesOf } from "./modelParts.ts";
import type { StageDress } from "./stageLook.ts";

/** Shows, colours and shapes a model's meshes the way its figure asks, then dresses them for the stage's look; the materials made for it are added to those to dispose of. */
export function paint(model: InstantiatedEntries, asked: Pick<Figure, "show" | "hide" | "tints" | "shapes" | "exactColours">, materials: Material[], dress: StageDress["body"]): void {
  for (const mesh of meshesOf([model])) {
    const name = baseName(mesh.name);
    mesh.setEnabled((!asked.show || asked.show.includes(name)) && !asked.hide?.includes(name));
    mesh.receiveShadows = true;
    const tint = asked.tints?.[name];
    if (tint && mesh.material) materials.push(mesh.material = tinted(mesh.material, tint, asked.exactColours === true));
    takeShapes(mesh, asked.shapes ?? {});
    dress(mesh as Mesh);
  }
}

/** A mesh's name as the model gave it: glTF splits a mesh of several materials into primitives. */
function baseName(name: string): string {
  return name.replace(/_primitive\d+$/, "");
}

/** Takes each shape a mesh has as far as asked. */
function takeShapes(mesh: AbstractMesh, shapes: Readonly<Record<string, number>>): void {
  const manager = mesh.morphTargetManager;
  for (let index = 0; index < (manager?.numTargets ?? 0); index++) {
    const shape = manager?.getTarget(index);
    if (shape) shape.influence = shapes[shape.name] ?? 0;
  }
}

/** A copy of the material in this colour: as it is written, or, where it must come out exactly so, in the linear light the stage draws in. */
function tinted(material: Material, hex: string, exact: boolean): Material {
  const copy = material.clone(`${material.name} ${hex}`) ?? material;
  const colour = Color3.FromHexString(hex);
  if (copy instanceof PBRMaterial) copy.albedoColor = exact ? colour.toLinearSpace() : colour;
  return copy;
}
