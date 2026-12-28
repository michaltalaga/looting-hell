import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PART_SHAPES } from "../../../admin/lootingHell/looks/parts.ts";
import { isGrim } from "../../../admin/lootingHell/terrain/grimShapes.ts";
import { PROP_SHAPES } from "../../../admin/lootingHell/terrain/propShapes.ts";
import { CREATURES } from "../../../src/themes/lootingHell/creatures.ts";

const PIPELINE = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../pipeline");

const read = (...path: readonly string[]) => readFileSync(join(PIPELINE, ...path), "utf8");

/** The names in a script's list of what it can make: a table of its builders, or of builders each named as the thing is. */
function shapesIn(script: string): string[] {
  const [, table] = /^SHAPES\b[^=]*= \{\n(.*?)^\}/ms.exec(script) ?? [];
  if (table !== undefined) return [...table.matchAll(/^ {4}"(\w+)":/gm)].map(([, name = ""]) => name);
  const [, builders] = /^SHAPES = \{shape\.__name__: shape for shape in \(([\w, ]+)\)\}/m.exec(script) ?? [];
  return builders?.split(",").map((name) => name.trim()).filter(Boolean) ?? expect.fail("No list of shapes that this test can read");
}

/** The names of all that the scripts of a package can make, whose `__init__.py` lists them as its PARTS. */
function shapesOfPackage(...folder: readonly string[]): string[] {
  const [, parts = ""] = /^PARTS = \(([^)]*)\)/m.exec(read(...folder, "__init__.py")) ?? [];
  return parts.split(",").map((name) => name.trim()).filter(Boolean).flatMap((name) => shapesIn(read(...folder, `${name}.py`)));
}

const offered = (shapes: readonly { readonly id: string }[]) => shapes.map(({ id }) => id).sort();

/** What the editor offers to make, and what the scripts can make, are lists of their own: one that is only offered fails as Generate is pressed, one that is only made is never seen. */
describe("the editor offers just what the pipeline can make", () => {
  it("props, plain and of hell", () => {
    expect(offered(PROP_SHAPES.filter(({ id }) => !isGrim(id)))).toEqual([...shapesIn(read("blender", "props.py")), ...shapesOfPackage("blender", "hell")].sort());
  });

  it("grim props", () => {
    expect(offered(PROP_SHAPES.filter(({ id }) => isGrim(id)))).toEqual([...shapesIn(read("scenery", "shapes.py")), ...shapesOfPackage("scenery", "infernal")].sort());
  });

  it("things held and worn", () => {
    expect(offered(PART_SHAPES)).toEqual(shapesIn(read("blender", "parts.py")).sort());
  });

  it("creatures", () => {
    const [, ids = ""] = /^CREATURES = \(([^)]*)\)/m.exec(read("creatures", "make.py")) ?? [];
    expect(offered(CREATURES)).toEqual([...ids.matchAll(/"(\w+)"/g)].map(([, id]) => id).sort());
  });
});
