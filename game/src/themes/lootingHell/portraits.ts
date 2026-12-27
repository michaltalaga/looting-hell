const FOLDER = "./portraits/";
/** Files of their own, however small: a battle needs a few of them, not all with its code. */
const PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./portraits/**/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

/** The fighters' portraits, by name (`presentation/battle/portraitName.ts`): one for each figure in each look of the game, as `npm run bake:pictures` makes them. */
export const PORTRAITS: ReadonlyMap<string, string> = new Map(Object.entries(PICTURES).map(([path, url]) => [path.slice(FOLDER.length).replace(/\.webp$/, ""), url]));
