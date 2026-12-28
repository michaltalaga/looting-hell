import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const GAME = resolve(import.meta.dirname, "../../..");
/** The ways to have the browser show words on a sheet of its own: a `title` among an element's attributes, set on it, or drawn into an SVG. */
const BROWSERS_OWN = [/\battrs:\s*\{(?:(?:[^{}]|\{[^{}]*\})*,)?\s*title\s*[:,}]/, /setAttribute\(\s*["']title["']/, /(?<!\bthis|\bdocument)\.title\s*=(?!=)/, /createElementNS\([^)]*["']title["']/];

const read = (file: string) => readFileSync(resolve(GAME, file), "utf8");
const files = (pattern: string) => globSync(pattern, { cwd: GAME }).map((file) => file.replaceAll("\\", "/"));
/** The script each page of a folder starts with, from the game's folder. */
const scriptsOf = (folder: string) => files(`${folder}*.html`).map((page) => `${/<script[^>]+src="\.?\/?([^"]+)"/.exec(read(page))?.[1] ?? page}`).map((script) => (script.startsWith(folder) ? script : folder + script));

describe("what shows when the mouse is on something", () => {
  it("is the game's or the editor's own sheet (`setTip`), never the browser's", () => {
    const code = ["src/**/*.ts", "admin/**/*.ts"].flatMap(files);

    expect(code.length).toBeGreaterThan(500);
    expect(code.filter((file) => BROWSERS_OWN.some((way) => way.test(read(file))))).toEqual([]);
  });

  it("is shown on every page of the game", () => {
    const pages = scriptsOf("");
    expect(pages.length).toBeGreaterThan(3);
    expect(read("src/page.ts")).toContain("new Tooltip(document,");
    expect(pages.filter((script) => !read(script).includes("openPage()"))).toEqual([]);
  });

  it("is shown on every page of the editor", () => {
    const pages = scriptsOf("admin/");
    expect(pages.length).toBeGreaterThan(2);
    expect(pages.filter((script) => !read(script).includes("new Tooltip(document,"))).toEqual([]);
  });
});
