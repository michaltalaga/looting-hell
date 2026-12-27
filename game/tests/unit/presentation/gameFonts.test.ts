import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const GAME = resolve(import.meta.dirname, "../../..");
/** The one file that names fonts, and says what each is for. */
const FONTS = "src/presentation/dom/fonts/fonts.css";

const read = (file: string) => readFileSync(resolve(GAME, file), "utf8");
const filesOf = (pattern: string) => globSync(pattern, { cwd: GAME }).map((file) => file.replaceAll("\\", "/")).filter((file) => file !== FONTS);
/** What every style on a file's page says of fonts, each with the file it stands in. */
const saidOfFonts = (file: string) => [...read(file).matchAll(/[\s{;]font(?:-family)?\s*:\s*([^;}]+)/g)].map(([, value = ""]) => ({ file, value: value.trim() }));

describe("the game's fonts", () => {
  const variables = [...read(FONTS).matchAll(/^\s*(--[a-z0-9-]+):/gm)].map(([, name = ""]) => name);

  it("are asked for by what they are for, never by a name", () => {
    const styles = filesOf("src/**/*.css");
    const asked = [...styles, ...filesOf("*.html")].flatMap(saidOfFonts);
    const isAsked = (value: string) => value === "inherit" || variables.some((name) => value.endsWith(`var(${name})`));

    expect(variables.length).toBeGreaterThan(0);
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.filter(({ value }) => !isAsked(value))).toEqual([]);
    expect(styles.filter((file) => read(file).includes("@font-face"))).toEqual([]);
  });

  it("cut into pixels are shown only where each of those is one or more whole ones of the page", () => {
    const shown = filesOf("src/**/*.css").flatMap(saidOfFonts).filter(({ value }) => value.includes("--pixel-quill"));
    const isWhole = (value: string) => {
      const [, size, pixels] = /^(\d+)px\/\d+px var\(--pixel-quill-(\d+)\)$/.exec(value) ?? [];
      return Number(size) % Number(pixels) === 0;
    };

    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter(({ value }) => !isWhole(value))).toEqual([]);
  });

  it("come with the game, from nobody else's server", () => {
    const files = [FONTS, ...filesOf("src/**/*.{css,ts}"), ...filesOf("*.html")];
    expect(files.filter((file) => /fonts\.(googleapis|gstatic)\.com/.test(read(file)))).toEqual([]);
  });

  it("each come with a licence", () => {
    const families = new Set([...read(FONTS).matchAll(/font-family: "([^"]+)"/g)].map(([, name = ""]) => name));
    const licences = globSync("src/presentation/dom/fonts/*-licence.txt", { cwd: GAME }).map(read).join("\n");
    // What is cut from another font goes by that one's licence, under a name of its own.
    expect([...families].filter((family) => !family.startsWith("Quill in pixels") && !licences.includes(family))).toEqual([]);
  });
});
