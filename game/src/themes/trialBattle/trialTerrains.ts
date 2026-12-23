import type { TerrainType } from "../../domain/model/battlefield";

const FILES = import.meta.glob<TerrainType>("./content/terrains/*.json", { eager: true, import: "default" });
/** The order the trial battle's places are offered in; it opens in the first. */
const OFFERED = ["cottages", "farm", "town-street", "market-square", "graveyard", "woods"];

/** The places the trial battle can be fought in: ordinary ones, by day, so the figures can be judged. */
export const TRIAL_TERRAINS: readonly TerrainType[] = OFFERED.map((id) => {
  const terrain = FILES[`./content/terrains/${id}.json`];
  if (!terrain) throw new Error(`The trial battle has no place "${id}"`);
  return terrain;
});
