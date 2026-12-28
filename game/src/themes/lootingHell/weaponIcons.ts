const FOLDER = "./weaponIcons/";
/** Files of their own, however small: a battle needs a few of them, not all with its code. */
const PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./weaponIcons/**/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

/** The icons of weapons on fighters' portraits, by name (`composition/weaponIcons.ts`): one for each weapon in each look of the game, as `npm run bake:pictures` makes them. */
export const WEAPON_ICONS: ReadonlyMap<string, string> = new Map(Object.entries(PICTURES).map(([path, url]) => [path.slice(FOLDER.length).replace(/\.webp$/, ""), url]));
