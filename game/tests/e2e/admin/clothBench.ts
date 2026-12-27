import { Camera, Color4, Engine, FreeCamera, Scene, Vector3 } from "@babylonjs/core";
import type { Mesh } from "@babylonjs/core";
import { openModel } from "../../../src/presentation/battle/babylon/modelFile";
import { PixelLight } from "../../../src/presentation/battle/babylon/pixel/pixelLight";
import { PixelMaterials } from "../../../src/presentation/battle/babylon/pixel/pixelMaterials";
import { PixelSurfaces } from "../../../src/presentation/battle/babylon/pixel/pixelSurfaces";
import { WIND, WIND_WIDE } from "../../../src/presentation/battle/babylon/wind/looseCloth";
import { WIND_GLSL } from "../../../src/presentation/battle/babylon/wind/windShader";

/** Runs in the browser: works out by the game's own shader where the wind takes the corners of a cloth, and draws a building with some in pixel art, for `wind.spec.ts`. */

/** A corner of a cloth: where it is with no wind, on its model's axes in metres, and what it carries for the wind (`WIND`). */
export interface ClothCorner {
  readonly at: readonly [number, number, number];
  readonly wind: readonly [number, number, number, number];
}

const PLACE_WIDE = 3;
/** Any picture's shader will do, as only the corners are asked for. */
const UNSEEN = `#version 300 es
void main() {}`;
const CORNERS = `#version 300 es
#define attribute in
in vec3 position;
uniform float seconds;
out vec3 blown;
${WIND_GLSL}
void main() {
  vec3 facing = vec3(0.0, 1.0, 0.0);
  blown = position;
  blow(blown, facing, ${WIND}, vec2(0.0), seconds);
}`;

/** For each of these moments, where each corner is. */
export function blownCorners(corners: readonly ClothCorner[], moments: readonly number[]): readonly (readonly [number, number, number])[][] {
  const gl = new OffscreenCanvas(1, 1).getContext("webgl2")!;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, UNSEEN]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "");
    gl.attachShader(program, shader);
  }
  gl.transformFeedbackVaryings(program, ["blown"], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  gl.useProgram(program);
  for (const [name, wide, values] of [["position", PLACE_WIDE, corners.flatMap(({ at }) => at)], [WIND, WIND_WIDE, corners.flatMap(({ wind }) => wind)]] as const) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, wide, gl.FLOAT, false, 0, 0);
  }
  const places = new Float32Array(corners.length * PLACE_WIDE);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer());
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, places.byteLength, gl.STREAM_READ);
  gl.enable(gl.RASTERIZER_DISCARD);
  return moments.map((seconds) => {
    gl.uniform1f(gl.getUniformLocation(program, "seconds"), seconds);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, corners.length);
    gl.endTransformFeedback();
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, places);
    return corners.map((_, corner) => [places[corner * PLACE_WIDE]!, places[corner * PLACE_WIDE + 1]!, places[corner * PLACE_WIDE + 2]!] as const);
  });
}

/** The camp's building looked at, and how large its picture is, in points. */
const TOWER = "/models/camp/bell-of-alarms-1.glb";
const SIZE = 256;
/** Room round it in the picture, in metres, and how far below its loose cloth nothing may move any more. */
const ROUND = 0.5;

/** How many points of a bell tower's picture in pixel art change from one moment to another: where its flag and banner are, and below them. */
export async function changedInPixelArt(moments: readonly [number, number]): Promise<{ readonly cloth: number; readonly below: number }> {
  const canvas = document.body.appendChild(document.createElement("canvas"));
  [canvas.width, canvas.height] = [SIZE, SIZE];
  const engine = new Engine(canvas, false, { preserveDrawingBuffer: true });
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0, 0, 0, 1);
  const light = new PixelLight(new Vector3(-1, 1, -1));
  const materials = new PixelMaterials(scene, light);
  (await openModel(new Uint8Array(await (await fetch(TOWER)).arrayBuffer()), scene)).addAllToScene();
  const tower = scene.meshes.find((mesh) => mesh.isVerticesDataPresent(WIND)) as Mesh;
  new PixelSurfaces(materials).dress(tower, "building");
  const { minimumWorld: low, maximumWorld: high } = tower.getBoundingInfo().boundingBox;
  const [middle, half] = [low.add(high).scale(0.5), (high.y - low.y) / 2 + ROUND];
  const camera = new FreeCamera("viewer", middle.add(new Vector3(-half, 0, -2 * half)), scene);
  camera.setTarget(middle);
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  [camera.orthoLeft, camera.orthoRight, camera.orthoBottom, camera.orthoTop] = [-half, half, -half, half];

  const [places, wind] = [tower.getVerticesData("position")!, tower.getVerticesData(WIND)!];
  const lowest = Math.min(...Array.from({ length: places.length / PLACE_WIDE }, (_, corner) => (wind[corner * WIND_WIDE + 2] === 0 ? Infinity : places[corner * PLACE_WIDE + 1]!)));
  const pictureAt = async (seconds: number): Promise<Uint8Array> => {
    light.time = seconds;
    materials.update();
    await scene.whenReadyAsync();
    scene.render();
    return (await engine.readPixels(0, 0, SIZE, SIZE)) as Uint8Array;
  };
  const [before, after] = [await pictureAt(moments[0]), await pictureAt(moments[1])];
  // Rows are read from the lowest up.
  const edge = Math.floor(((lowest - ROUND - middle.y + half) / (2 * half)) * SIZE);
  const changed = [0, 0] as [number, number];
  before.forEach((shade, at) => {
    if (shade !== after[at]) changed[Math.floor(at / 4 / SIZE) < edge ? 1 : 0] += 1;
  });
  engine.dispose();
  return { cloth: changed[0], below: changed[1] };
}
