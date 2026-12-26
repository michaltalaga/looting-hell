import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ADMIN = resolve(dirname(fileURLToPath(import.meta.url)), "../../../admin");
const EDITOR = join(ADMIN, "editor");
const BLENDER = join(ADMIN, "blender");
const STAGE = join(ADMIN, "stage");
const AI = join(ADMIN, "ai");
const GALLERY = join(ADMIN, "gallery");
/** What the gallery may borrow from the editor: its helpers for drawing a page. */
const EDITOR_VIEW_HELPERS = [join(EDITOR, "view", "dom.ts"), join(EDITOR, "view", "pageLinks.ts")];

/** What the stage may borrow from the game: what knows Babylon or the page alone. */
const GAME_HELPERS = ["battle/babylon/arms/elbowRoom.ts", "battle/babylon/modelFile.ts", "battle/babylon/retireEngine.ts", "battle/babylon/sinking.ts", "battle/babylon/studioCanvas.ts", "dom/clicks.ts"].map((file) => resolve(ADMIN, "../src/presentation", file));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".ts") ? [path] : [];
  });
}

function imports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(/(?:import|export)[^"']*?from\s+["']([^"']+)["']|import\s+["']([^"']+)["']/g)].map((match) => match[1] ?? match[2] ?? "");
}

function dynamicImports(file: string): string[] {
  return [...readFileSync(file, "utf8").matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)].map((match) => match[1] ?? "");
}

const isInside = (path: string, folder: string) => !relative(folder, path).startsWith("..");
const editorFiles = sourceFiles(EDITOR);

describe("the content editor's architecture", () => {
  it.each(editorFiles.map((file) => [relative(ADMIN, file), file]))("%s knows no game: it imports only the editor's own files", (_name, file) => {
    for (const specifier of imports(file).filter((s) => s.startsWith("."))) expect(isInside(resolve(dirname(file), specifier), EDITOR), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
  });

  it.each(sourceFiles(BLENDER).map((file) => [relative(ADMIN, file), file]))("%s runs Blender for any game: it imports only Node's modules and its own files", (_name, file) => {
    for (const specifier of imports(file)) {
      if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), BLENDER), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
      else expect(specifier, `${relative(ADMIN, file)} imports ${specifier}`).toMatch(/^node:/);
    }
  });

  it.each(sourceFiles(AI).map((file) => [relative(ADMIN, file), file]))("%s runs AI jobs for any game: it imports only Node's modules, the tAIverns client and its own files", (_name, file) => {
    for (const specifier of [...imports(file), ...dynamicImports(file)]) {
      if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), AI), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
      else expect(specifier, `${relative(ADMIN, file)} imports ${specifier}`).toMatch(/^(node:|@taiverns\/client$)/);
    }
  });

  it.each(sourceFiles(STAGE).map((file) => [relative(ADMIN, file), file]))("%s shows any game's models: it imports only Babylon, helpers that know no game and its own files", (_name, file) => {
    for (const specifier of imports(file)) {
      if (GAME_HELPERS.includes(resolve(dirname(file), specifier))) continue;
      if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), STAGE), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
      else expect(specifier, `${relative(ADMIN, file)} imports ${specifier}`).toMatch(/^@babylonjs\//);
    }
  });

  it.each(sourceFiles(GALLERY).map((file) => [relative(ADMIN, file), file]))("%s shows any pictures: it imports only its own files and the editor's page helpers", (_name, file) => {
    for (const specifier of imports(file).filter((s) => s.startsWith("."))) {
      const target = resolve(dirname(file), specifier);
      expect(isInside(target, GALLERY) || EDITOR_VIEW_HELPERS.includes(target), `${relative(ADMIN, file)} imports ${specifier}`).toBe(true);
    }
  });

  it("keeps the gallery's server out of its page", () => {
    const server = join(GALLERY, "server");
    for (const file of sourceFiles(GALLERY).filter((f) => !isInside(f, server))) {
      for (const specifier of imports(file)) {
        expect(specifier.startsWith("node:") || specifier === "vite", `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
        if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), server), `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
      }
    }
  });

  it("keeps the server's files out of the page", () => {
    const server = join(EDITOR, "server");
    for (const file of editorFiles.filter((f) => !isInside(f, server))) {
      for (const specifier of imports(file)) {
        expect(specifier.startsWith("node:") || specifier === "vite", `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
        if (specifier.startsWith(".")) expect(isInside(resolve(dirname(file), specifier), server), `${relative(ADMIN, file)} imports ${specifier}`).toBe(false);
      }
    }
  });

  it("keeps the browser out of the editor's model: only its view and the page touch the DOM", () => {
    const model = editorFiles.filter((file) => dirname(file) === EDITOR);
    for (const file of model) expect(readFileSync(file, "utf8"), relative(ADMIN, file)).not.toMatch(/\b(document|window|fetch)\b/);
  });
});
