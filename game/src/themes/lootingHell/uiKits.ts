/**
 * The UI kits the content editor made for the art themes, bundled with the game: each piece's note
 * (`uiKits/<art theme>/<component>/piece.json`) and where each of its looks is served.
 */
export const UI_KIT_NOTES: Readonly<Record<string, unknown>> = import.meta.glob("./uiKits/*/*/piece.json", { eager: true, import: "default" });
export const UI_KIT_PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./uiKits/*/*/*.webp", { eager: true, query: "?url", import: "default" });
