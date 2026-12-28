import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Every TypeScript file in a folder, however deep. */
export function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".ts")).map((file) => join(folder, file)).sort();
}

const FROM = /(?:import|export)[^"']*?from\s+["']([^"']+)["']/g;
const FOR_ITS_EFFECT = /import\s+["']([^"']+)["']/g;
/** What is loaded only once it is needed. */
const LATER = /import\(\s*["']([^"']+)["']\s*\)/g;

/** What a file needs as it runs, as it names it: types are gone by then. */
export const neededBy = (file: string): string[] => [...readFileSync(file, "utf8").matchAll(/^(?:import|export)(?! type\b)[^"';]*?from\s+["']([^"']+)["']/gm)].map(([, specifier = ""]) => specifier);

/** What a file imports, in whatever way, as it names it. */
export function importsOf(file: string): string[] {
  const text = readFileSync(file, "utf8");
  return [FROM, FOR_ITS_EFFECT, LATER].flatMap((way) => [...text.matchAll(way)].map(([, specifier = ""]) => specifier));
}
