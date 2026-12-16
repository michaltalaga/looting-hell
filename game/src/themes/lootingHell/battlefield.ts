import type { BattlefieldContent, PropDefinition, TerrainType } from "../../domain/model/battlefield";
import { records } from "./contentRecords";

/** Looting Hell's props and terrain types: data, edited in the content editor. */
export const BATTLEFIELD: BattlefieldContent = {
  props: records(import.meta.glob<PropDefinition>("./content/props/*.json", { eager: true, import: "default" })),
  terrains: records(import.meta.glob<TerrainType>("./content/terrains/*.json", { eager: true, import: "default" })),
};
