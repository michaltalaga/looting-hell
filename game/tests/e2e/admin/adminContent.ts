import { cp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CONTENT_FOLDER } from "../../../admin/lootingHell/contentFiles.ts";

/** The editor in the browser tests runs on a port of its own, on a copy of the content, so it never touches the real files or a running editor. */
export const ADMIN_PORT = 5176;
export const ADMIN_URL = `http://127.0.0.1:${ADMIN_PORT}`;
export const ADMIN_CONTENT_ROOT = join(tmpdir(), "looting-hell-admin-e2e");

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

/** Puts a fresh copy of the game's content where the test editor reads it. */
export async function resetContent(): Promise<void> {
  const copy = join(ADMIN_CONTENT_ROOT, CONTENT_FOLDER);
  await rm(copy, { recursive: true, force: true });
  await cp(join(GAME, CONTENT_FOLDER), copy, { recursive: true });
}

/** A content file as the test editor last saved it, such as `warbands/landsknechts.json`. */
export async function savedContent(file: string): Promise<unknown> {
  return JSON.parse(await readFile(join(ADMIN_CONTENT_ROOT, CONTENT_FOLDER, file), "utf8"));
}
