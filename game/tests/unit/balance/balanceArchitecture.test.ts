import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { importsOf, sourceFiles } from "../support/sourceFiles.ts";

const SIMULATOR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../balance");
const GAME = resolve(SIMULATOR, "../src");
/** The files that put the simulator together: the game it plays, and how it is run. */
const COMPOSITION = ["lootingHellWorld.ts", "run.ts", "program.ts"].map((file) => join(SIMULATOR, file));
/** What the rest may know of the game: its models and interfaces, and the commands and questions a player has. No rule, no engine, no content. */
const KNOWN = ["domain", "application"].map((layer) => join(GAME, layer));
const BATTLES = join(GAME, "application", "battle");

const isInside = (path: string, folder: string) => !relative(folder, path).startsWith("..");

describe("the simulator's architecture", () => {
  it.each(sourceFiles(SIMULATOR).filter((file) => !COMPOSITION.includes(file)).map((file) => [relative(SIMULATOR, file), file]))("%s plays any rules, engine and content: it knows only the game's models and commands", (_name, file) => {
    for (const specifier of importsOf(file).filter((s) => s.startsWith("."))) {
      const target = resolve(dirname(file), specifier);
      const isAllowed = (isInside(target, SIMULATOR) && !COMPOSITION.includes(target)) || (KNOWN.some((folder) => isInside(target, folder)) && !isInside(target, BATTLES));
      expect(isAllowed, `${relative(SIMULATOR, file)} imports ${specifier}`).toBe(true);
    }
  });
});
