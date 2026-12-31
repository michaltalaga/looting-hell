/** Hell's creatures, and the dog that lives in the camp: sculpted whole, not dressed from the wardrobe, so each kind has one model that all of it are drawn as, filed under its id. */
export const CREATURES = [{ id: "flayer", name: "Flayer demon" }, { id: "hellhound", name: "Hellhound" }, { id: "doorkeeper", name: "Doorkeeper" }, { id: "cur", name: "Stray dog" }] as const;

const KINDS: ReadonlySet<string> = new Set(CREATURES.map(({ id }) => id));

/** Whether a body is a creature's, whose model there is already, whatever figure stands on it. */
export const isCreature = (build: string): boolean => KINDS.has(build);
