import { NullEngine } from "@babylonjs/core";
import { beforeEach, describe, expect, it } from "vitest";
import type { ModelLoader } from "../../../../admin/stage/figure.ts";
import { FigurePictures } from "../../../../admin/stage/figurePictures.ts";
import { FULL } from "./fakeVersions.ts";
import { tinyFigure } from "./tinyModels.ts";

let canvases: number;
let taken: number;
let engines: NullEngine[];
let pictures: FigurePictures;

const load: ModelLoader = (url) => (url === "/figure.glb" ? Promise.resolve(tinyFigure()) : Promise.reject(new Error("no such file")));

beforeEach(() => {
  [canvases, taken, engines] = [0, 0, []];
  const makeCanvas = () => {
    canvases += 1;
    const engine = new NullEngine();
    engines.push(engine);
    return { engine, picture: () => `picture ${++taken}`, copyTo: () => undefined, resize: () => undefined };
  };
  pictures = new FigurePictures(makeCanvas, load, FULL.look);
});

describe("pictures of figures", () => {
  it("are taken one after another in one place, which is put away once no more are asked for", async () => {
    const [first, second] = await Promise.all([pictures.of({ model: "/figure.glb" }), pictures.of({ model: "/figure.glb", show: ["body"] })]);
    expect([first, second]).toEqual(["picture 1", "picture 2"]);
    expect(canvases).toBe(1);
    await expect.poll(() => engines[0]!.isDisposed).toBe(true);
  });

  it("are taken once for each figure, however often it is asked for", async () => {
    expect(await pictures.of({ model: "/figure.glb" })).toBe("picture 1");
    expect(await pictures.of({ model: "/figure.glb" })).toBe("picture 1");
    expect(canvases).toBe(1);
  });

  it("are none of a figure whose model can't be read, and the next is taken all the same", async () => {
    const lost = pictures.of({ model: "/lost.glb" });
    const next = pictures.of({ model: "/figure.glb" });
    expect(await lost).toBeNull();
    expect(await next).toBe("picture 1");
  });

  it("are none where nothing can be drawn", async () => {
    const without = new FigurePictures(
      () => {
        throw new Error("no WebGL");
      },
      load,
      FULL.look,
    );
    expect(await without.of({ model: "/figure.glb" })).toBeNull();
  });
});
