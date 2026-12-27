import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** The app's own folder, and in it the files that the game serves as they are. */
export const GAME = resolve(import.meta.dirname, "../../..");
export const PUBLIC = join(GAME, "public");

/** Where on disk what a page reads at this address is. */
export const fileAt = (url: string): string => join(PUBLIC, url);

export const isServed = (url: string): boolean => existsSync(fileAt(url));

/** Reads one of the game's models, as the game itself reads it from the server. */
export const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(fileAt(url))));
