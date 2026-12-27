import { CreateBox, FreeCamera, NullEngine, PBRMaterial, PointLight, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { DirectionalLight, Mesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { litForTheViewer } from "../../../../src/presentation/battle/babylon/fighterLight";
import { withCubeTextures } from "../../support/cubeTextures";

let engine: NullEngine;
let scene: Scene;
let camera: FreeCamera;

beforeEach(() => {
  engine = withCubeTextures(new NullEngine());
  scene = new Scene(engine);
  camera = new FreeCamera("camera", new Vector3(0, 2, -5), scene);
});

afterEach(() => engine.dispose());

function boxOf(material: PBRMaterial | StandardMaterial): Mesh {
  const box = CreateBox("box", {}, scene);
  box.material = material;
  return box;
}

const lights = () => scene.lights as DirectionalLight[];
const isLit = (mesh: Mesh) => lights().some((light) => light.isEnabled() && light.canAffectMesh(mesh));

describe("the fighters' own light", () => {
  it("falls on fighters and what they hold, and on nothing else", () => {
    const [body, sword, wall] = [boxOf(new PBRMaterial("skin", scene)), boxOf(new PBRMaterial("steel", scene)), boxOf(new PBRMaterial("stone", scene))];
    const light = litForTheViewer(scene, camera);
    expect(isLit(wall)).toBe(false);
    light.body(body);
    light.held(sword);
    expect([body, sword, wall].map(isLit)).toEqual([true, true, false]);
    expect([body, sword, wall].map(({ material }) => (material as PBRMaterial).reflectionTexture !== null)).toEqual([true, true, false]);
  });

  it("comes from the viewer's side, whichever way they look", () => {
    const light = litForTheViewer(scene, camera);
    light.body(boxOf(new StandardMaterial("cloth", scene)));
    for (const turn of [0, Math.PI / 2, Math.PI]) {
      camera.rotation.y = turn;
      camera.computeWorldMatrix();
      for (const key of lights()) {
        key.computeTransformedInformation();
        expect(Vector3.Dot(key.transformedDirection, camera.getDirection(Vector3.Forward()))).toBeGreaterThan(0);
        expect(key.transformedDirection.y).toBeLessThan(0);
      }
    }
  });

  it("comes at the same place among the lights of whoever is there before the board's lamps and after, as another order would be another shader", () => {
    const light = litForTheViewer(scene, camera);
    const early = boxOf(new PBRMaterial("early", scene));
    light.body(early);
    new PointLight("lamp", Vector3.Zero(), scene);
    const late = boxOf(new PBRMaterial("late", scene));
    light.body(late);
    const order = (mesh: Mesh) => mesh.lightSources.map(({ name }) => name);
    expect(order(late)).toHaveLength(2);
    expect(order(late)).toEqual(order(early));
  });

  it("goes out with the stage", () => {
    litForTheViewer(scene, camera).dispose();
    expect(scene.lights).toHaveLength(0);
  });
});
