import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readCatalogue } from "../../../admin/gallery/catalogue.ts";
import type { Catalogue } from "../../../admin/gallery/catalogue.ts";
import { CATALOGUE_FILE } from "../../../admin/gallery/server/galleryApi.ts";

const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../concept-art");
/** The trial Michal asked for: a few dozen pictures, never more than a hundred. */
const MOST_PICTURES = 100;
/** Pages that show a work is public domain: a Wikimedia Commons file page, or an object in the Met's open access collection. */
const OPEN_ACCESS_PAGE = /^https:\/\/(?:commons\.wikimedia\.org\/wiki\/File:|www\.metmuseum\.org\/art\/collection\/search\/\d+$)/;

function catalogue(): Catalogue {
  const reading = readCatalogue(JSON.parse(readFileSync(join(FOLDER, CATALOGUE_FILE), "utf8")));
  if ("problems" in reading) throw new Error(reading.problems.join("\n"));
  return reading.catalogue;
}

describe("the concept art", () => {
  it("lists every picture in its folder once, and nothing that isn't there", () => {
    const files = readdirSync(FOLDER).filter((name) => name !== CATALOGUE_FILE && !name.endsWith(".md"));
    expect(catalogue().pictures.map((picture) => picture.file).toSorted()).toEqual(files.toSorted());
  });

  it("holds no more pictures than the trial allows, with some of every kind", () => {
    const { pictures, kinds } = catalogue();
    expect(pictures.length).toBeLessThanOrEqual(MOST_PICTURES);
    for (const kind of kinds) expect(pictures.some((picture) => picture.kind === kind.id), kind.id).toBe(true);
  });

  it("is public domain, each picture with the page that shows it", () => {
    for (const picture of catalogue().pictures) {
      expect(picture.licence, picture.file).toMatch(/^Public domain/);
      expect(picture.source, picture.file).toMatch(OPEN_ACCESS_PAGE);
    }
  });
});
