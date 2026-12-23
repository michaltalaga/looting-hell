import { Color3, Matrix, Mesh, Vector3, VertexData } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { BakedBody } from "../bakedBody";
import type { FighterPose } from "../fighterCrowd";
import { InstanceBatch } from "../instanceBatch";
import type { PixelCamera } from "./pixelCamera";
import type { PixelFace } from "./pixelFace";
import { FACE_SOCKET, faceOf } from "./pixelFace";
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
  private readonly faces = new WeakMap<BakedBody, { readonly face: PixelFace | null; readonly ink: Color3 }>();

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

  draw(poses: readonly FighterPose[], camera: PixelCamera): void {
    this.batch.begin();
    for (const pose of poses) {
      const { face, ink } = this.faceOf(pose.body);
      if (face) this.look(face, ink, pose, camera);
    }
    this.batch.finish();
  }

  dispose(): void {
    this.batch.mesh.dispose();
  }

  private look(face: PixelFace, ink: Color3, pose: FighterPose, camera: PixelCamera): void {
    const socket = pose.body.sockets.get(FACE_SOCKET);
    if (!socket) return;
    const head = Matrix.FromArray(socket, pose.row * 16).multiply(pose.placement);
    const toward = camera.towardViewer(head.getTranslation());
    const [ahead, side] = [face.ahead, face.side].map((way) => Vector3.TransformNormal(Vector3.FromArray(way), head).normalize()) as [Vector3, Vector3];
    const seen = [-1, 1].map((way) => Vector3.Dot(ahead.add(side.scale(way * TO_ITS_SIDE)).normalize(), toward) > SEEN_FROM) as [boolean, boolean];
    const spots = face.eyes.map((eye) => camera.spotOf(Vector3.TransformCoordinates(Vector3.FromArray(eye), head)));
    const depth = Math.min(...spots.map((spot) => spot.depth));
    const [width, height] = face.size.map((metres) => Math.max(1, Math.round(metres * camera.densityAt(depth)))) as [number, number];
    for (const [index, left] of eyeColumns(spots.map((spot) => spot.x) as [number, number], seen, width).entries()) {
      const spot = spots[index];
      if (left === null || !spot) continue;
      const bottom = Math.round((spots.reduce((sum, each) => sum + each.y, 0) / spots.length) - height / 2);
      this.batch.add(camera.squareAt(left, bottom, depth - BEFORE_FACE, width, height), ink);
    }
  }

  private faceOf(body: BakedBody): { readonly face: PixelFace | null; readonly ink: Color3 } {
    let known = this.faces.get(body);
    if (!known) {
      const face = faceOf(body);
      known = { face, ink: Color3.FromHexString(face?.ink ?? "#000000") };
      this.faces.set(body, known);
    }
    return known;
  }
}

/** The art pixel each eye starts at, or null for one that isn't seen: two eyes keep a pixel of skin between them. */
export function eyeColumns(at: readonly [number, number], seen: readonly [boolean, boolean], width: number): readonly [number | null, number | null] {
  if (!seen[0] || !seen[1]) return [seen[0] ? Math.round(at[0] - width / 2) : null, seen[1] ? Math.round(at[1] - width / 2) : null];
  const apart = Math.max(width + 1, Math.round(Math.abs(at[0] - at[1])));
  const first = Math.round((at[0] + at[1]) / 2 - (apart + width) / 2);
  return at[0] <= at[1] ? [first, first + apart] : [first + apart, first];
}
