import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

/** How much of the scripts' fingerprint names their folder. */
const NAME_LENGTH = 16;
/** Names this file gives: whatever else is in the same folder isn't its to delete. */
const A_NAME = new RegExp(`^[0-9a-f]{${NAME_LENGTH}}$`);

/**
 * The folder, inside `root`, for models that the scripts under `scripts` made as those are now. Models that other
 * versions of them made may look otherwise than the game's do, so their folders are deleted.
 */
export function freshPixelDraftsFolder(root: string, scripts: string): string {
  const name = fingerprint(scripts).slice(0, NAME_LENGTH);
  const others = existsSync(root) ? readdirSync(root).filter((folder) => A_NAME.test(folder) && folder !== name) : [];
  for (const other of others) rmSync(join(root, other), { recursive: true, force: true });
  return join(root, name);
}

/** The same for the same scripts, wherever they are kept. */
function fingerprint(folder: string): string {
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".py")).sort();
  const hash = createHash("sha256");
  for (const file of files) hash.update(file).update(readFileSync(join(folder, file)));
  return hash.digest("hex");
}
