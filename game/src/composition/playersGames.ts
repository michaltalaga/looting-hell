import type { GameLibrary } from "../domain/ports/gameLibrary";
import { CloudGameLibrary } from "../infrastructure/storage/cloudGameLibrary";
import { SurelySavedLibrary } from "../infrastructure/storage/surelySavedLibrary";
import { tabSettings } from "./browserSettings";

/** The player's saved games, kept in the cloud: also what is saved right before a page is left. */
export const playersGames = (fetch: ConstructorParameters<typeof CloudGameLibrary>[0], window: Parameters<typeof tabSettings>[0]): GameLibrary => new SurelySavedLibrary(new CloudGameLibrary(fetch), tabSettings(window));
