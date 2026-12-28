import { join } from "node:path";
import type { CollectionFiles } from "../editor/server/contentFiles.ts";

/** Where Looting Hell keeps the content the editor changes, inside the game's folder. */
export const CONTENT_FOLDER = "src/themes/lootingHell/content";

export function lootingHellFiles(gameFolder: string): readonly CollectionFiles[] {
  const content = join(gameFolder, CONTENT_FOLDER);
  return [
    { id: "warbands", layout: "folder", path: join(content, "warbands") },
    { id: "villagers", layout: "folder", path: join(content, "villagers") },
    { id: "figures", layout: "folder", path: join(content, "figures") },
    { id: "equipment", layout: "file", path: join(content, "equipment.json") },
    { id: "abilities", layout: "file", path: join(content, "abilities.json") },
    { id: "loot", layout: "file", path: join(content, "loot.json") },
    { id: "bodies", layout: "folder", path: join(content, "bodies") },
    { id: "families", layout: "folder", path: join(content, "families") },
    { id: "garments", layout: "folder", path: join(content, "garments") },
    { id: "parts", layout: "folder", path: join(content, "parts") },
    { id: "props", layout: "folder", path: join(content, "props") },
    { id: "terrains", layout: "folder", path: join(content, "terrains") },
    { id: "ui-components", layout: "folder", path: join(content, "ui-components") },
  ];
}
