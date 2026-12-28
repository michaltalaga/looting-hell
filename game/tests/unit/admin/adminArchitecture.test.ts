import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { importsOf, neededBy, sourceFiles } from "../support/sourceFiles.ts";

const ADMIN = resolve(dirname(fileURLToPath(import.meta.url)), "../../../admin");
const EDITOR = join(ADMIN, "editor");
const BLENDER = join(ADMIN, "blender");
const STAGE = join(ADMIN, "stage");
const AI = join(ADMIN, "ai");
const GALLERY = join(ADMIN, "gallery");
const BALANCE = join(ADMIN, "balance");
/** The simulator whose findings the balance page shows, and the only file of it that names the game's engine and content. */
const SIMULATOR = resolve(ADMIN, "../balance");
const SIMULATORS_GAME = join(SIMULATOR, "lootingHellWorld.ts");
const GAME_MODELS = resolve(ADMIN, "../src/domain/model");
/** What the gallery may borrow from the editor: its helpers for drawing a page. */
const EDITOR_VIEW_HELPERS = [join(EDITOR, "view", "dom.ts"), join(EDITOR, "view", "pageLinks.ts")];

/** What any part may borrow from the game: how a page tells of what the mouse is on, which knows the page alone. */
const PAGE_HELPERS = ["tip.ts", "tooltip.ts"].map((file) => resolve(ADMIN, "../src/presentation/dom/tooltip", file));

/** What the stage may borrow from the game: what knows Babylon or the page alone. */
const GAME_HELPERS = ["battle/babylon/bakedRows.ts", "battle/babylon/engineSpace.ts", "battle/babylon/fitting.ts", "battle/babylon/modelFile.ts", "battle/babylon/modelPieces.ts", "battle/babylon/retireEngine.ts", "battle/babylon/shots/bentLimbs.ts", "battle/babylon/studioCanvas.ts", "dom/clicks.ts", "figures/bow/bowstring.ts", "space/matrix.ts"].map((file) => resolve(ADMIN, "../src/presentation", file)).concat(PAGE_HELPERS);

const isInside = (path: string, folder: string) => !relative(folder, path).startsWith("..");
const editorFiles = sourceFiles(EDITOR);

describe("the content editor's architecture", () => {
  it.each(editorFiles.map((file) => [relative(ADMIN, file), file]))("%s knows no game: it imports only the editor's own files and the page's helpers", (_name, file) => {
    for (const target of importsOf(file).filter((s) => s.startsWith(".")).map((s) => resolve(dirname(file), s))) expect(isInside(target, EDITOR) || PAGE_HELPERS.includes(target), `${relative(ADMIN, file)} imports ${relative(ADMIN, target)}`).toBe(true);
  });

  it.each(sourceFiles(BLENDER).map((file) => [relative(ADMIN, file), file]))("%s runs Blender for any game: it imports only Node's modules and its own files", (_name, file) => {
    for (const specifier of importsOf(file)) {
      if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), BLENDER), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
      else expect(specifier, `${relative(ADMIN, file)} imports ${specifier}`).toMatch(/^node:/);
    }
  });

  it.each(sourceFiles(AI).map((file) => [relative(ADMIN, file), file]))("%s runs AI jobs for any game: it imports only Node's modules, the tAIverns client and its own files", (_name, file) => {
    for (const specifier of importsOf(file)) {
      if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), AI), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
      else expect(specifier, `${relative(ADMIN, file)} imports ${specifier}`).toMatch(/^(node:|@taiverns\/client$)/);
    }
  });

  it.each(sourceFiles(STAGE).map((file) => [relative(ADMIN, file), file]))("%s shows any game's models: it imports only Babylon, helpers that know no game and its own files", (_name, file) => {
    for (const specifier of importsOf(file)) {
      if (GAME_HELPERS.includes(resolve(dirname(file), specifier))) continue;
      if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), STAGE), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
      else expect(specifier, `${relative(ADMIN, file)} imports ${specifier}`).toMatch(/^@babylonjs\//);
    }
  });

  it.each(sourceFiles(GALLERY).map((file) => [relative(ADMIN, file), file]))("%s shows any pictures: it imports only its own files and the editor's page helpers", (_name, file) => {
    for (const specifier of importsOf(file).filter((s) => s.startsWith("."))) {
      const target = resolve(dirname(file), specifier);
      expect(isInside(target, GALLERY) || EDITOR_VIEW_HELPERS.includes(target), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
    }
  });

  it.each(sourceFiles(BALANCE).map((file) => [relative(ADMIN, file), file]))("%s shows how any game's economy does: it imports only its own files, the simulator without its game, the game's models and the editor's own files", (_name, file) => {
    for (const specifier of importsOf(file)) {
      const target = resolve(dirname(file), specifier);
      const isAllowed = [BALANCE, SIMULATOR, GAME_MODELS, EDITOR].some((folder) => isInside(target, folder)) && target !== SIMULATORS_GAME;
      expect(isAllowed, `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
    }
  });

  it("keeps the gallery's server out of its page", () => {
    const server = join(GALLERY, "server");
    for (const file of sourceFiles(GALLERY).filter((f) => !isInside(f, server))) {
      for (const specifier of importsOf(file)) {
        expect(specifier.startsWith("node:") || specifier === "vite", `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
        if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), server), `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
      }
    }
  });

  it("keeps the server's files out of the page", () => {
    const server = join(EDITOR, "server");
    for (const file of editorFiles.filter((f) => !isInside(f, server))) {
      for (const specifier of importsOf(file)) {
        expect(specifier.startsWith("node:") || specifier === "vite", `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
        if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), server), `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
      }
    }
  });

  it("starts as Node runs it, with no build: whatever its server reaches, the game's own code too, names other files by their .ts name", () => {
    const reached = new Set([join(ADMIN, "vite.config.ts")]);
    for (const file of reached) {
      for (const specifier of neededBy(file).filter((s) => s.startsWith("."))) {
        expect(specifier, relative(ADMIN, file)).toMatch(/\.(ts|json)$/);
        if (specifier.endsWith(".ts")) reached.add(resolve(dirname(file), specifier));
      }
    }
    expect(reached.size).toBeGreaterThan(1);
  });

  it("keeps the browser out of the editor's model: only its view and the page touch the DOM", () => {
    const model = editorFiles.filter((file) => dirname(file) === EDITOR);
    for (const file of model) expect(readFileSync(file, "utf8"), relative(ADMIN, file)).not.toMatch(/\b(document|window|fetch)\b/);
  });
});
