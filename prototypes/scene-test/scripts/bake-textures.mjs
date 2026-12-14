// Build step: generates the procedural surface textures (cobbles, stone,
// plaster, wood) once, as PNG files, so the browser only downloads them.
//
// The generators are TypeScript in src/bake/; Vite's module runner executes
// them here in Node. The bake is skipped when its sources haven't changed.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { encodePng } from "./png.mjs";

/** Bump when the output format changes. */
const BAKE_VERSION = 1;
const MANIFEST_FILE = "textures.json";
const TEXTURE_DIR = "textures";
const RGB = 3;

const projectRoot = join(import.meta.dirname, "..");

/** Everything the generated pixels depend on. */
function sourceFiles() {
  const bakeDir = join(projectRoot, "src", "bake");
  return [
    ...readdirSync(bakeDir).map((f) => join(bakeDir, f)),
    join(projectRoot, "src", "noise.ts"),
    join(projectRoot, "src", "surfaceFiles.ts"),
    join(import.meta.dirname, "bake-textures.mjs"),
    join(import.meta.dirname, "png.mjs"),
  ].sort();
}

function sourceHash() {
  const hash = createHash("sha256").update(String(BAKE_VERSION));
  for (const file of sourceFiles()) hash.update(readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
  return hash.digest("hex").slice(0, 16);
}

/** True when the manifest was written from the same sources and all its files exist. */
function isUpToDate(outDir, hash) {
  try {
    const manifest = JSON.parse(readFileSync(join(outDir, MANIFEST_FILE), "utf8"));
    return manifest.sourceHash === hash && manifest.files.every((f) => existsSync(join(outDir, TEXTURE_DIR, f)));
  } catch {
    return false;
  }
}

/** Loads a TypeScript module from src/ through Vite's module runner. */
async function importSource(...path) {
  const { runnerImport } = await import("vite");
  const id = join(projectRoot, "src", ...path).replace(/\\/g, "/");
  return (await runnerImport(id, { root: projectRoot, logLevel: "error" })).module;
}

/**
 * Bakes every surface into outDir/textures/*.png plus outDir/textures.json.
 * @param {string} outDir
 * @param {{ force?: boolean, log?: (msg: string) => void }} [options]
 */
export async function bakeTextures(outDir, { force = false, log = console.log } = {}) {
  const hash = sourceHash();
  if (!force && isUpToDate(outDir, hash)) return;

  const started = performance.now();
  const { SURFACE_NAMES, SHIPPED_MAPS, surfaceFile } = await importSource("surfaceFiles.ts");
  const { bakeSurface } = await importSource("bake", "surfaceCatalogue.ts");
  mkdirSync(join(outDir, TEXTURE_DIR), { recursive: true });
  const files = [];
  let bytes = 0;
  let generateMs = 0;
  for (const name of SURFACE_NAMES) {
    const t0 = performance.now();
    const maps = bakeSurface(name);
    generateMs += performance.now() - t0;
    for (const map of SHIPPED_MAPS) {
      const file = surfaceFile(name, map);
      const png = encodePng(maps.size, maps.size, RGB, maps[map]);
      writeFileSync(join(outDir, TEXTURE_DIR, file), png);
      files.push(file);
      bytes += png.length;
    }
  }
  writeFileSync(join(outDir, MANIFEST_FILE), JSON.stringify({ version: BAKE_VERSION, sourceHash: hash, files }, null, 2));

  const mb = (bytes / 1024 / 1024).toFixed(1);
  const total = (performance.now() - started).toFixed(0);
  log(`[bake] textures: ${SURFACE_NAMES.length} surfaces, ${mb} MB of PNG, generated in ${generateMs.toFixed(0)} ms, ${total} ms total`);
}

// `node scripts/bake-textures.mjs [outDir]` forces a rebake.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const outDir = process.argv[2] ?? join(projectRoot, "public", "baked");
  await bakeTextures(outDir, { force: true });
}
