import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PUBLIC } from "./support/publicFiles";
import { importsOf, sourceFiles } from "./support/sourceFiles";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
/** Served under an address of its own, looked up by the path the game's code names it by (`keptFiles.ts`). */
const LOOKED_UP = ["models"];
/** Where the built site has the files whose names change with their content. */
const LASTING = "/assets/";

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

/** Where the application says what there is to see: plain models, what a player may ask for, and the interfaces of whatever shows it. All that the presentation knows of the game. */
const SHOWN = "application/view/";
/**
 * What of the domain is no data of the game but a language that all of it speaks: sums, measures of space, how the content
 * says things look and sound, and what the outside world does for the game. A file here knows only others here.
 */
const SHARED = ["shares", "battle/point", "battle/footprint", "battle/storeys", "model/look", "model/missile", "model/scenery", "model/sound", "model/cursorInPixels", "ports/eventBus", "ports/pictureStore", "ports/randomSource", "ports/settingStore"].map((file) => `domain/${file}`);

/** The folders of the presentation that may import a package: what draws in 3D with Babylon, behind interfaces that know of no engine. */
const DRAWN_WITH_BABYLON = /^presentation\/(.+\/)?babylon\//;
const BABYLON_PACKAGES = /^@babylonjs\//;
/** What screens are put together of, with no word of the page they are drawn on. */
const PIECES = "presentation/ui/";
/** What only a page has. */
const OF_A_PAGE = /\b(HTML\w*Element|SVG\w*Element|document\.\w|window\.\w)/;
/** Those that put pieces on the page themselves, as they aren't made of pieces throughout yet or lay them round something that draws itself there. None is to be added. */
const PUT_ON_THE_PAGE = [
  "afterBattle/afterBattleScreen",
  "afterBattle/bandInPictures",
  "battle/tactics/tacticsScreen",
  "camp/bandTogether",
  "camp/campScreen",
  "camp/plainCampScene",
  "camp/view/campButtons",
  "muster/musterCards",
  "muster/musterScreen",
  "muster/musterTag",
].map((file) => `presentation/${file}`);
/** Entry points wire real objects together, so they may import anything. */
const ENTRY_POINTS = ["page.ts", "siteFiles.ts", "main.ts", "title.ts", "games.ts", "tacticsOverlay.ts", "trial.ts", "localEditing.ts"];

/** A file by its path from `src/`, without its ending, as the lists above name it. */
function nameOf(path: string): string {
  return relative(SRC, path).replaceAll("\\", "/").replace(/\.ts$/, "");
}

/** What of the game's own code a file imports, by name. */
function ownImports(file: string): string[] {
  return importsOf(file).filter((specifier) => specifier.startsWith(".") && !specifier.endsWith(".css")).map((specifier) => nameOf(resolve(dirname(file), specifier)));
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
    for (const specifier of importsOf(file)) {
      if (!specifier.startsWith(".")) {
        const babylonAllowed = DRAWN_WITH_BABYLON.test(nameOf(file)) && BABYLON_PACKAGES.test(specifier);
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

  it("shows only what it is given: the presentation knows the models and interfaces made for it, and nothing of the game's data and rules", () => {
    const isKnown = (name: string) => name.startsWith("presentation/") || name.startsWith(SHOWN) || SHARED.includes(name);
    const beyond = files.filter((file) => layerOf(file) === "presentation").flatMap((file) => ownImports(file).filter((name) => !isKnown(name)).map((name) => `${nameOf(file)} reads ${name}`));
    expect(beyond).toEqual([]);
  });

  it("draws in 3D with an engine that nothing else knows, so that another could take its place: only the composition root picks it", () => {
    const beside = files.filter((file) => layerOf(file) === "presentation" && !DRAWN_WITH_BABYLON.test(nameOf(file)));
    const knowing = beside.flatMap((file) => ownImports(file).filter((name) => DRAWN_WITH_BABYLON.test(name)).map((name) => `${nameOf(file)} knows ${name}`));
    expect(knowing).toEqual([]);
  });

  it("puts screens together of pieces that know no page, so that another engine could draw the same ones", () => {
    const isOfPieces = (file: string) => nameOf(file).startsWith(PIECES) || (!nameOf(file).startsWith("presentation/dom/") && ownImports(file).some((name) => name.startsWith(PIECES) && name !== `${PIECES}piece`));
    const onThePage = files.filter((file) => layerOf(file) === "presentation" && isOfPieces(file) && (ownImports(file).some((name) => name.startsWith("presentation/dom/")) || OF_A_PAGE.test(readFileSync(file, "utf8"))));
    expect(onThePage.map(nameOf)).toEqual(PUT_ON_THE_PAGE);
  });

  it("says what there is to see in plain terms, which need nothing else of the game", () => {
    const plain = files.filter((file) => nameOf(file).startsWith(SHOWN) || SHARED.includes(nameOf(file)));
    const beyond = plain.flatMap((file) => ownImports(file).filter((name) => !SHARED.includes(name) && !(nameOf(file).startsWith(SHOWN) && name.startsWith(SHOWN))).map((name) => `${nameOf(file)} reads ${name}`));
    expect(beyond).toEqual([]);
  });

  it("serves a picture under an address that changes with it, so new code never meets the old one: it is imported from beside the code, not put in public/", () => {
    const folders = readdirSync(PUBLIC, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
    expect(folders).toEqual(LOOKED_UP);
  });

  it("has browsers keep only files whose names change with their content", () => {
    const rules = readFileSync(join(PUBLIC, "_headers"), "utf8").split("\n").filter((line) => line.startsWith("/"));
    expect(rules).not.toHaveLength(0);
    for (const path of rules) expect(path.startsWith(LASTING), path).toBe(true);
  });

  it("keeps each theme to its own folder", () => {
    for (const file of files.filter((f) => layerOf(f) === "themes")) {
      const theme = relative(SRC, file).split(/[\\/]/)[1];
      for (const specifier of importsOf(file)) {
        const target = relative(SRC, resolve(dirname(file), specifier)).split(/[\\/]/);
        if (target[0] === "themes") expect(target[1], relative(SRC, file)).toBe(theme);
      }
    }
  });

  it("names the theme in one place, so that another one is chosen there for all that is shown and heard", () => {
    const naming = sourceFiles(SRC).filter((file) => layerOf(file) !== "themes" && importsOf(file).some((specifier) => /(^|\/)themes\//.test(specifier)));
    expect(naming.map((file) => relative(SRC, file))).toEqual([join("composition", "theme.ts")]);
  });

  it("keeps the browser out of the domain, rules, themes and application", () => {
    const pure = files.filter((file) => ["domain", "rules", "themes", "application"].includes(layerOf(file)));
    for (const file of pure) {
      const text = readFileSync(file, "utf8");
      // The browser's window, not one in a house.
      expect(text, relative(SRC, file)).not.toMatch(/\b(document|localStorage|Math\.random|Date\.now)\b|\bwindow(\??\.\w|\[)|typeof window/);
    }
  });

  it("decides who plays as an admin in one place, so that everything an admin is given comes together or not at all", () => {
    const asking = sourceFiles(SRC).filter((file) => importsOf(file).some((specifier) => /\/(ownComputer|accountAdminAccess)$/.test(specifier)));
    expect(asking.map((file) => relative(SRC, file))).toEqual([join("composition", "adminAccess.ts")]);
  });

  it("creates concrete providers only in the composition root", () => {
    const providers = [
      "DataDrivenHomeRules",
      "EffectRegistry",
      "SimulatedBattle",
      "SimpleEventBus",
      "SeededRandom",
      "CloudGameLibrary",
      "SurelySavedLibrary",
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
      "AccountAdminAccess",
      "WebAudioPlayer",
    ];
    const outside = files.filter((file) => layerOf(file) !== "composition");
    for (const file of outside) {
      const text = readFileSync(file, "utf8");
      for (const provider of providers) expect(text, relative(SRC, file)).not.toContain(`new ${provider}(`);
    }
  });
});
