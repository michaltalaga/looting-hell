import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
/** The files the site serves as they are. */
const PUBLIC = resolve(SRC, "../public");
/** Served under an address of its own, looked up by the path the game's code names it by (`keptFiles.ts`). */
const LOOKED_UP = ["models"];

/** Which top-level folders each layer may import from. Dependencies point inward. */
const ALLOWED: Readonly<Record<string, readonly string[]>> = {
  domain: ["domain"],
  rules: ["domain", "rules"],
  themes: ["domain", "themes"],
  application: ["domain", "application"],
  infrastructure: ["domain", "infrastructure"],
  presentation: ["domain", "application", "presentation"],
  composition: ["domain", "application", "infrastructure", "presentation", "rules", "themes", "composition"],
};

/** The only folders that may import a package: the 3D views, providers of the presentation interfaces. */
const BABYLON_FOLDERS = [join("presentation", "battle", "babylon"), join("presentation", "camp", "babylon"), join("presentation", "gate", "babylon"), join("presentation", "afterBattle", "babylon"), join("presentation", "muster", "babylon")];
const BABYLON_PACKAGES = /^@babylonjs\//;
/** Entry points wire real objects together, so they may import anything. */
const ENTRY_POINTS = ["main.ts", "title.ts", "games.ts", "tacticsOverlay.ts", "trial.ts", "localEditing.ts"];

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

function layerOf(path: string): string {
  return relative(SRC, path).split(/[\\/]/)[0] ?? "";
}

describe("architecture", () => {
  const files = sourceFiles(SRC).filter((file) => !ENTRY_POINTS.includes(layerOf(file)));

  it.each(files.map((file) => [relative(SRC, file), file]))("%s imports only from allowed layers", (_name, file) => {
    const layer = layerOf(file);
    const allowed = ALLOWED[layer];
    expect(allowed, `no rule for layer ${layer}`).toBeDefined();
    for (const specifier of imports(file)) {
      if (!specifier.startsWith(".")) {
        const babylonAllowed = BABYLON_FOLDERS.some((folder) => relative(SRC, file).startsWith(folder)) && BABYLON_PACKAGES.test(specifier);
        expect(babylonAllowed, `${relative(SRC, file)} imports the package ${specifier}`).toBe(true);
        continue;
      }
      const target = resolve(dirname(file), specifier);
      if (target.endsWith(".css")) {
        expect(layer).toBe("presentation");
        continue;
      }
      expect(allowed, `${relative(SRC, file)} imports ${specifier}`).toContain(layerOf(target));
    }
  });

  it("names the site's files from its root, so that a page anywhere on it finds them, as the content editor's under /admin/", () => {
    const folders = readdirSync(PUBLIC, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !LOOKED_UP.includes(entry.name)).map(({ name }) => name);
    expect(folders).not.toHaveLength(0);
    const besideThePage = new RegExp(`["'\`(](?:\\./)?(?:${folders.join("|")})/`);
    for (const file of sourceFiles(SRC)) expect(readFileSync(file, "utf8"), relative(SRC, file)).not.toMatch(besideThePage);
  });

  it("keeps each theme to its own folder", () => {
    for (const file of files.filter((f) => layerOf(f) === "themes")) {
      const theme = relative(SRC, file).split(/[\\/]/)[1];
      for (const specifier of imports(file)) {
        const target = relative(SRC, resolve(dirname(file), specifier)).split(/[\\/]/);
        if (target[0] === "themes") expect(target[1], relative(SRC, file)).toBe(theme);
      }
    }
  });

  it("keeps the browser out of the domain, rules, themes and application", () => {
    const pure = files.filter((file) => ["domain", "rules", "themes", "application"].includes(layerOf(file)));
    for (const file of pure) {
      const text = readFileSync(file, "utf8");
      expect(text, relative(SRC, file)).not.toMatch(/\b(document|window|localStorage|Math\.random|Date\.now)\b/);
    }
  });

  it("creates concrete providers only in the composition root", () => {
    const providers = [
      "DataDrivenHomeRules",
      "EffectRegistry",
      "SimulatedBattle",
      "SimpleEventBus",
      "SeededRandom",
      "CloudGameLibrary",
      "LibraryCampaignStore",
      "DomStrategicView",
      "LayoutBoardGenerator",
      "DomTitleView",
      "KeyValueSettingStore",
      "LocationNavigator",
      "TitleController",
      "DomGamesView",
      "GamesController",
      "SoundOptions",
      "WebAudioPlayer",
    ];
    const outside = files.filter((file) => layerOf(file) !== "composition");
    for (const file of outside) {
      const text = readFileSync(file, "utf8");
      for (const provider of providers) expect(text, relative(SRC, file)).not.toContain(`new ${provider}(`);
    }
  });
});
