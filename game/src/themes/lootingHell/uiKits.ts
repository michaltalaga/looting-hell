/**
 * The UI kits the content editor made for the warbands, bundled with the game: each piece's note
 * (`uiKits/<warband>/<component>/piece.json`) and where each of its looks is served.
 */
export const UI_KIT_NOTES: Readonly<Record<string, unknown>> = import.meta.glob("./uiKits/*/*/piece.json", { eager: true, import: "default" });
export const UI_KIT_PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./uiKits/*/*/*.webp", { eager: true, query: "?url", import: "default" });
/** The warband whose kit stands in where a screen has none of its own: it is made of what the titles over a battle are written on, nailed parchment. */
export const STAND_IN_KIT = "mad-megs-mob";
