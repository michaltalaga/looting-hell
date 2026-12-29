import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const GAME = resolve(import.meta.dirname, "../../..");
/** What a style may ask for: one of the game's own, with the system's where none is set, or whatever is round it. */
const OWN = /^(?:var\(--cursor(?:-lit|-hand|-strike|-shoot)?, [a-z-]+\)(?: !important)?|inherit)$/;

const read = (file: string) => readFileSync(resolve(GAME, file), "utf8");
const files = (pattern: string) => globSync(pattern, { cwd: GAME }).map((file) => file.replaceAll("\\", "/"));

describe("the game's cursor", () => {
  it("is asked for by every style, never one of the system's", () => {
    const asked = files("src/**/*.css").flatMap((file) => [...read(file).matchAll(/(?<![-\w])cursor\s*:\s*([^;}]+)/g)].map(([, value = ""]) => ({ file, value: value.trim() })));

    expect(asked.length).toBeGreaterThan(20);
    expect(asked.filter(({ value }) => !OWN.test(value))).toEqual([]);
  });

  it("is given to every page of the game", () => {
    const pages = files("*.html").map((page) => /<script[^>]+src="\/?([^"]+)"/.exec(read(page))?.[1] ?? page);

    expect(pages.length).toBeGreaterThan(3);
    expect(pages.filter((script) => !read(script).includes("composeCursor(document,"))).toEqual([]);
  });
});
