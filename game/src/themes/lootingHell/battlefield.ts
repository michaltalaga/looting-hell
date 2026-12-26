import type { BattlefieldContent, PropDefinition, TerrainType } from "../../domain/model/battlefield";
import { records } from "./contentRecords";
import sizes from "./content/fieldSizes.json";

/** Looting Hell's props and terrain types, data edited in the content editor, and the sizes its battlefields come in. */
export const BATTLEFIELD: BattlefieldContent = {
  props: records(import.meta.glob<PropDefinition>("./content/props/*.json", { eager: true, import: "default" })),
  sizes,
  terrains: records(import.meta.glob<TerrainType>("./content/terrains/*.json", { eager: true, import: "default" })),
};
