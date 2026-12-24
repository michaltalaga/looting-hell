// Takes the pictures of the camp's fighters and buildings that its cards show (npm run bake:pictures): those missing or
// out of date, or with --all every one. They are taken by the game's own studio in a browser, Playwright's or the one
// CHROMIUM_PATH names. A test fails while any is out of date.

import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { createServer } from "vite";
import { fingerprint } from "./madeFrom.ts";
import type { MadeFrom } from "./madeFrom.ts";
import type {} from "./studio.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PUBLIC = join(GAME, "public");
/** The look the camp is drawn in: each has a folder of its own. */
const LOOK = "3d";
const FOLDER = join(GAME, "src", "themes", "lootingHell", "campPictures", LOOK);
const MADE = join(FOLDER, "made.json");
const STUDIO = "/tools/campPictures/studio.html";
const QUALITY = 86;
/** WebGL drawn on the CPU where there is no graphics card. */
const BROWSER_ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

const fileOf = (name: string) => join(FOLDER, `${name}.webp`);
const all = process.argv.includes("--all");
const before = existsSync(MADE) ? (JSON.parse(readFileSync(MADE, "utf8")) as MadeFrom) : {};

const server = await createServer({ root: GAME, configFile: false, logLevel: "warn", server: { host: "127.0.0.1", port: 0 }, optimizeDeps: { entries: [STUDIO.slice(1)] } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env["CHROMIUM_PATH"] || undefined, args: BROWSER_ARGS });
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error));
  await page.goto(new URL(STUDIO, server.resolvedUrls?.local[0]).href);
  await page.waitForFunction(() => window.studio !== undefined);
  const wanted = await page.evaluate(() => window.studio?.pictures ?? []);
  const made: Record<string, string> = {};
  for (const { name, ...ingredients } of wanted) {
    const print = fingerprint(ingredients, PUBLIC);
    if (all || before[name] !== print || !existsSync(fileOf(name))) {
      const picture = await page.evaluate((asked) => window.studio?.take(asked), name);
      if (!picture) throw new Error(`No picture could be taken of ${name}`);
      mkdirSync(dirname(fileOf(name)), { recursive: true });
      await sharp(Buffer.from(picture.slice(picture.indexOf(",") + 1), "base64")).webp({ quality: QUALITY }).toFile(fileOf(name));
      console.log(`Took ${name}`);
    }
    made[name] = print;
  }
  for (const file of globSync("**/*.webp", { cwd: FOLDER })) {
    if (file.replaceAll("\\", "/").replace(/\.webp$/, "") in made) continue;
    rmSync(join(FOLDER, file));
    console.log(`Removed ${file}, which nothing shows any more`);
  }
  writeFileSync(MADE, `${JSON.stringify(made, null, 2)}\n`);
} finally {
  await browser.close();
  await server.close();
}
