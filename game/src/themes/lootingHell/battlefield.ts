import type { BattlefieldContent, PropDefinition, TerrainType } from "../../domain/model/battlefield";

/** Every record of a content folder, one JSON file each, in the order of their names. */
function records<T extends { readonly name: string }>(files: Record<string, T>): readonly T[] {
  return Object.values(files).sort((a, b) => a.name.localeCompare(b.name));
}

/** Looting Hell's props and terrain types: data, edited in the content editor. */
export const BATTLEFIELD: BattlefieldContent = {
  props: records(import.meta.glob<PropDefinition>("./content/props/*.json", { eager: true, import: "default" })),
  terrains: records(import.meta.glob<TerrainType>("./content/terrains/*.json", { eager: true, import: "default" })),
};
