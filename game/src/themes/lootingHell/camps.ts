/**
 * The camps the content editor made for the warbands, bundled with the game: each painted piece's note
 * and picture (`camps/painted/<warband>/<piece>/piece.json` and `picture.webp`), and each building's 3D
 * model (`camps/models/<warband>/<building>/building.glb`).
 */
export const CAMP_NOTES: Readonly<Record<string, unknown>> = import.meta.glob("./camps/painted/*/*/piece.json", { eager: true, import: "default" });
export const CAMP_PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./camps/painted/*/*/picture.webp", { eager: true, query: "?url", import: "default" });
export const CAMP_MODELS: Readonly<Record<string, string>> = import.meta.glob<string>("./camps/models/*/*/building.glb", { eager: true, query: "?url", import: "default" });
