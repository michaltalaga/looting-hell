const PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./missionPictures/*.webp", { eager: true, query: "?url", import: "default" });

/** The woodcut on each mission's notice, by the mission's id, or by that of the thing somebody in the camp wants brought: `missionPictures/<id>.webp`. */
export const MISSION_PICTURES: ReadonlyMap<string, string> = new Map(Object.entries(PICTURES).map(([path, url]) => [path.split("/").at(-1)?.replace(".webp", "") ?? path, url]));
