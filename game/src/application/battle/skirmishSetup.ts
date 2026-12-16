/** A skirmish set up in advance, as a link asks for: the board, each side's warband and how many fighters. */
export interface SkirmishSetup {
  readonly terrainId: string | null;
  /** Warband type ids by side id. */
  readonly warbands: ReadonlyMap<string, string>;
  /** Fighters on the field in all, shared between the sides; the first side takes the odd one. */
  readonly fighters: number;
}

/** The query keys that name each side's warband. */
const SIDE_KEYS = ["south", "north"];

/** Reads a setup from a link's query, such as `?terrain=street&south=a&north=b&fighters=20`. */
export function skirmishSetupFrom(search: string): SkirmishSetup {
  const query = new URLSearchParams(search);
  const fighters = Number(query.get("fighters"));
  const warbands = new Map<string, string>();
  for (const side of SIDE_KEYS) {
    const id = query.get(side);
    if (id) warbands.set(side, id);
  }
  return { terrainId: query.get("terrain"), warbands, fighters: Number.isInteger(fighters) && fighters > 0 ? fighters : 0 };
}
