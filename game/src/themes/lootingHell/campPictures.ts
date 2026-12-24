const FOLDER = "./campPictures/3d/";
const PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./campPictures/3d/**/*.webp", { eager: true, query: "?url", import: "default" });

/** The pictures made ahead of the camp's fighters and buildings, by the picture's name (`presentation/camp/pictureNames.ts`). `npm run bake:pictures` makes them, a folder for each look the camp is drawn in. */
export const CAMP_PICTURES: ReadonlyMap<string, string> = new Map(Object.entries(PICTURES).map(([path, url]) => [path.slice(FOLDER.length).replace(/\.webp$/, ""), url]));
