import { Color3, Mesh, Vector3, VertexData } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { InstanceBatch } from "../instanceBatch";
import type { PixelCamera } from "./pixelCamera";
import type { PixelFace, PlacedFace } from "./pixelFace";
import type { PixelMaterials } from "./pixelMaterials";
import { alphaOf, INKED_VERTEX, KIND } from "./pixelShaders";

/** An eye looks this much to its own side, and is drawn while it looks at least this much at the viewer. */
const TO_ITS_SIDE = 0.55;
const SEEN_FROM = 0.3;
/** An eye counts as this much nearer than it is, in metres, so the cheek and the brow never cover it. */
const BEFORE_FACE = 0.1;

/**
 * Fighters' eyes. At this size an eye painted on the model would blink in and out as the head moves, so each is
 * a square of whole art pixels put where the eye is, with at least a pixel of skin between the two.
 */
export class PixelEyes {
  private readonly batch: InstanceBatch;
  private readonly inks = new WeakMap<PixelFace, Color3>();

  constructor(scene: Scene, materials: PixelMaterials) {
    const mesh = new Mesh("eyes", scene);
    const data = new VertexData();
    data.positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
    data.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
    data.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    data.indices = [0, 1, 2, 0, 2, 3];
    data.applyToMesh(mesh);
    mesh.material = materials.keep("eyes", { vertexSource: INKED_VERTEX, fragmentSource: `varying vec3 vInk; void main() { gl_FragColor = vec4(vInk, ${alphaOf(KIND.figure)}); }` });
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.batch = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  get drawn(): readonly Mesh[] {
    return [this.batch.mesh];
  }

  draw(faces: readonly PlacedFace[], camera: PixelCamera): void {
    this.batch.begin();
    for (const face of faces) this.look(face, camera);
    this.batch.finish();
  }

  dispose(): void {
    this.batch.mesh.dispose();
  }

  private look({ face, head, lost }: PlacedFace, camera: PixelCamera): void {
    const toward = camera.towardViewer(head.getTranslation());
    const [ahead, side] = [face.ahead, face.side].map((way) => Vector3.TransformNormal(Vector3.FromArray(way), head).normalize()) as [Vector3, Vector3];
    const seen = [-1, 1].map((way, eye) => !lost.includes(eye) && Vector3.Dot(ahead.add(side.scale(way * TO_ITS_SIDE)).normalize(), toward) > SEEN_FROM) as [boolean, boolean];
    const spots = face.eyes.map((eye) => camera.spotOf(Vector3.TransformCoordinates(Vector3.FromArray(eye), head)));
    const depth = Math.min(...spots.map((spot) => spot.depth));
    const [width, height] = face.size.map((metres) => Math.max(1, Math.round(metres * camera.densityAt(depth)))) as [number, number];
    for (const [index, left] of eyeColumns(spots.map((spot) => spot.x) as [number, number], seen, width).entries()) {
      const spot = spots[index];
      if (left === null || !spot) continue;
      const bottom = Math.round((spots.reduce((sum, each) => sum + each.y, 0) / spots.length) - height / 2);
      this.batch.add(camera.squareAt(left, bottom, depth - BEFORE_FACE, width, height), this.inkOf(face));
    }
  }

  private inkOf(face: PixelFace): Color3 {
    let ink = this.inks.get(face);
    if (!ink) {
      ink = Color3.FromHexString(face.ink);
      this.inks.set(face, ink);
    }
    return ink;
  }
}

/** The art pixel each eye starts at, or null for one that isn't seen: two eyes keep a pixel of skin between them. */
export function eyeColumns(at: readonly [number, number], seen: readonly [boolean, boolean], width: number): readonly [number | null, number | null] {
  if (!seen[0] || !seen[1]) return [seen[0] ? Math.round(at[0] - width / 2) : null, seen[1] ? Math.round(at[1] - width / 2) : null];
  const apart = Math.max(width + 1, Math.round(Math.abs(at[0] - at[1])));
  const first = Math.round((at[0] + at[1]) / 2 - (apart + width) / 2);
  return at[0] <= at[1] ? [first, first + apart] : [first + apart, first];
}
