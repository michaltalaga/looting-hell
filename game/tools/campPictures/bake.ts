// Takes the portraits in a battle's list of fighters with the icons of weapons on them, and, for the looks that have those
// made ahead, the pictures of fighters and relics that the camp's cards show (npm run bake:pictures): those missing or out of date, or with --all every one. They are taken by the game's
// own studio in a browser, Playwright's or the one CHROMIUM_PATH names. A test fails while any is out of date.

import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import type { Page } from "@playwright/test";
import sharp from "sharp";
import type { WebpOptions } from "sharp";
import { createServer } from "vite";
import { fingerprint } from "./madeFrom.ts";
import type { MadeFrom } from "./madeFrom.ts";
import type { PictureKind } from "./studio.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PUBLIC = join(GAME, "public");
/** Where the pictures of each kind are kept: the camp's, which only ordinary 3D has made ahead, and the portraits and icons of all looks together. */
const FOLDERS: Readonly<Record<PictureKind, string>> = {
  camp: join(GAME, "src", "themes", "lootingHell", "campPictures", "3d"),
  portraits: join(GAME, "src", "themes", "lootingHell", "portraits"),
  weaponIcons: join(GAME, "src", "themes", "lootingHell", "weaponIcons"),
};
const STUDIO = "/tools/campPictures/studio.html";
/** How the pictures of each kind are packed: an icon keeps every point as it is, as it has few. */
const PACKED: Readonly<Record<PictureKind, WebpOptions>> = { camp: { quality: 86 }, portraits: { quality: 86 }, weaponIcons: { lossless: true } };
/** WebGL drawn on the CPU where there is no graphics card. */
const BROWSER_ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

const all = process.argv.includes("--all");

const server = await createServer({ root: GAME, configFile: false, logLevel: "warn", server: { host: "127.0.0.1", port: 0, watch: null }, optimizeDeps: { entries: [STUDIO.slice(1)] } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env["CHROMIUM_PATH"] || undefined, args: BROWSER_ARGS });
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error));
  await page.goto(new URL(STUDIO, server.resolvedUrls?.local[0]).href);
  await page.waitForFunction(() => window.studio !== undefined);
  for (const kind of Object.keys(FOLDERS) as PictureKind[]) await bake(page, kind);
} finally {
  await browser.close();
  await server.close();
}

/** Takes the pictures of one kind, and removes those nothing shows any more. */
async function bake(page: Page, kind: PictureKind): Promise<void> {
  const folder = FOLDERS[kind];
  const list = join(folder, "made.json");
  const fileOf = (name: string) => join(folder, `${name}.webp`);
  const before = existsSync(list) ? (JSON.parse(readFileSync(list, "utf8")) as MadeFrom) : {};
  const wanted = await page.evaluate((asked) => window.studio?.pictures[asked] ?? [], kind);
  const made: Record<string, string> = {};
  for (const { name, ...ingredients } of wanted) {
    const print = fingerprint(ingredients, PUBLIC);
    if (all || before[name] !== print || !existsSync(fileOf(name))) {
      const picture = await page.evaluate(([askedKind, askedName]) => window.studio?.take(askedKind, askedName), [kind, name] as const);
      if (!picture) throw new Error(`No picture could be taken of ${name}`);
      mkdirSync(dirname(fileOf(name)), { recursive: true });
      await sharp(Buffer.from(picture.slice(picture.indexOf(",") + 1), "base64")).webp(PACKED[kind]).toFile(fileOf(name));
      console.log(`Took ${name}`);
    }
    made[name] = print;
  }
  for (const file of globSync("**/*.webp", { cwd: folder })) {
    if (file.replaceAll("\\", "/").replace(/\.webp$/, "") in made) continue;
    rmSync(join(folder, file));
    console.log(`Removed ${file}, which nothing shows any more`);
  }
  writeFileSync(list, `${JSON.stringify(made, null, 2)}\n`);
}
