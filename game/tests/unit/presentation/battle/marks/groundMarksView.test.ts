import type { Mesh, StandardMaterial } from "@babylonjs/core";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NOTHING_LIT } from "../../../../../src/application/battle/tactics/tacticalHighlights";
import { glowingMarks } from "../../../../../src/presentation/battle/babylon/glowingMarks";
import type { MarkPaint } from "../../../../../src/presentation/battle/babylon/groundMarksView";
import { GroundMarksView } from "../../../../../src/presentation/battle/babylon/groundMarksView";
import { flatMarks } from "../../../../../src/presentation/battle/babylon/pixel/flatMarks";
import { PixelLight } from "../../../../../src/presentation/battle/babylon/pixel/pixelLight";
import { PixelMaterials } from "../../../../../src/presentation/battle/babylon/pixel/pixelMaterials";
import { GROUND_MARKS } from "../../../../../src/presentation/battle/marks/groundMarks";
import { GROUND_IN_VIEW, StoreysInView } from "../../../../../src/presentation/battle/storeysInView";

let engine: NullEngine;
let scene: Scene;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
});

const HERE = { x: 5, z: 5 };
const shownIn = (view: GroundMarksView) => view.drawn.filter((mesh) => mesh.isEnabled()).map(({ name }) => name);

describe("marks on ground without cells, as they are drawn", () => {
  const paints: readonly (readonly [string, () => MarkPaint])[] = [["in 3D", () => glowingMarks(scene)], ["in pixel art", () => flatMarks(new PixelMaterials(scene, new PixelLight(Vector3.Up())))]];
  it.each(paints)("show what is lit and go with it, %s", (_look, paint) => {
    const view = new GroundMarksView(scene, paint());
    expect(shownIn(view)).toEqual([]);
    view.draw({ ...NOTHING_LIT, walks: [HERE], targets: [{ x: 9, z: 9 }] }, GROUND_IN_VIEW);
    expect(shownIn(view)).toEqual(["walks", "targets"]);
    expect(view.drawn.every(({ isPickable, material }) => !isPickable && material !== null)).toBe(true);
    view.draw(NOTHING_LIT, GROUND_IN_VIEW);
    expect(shownIn(view)).toEqual([]);
    view.dispose();
    expect(scene.meshes).toEqual([]);
  });

  it("are left alone while what they mark stays the same, and made anew for another storey", () => {
    const view = new GroundMarksView(scene, glowingMarks(scene));
    const walks = view.drawn.find(({ name }) => name === "walks") as Mesh;
    const made = vi.spyOn(walks, "setVerticesData");
    const lit = { ...NOTHING_LIT, walks: [HERE] };
    view.draw(lit, GROUND_IN_VIEW);
    const once = made.mock.calls.length;
    view.draw({ ...lit, walks: [{ ...HERE }] }, GROUND_IN_VIEW);
    expect(made.mock.calls).toHaveLength(once);
    view.draw(lit, new StoreysInView());
    expect(made.mock.calls.length).toBeGreaterThan(once);
  });

  it("shine by themselves, whatever the light, each in its own colour", () => {
    const paint = glowingMarks(scene);
    for (const { name, style } of GROUND_MARKS) {
      const material = paint(name, style) as StandardMaterial;
      expect([material.disableLighting, material.emissiveColor.toHexString().toLowerCase()]).toEqual([true, style.colour.toLowerCase()]);
    }
  });
});
