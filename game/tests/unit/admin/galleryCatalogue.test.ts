import { describe, expect, it } from "vitest";
import { picturesOfKind, readCatalogue } from "../../../admin/gallery/catalogue.ts";
import type { Catalogue } from "../../../admin/gallery/catalogue.ts";
import { loadCatalogue } from "../../../admin/gallery/loadCatalogue.ts";

const picture = (file: string, kind = "scene") => ({ file, title: `Title of ${file}`, artist: "An artist", made: "1500", kind, source: `https://example.org/${file}`, licence: "Public domain" });
const KINDS = [
  { id: "scene", label: "Scenes" },
  { id: "character", label: "Characters" },
];

function catalogueOf(json: unknown): Catalogue {
  const reading = readCatalogue(json);
  if ("problems" in reading) throw new Error(reading.problems.join("; "));
  return reading.catalogue;
}

function problemsOf(json: unknown): readonly string[] {
  const reading = readCatalogue(json);
  return "problems" in reading ? reading.problems : [];
}

describe("a gallery's catalogue", () => {
  it("reads its kinds and pictures, in order", () => {
    const catalogue = catalogueOf({ kinds: KINDS, pictures: [picture("b.jpg"), picture("a.png", "character")] });
    expect(catalogue.kinds.map((kind) => kind.id)).toEqual(["scene", "character"]);
    expect(catalogue.pictures.map((one) => one.file)).toEqual(["b.jpg", "a.png"]);
  });

  it("shows the pictures of one kind, or all of them", () => {
    const catalogue = catalogueOf({ kinds: KINDS, pictures: [picture("a.jpg"), picture("b.jpg", "character"), picture("c.jpg")] });
    expect(picturesOfKind(catalogue, "scene").map((one) => one.file)).toEqual(["a.jpg", "c.jpg"]);
    expect(picturesOfKind(catalogue, "character").map((one) => one.file)).toEqual(["b.jpg"]);
    expect(picturesOfKind(catalogue, null)).toHaveLength(3);
  });

  it("refuses anything but a list of kinds and a list of pictures", () => {
    for (const json of [null, [], { kinds: KINDS }, { pictures: [] }, "text"]) expect(problemsOf(json)).toHaveLength(1);
  });

  it("refuses kinds and pictures that leave something out", () => {
    const { licence: _licence, ...unlicensed } = picture("a.jpg");
    expect(problemsOf({ kinds: [...KINDS, { id: "x" }], pictures: [unlicensed, { ...picture("b.jpg"), title: "" }] })).toHaveLength(3);
  });

  it("refuses a picture of a kind it doesn't have, one listed twice, and a file name that could reach outside its folder", () => {
    expect(problemsOf({ kinds: KINDS, pictures: [picture("a.jpg", "weapon")] })).toHaveLength(1);
    expect(problemsOf({ kinds: KINDS, pictures: [picture("a.jpg"), picture("a.jpg")] })).toHaveLength(1);
    for (const file of ["../a.jpg", "sub/a.jpg", "A.jpg", "a.gif", ".jpg", "a b.jpg"]) expect(problemsOf({ kinds: KINDS, pictures: [picture(file)] }), file).toHaveLength(1);
  });
});

describe("loading the catalogue", () => {
  const answer = (status: number, body: string) => () => Promise.resolve(new Response(body, { status }));

  it("reads it from the local server", async () => {
    const reading = await loadCatalogue("/api/gallery", answer(200, JSON.stringify({ kinds: KINDS, pictures: [picture("a.jpg")] })));
    expect("catalogue" in reading && reading.catalogue.pictures).toHaveLength(1);
  });

  it("says why it couldn't: the server's answer, a body that isn't JSON, or a catalogue with problems", async () => {
    for (const fetch of [answer(404, "No catalogue.json"), answer(200, "{"), answer(200, "{}")]) expect("problems" in (await loadCatalogue("/api/gallery", fetch))).toBe(true);
  });
});
