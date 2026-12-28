import type { Scene } from "@babylonjs/core";
import { Color3, Mesh, VertexData } from "@babylonjs/core";
import { spotIn, wayIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import { InstanceBatch } from "../instanceBatch";
import type { PixelCamera } from "./pixelCamera";
import type { PlacedFace } from "./pixelFace";
import type { PixelMaterials } from "./pixelMaterials";
import { alphaOf, INKED_VERTEX, KIND } from "./pixelShaders";

/** An eye looks this much to its own side, and is drawn while it looks at least this much at the viewer. */
const TO_ITS_SIDE = 0.55;
const SEEN_FROM = 0.3;
/** An eye counts as this much nearer than it is, in metres, so the cheek and the brow never cover it; one with a white by less, as that would show through the side of a hood; and each part of it as this much nearer than the one before. */
const BEFORE_FACE = 0.1;
const WHITE_BEFORE_FACE = 0.07;
const BEFORE_LAST = 0.002;
/** From how many art pixels wide and high on an eye shows its white, and what share of it the iris then takes. */
const WHITE_FROM = { width: 3, height: 2 } as const;
const IRIS = 0.45;
/** An eye with a white looks narrower from the side, down to this share of its width, so that it stays on the face. */
const LEAST_SEEN = 0.4;
/** From how many art pixels wide and high on an eye is round below, and from how many across an iris has a colour round its pupil. */
const ROUND_FROM = { width: 6, height: 4 } as const;
const COLOUR_FROM = 3;

/**
 * Fighters' eyes. At this size an eye painted on the model would blink in and out as the head moves, so each is
 * a square of whole art pixels put where the eye is, with at least a pixel of skin between the two. Seen from near,
 * where a dark square would look like a hole, it has a white, an iris and a lid, and from nearer still a pupil.
 */
export class PixelEyes {
  private readonly batch: InstanceBatch;
  private readonly colours = new Map<string, Color3>();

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
    const [ahead, side] = [face.ahead, face.side].map((way) => wayIn(Vector3.FromArray(way), head).normalize()) as [Vector3, Vector3];
    const seen = [-1, 1].map((way, eye) => !lost.includes(eye) && Vector3.Dot(ahead.add(side.scale(way * TO_ITS_SIDE)).normalize(), toward) > SEEN_FROM) as [boolean, boolean];
    const spots = face.eyes.map((eye) => camera.spotOf(spotIn(Vector3.FromArray(eye), head)));
    const depth = Math.min(...spots.map((spot) => spot.depth));
    const [wide, high] = face.size;
    const [width, height] = [wide * (face.white === undefined ? 1 : shareSeen(side, toward)), high].map((metres) => Math.max(1, Math.round(metres * camera.densityAt(depth)))) as [number, number];
    for (const [index, left] of eyeColumns(spots.map((spot) => spot.x) as [number, number], seen, width).entries()) {
      const spot = spots[index];
      if (left === null || !spot) continue;
      const bottom = Math.round((spots.reduce((sum, each) => sum + each.y, 0) / spots.length) - height / 2);
      for (const [order, { x, y, across, high, of }] of eyeParts(width, height, face.white !== undefined).entries()) {
        const nearer = face.white === undefined ? BEFORE_FACE : WHITE_BEFORE_FACE + order * BEFORE_LAST;
        this.batch.add(camera.squareAt(left + x, bottom + y, depth - nearer, across, high), this.colourOf(face[of] ?? face.ink));
      }
    }
  }

  private colourOf(hex: string): Color3 {
    let colour = this.colours.get(hex);
    if (!colour) {
      colour = Color3.FromHexString(hex);
      this.colours.set(hex, colour);
    }
    return colour;
  }
}

/** What share of their width eyes show that lie side by side this way, to a viewer that way from them. */
export const shareSeen = (side: Vector3, toward: Vector3): number => Math.max(LEAST_SEEN, Math.sqrt(1 - Vector3.Dot(side, toward) ** 2));

/** A part of an eye, in whole art pixels from its lower left corner, and which of the face's colours it has. */
export interface EyePart {
  readonly x: number;
  readonly y: number;
  readonly across: number;
  readonly high: number;
  readonly of: "ink" | "white" | "iris";
}

/** What an eye this large is drawn as, each part over those before it: dark all over from afar; from near its white, with a lid along the top and the iris hanging from it. */
export function eyeParts(width: number, height: number, hasWhite: boolean): readonly EyePart[] {
  const whole = { x: 0, y: 0, across: width, high: height };
  if (!hasWhite || width < WHITE_FROM.width || height < WHITE_FROM.height) return [{ ...whole, of: "ink" }];
  const lid = Math.max(1, Math.round(height / 6));
  // As even or odd as the eye, so that it sits in the middle.
  const odd = width % 2;
  const iris = Math.max(1 - odd, Math.round((width * IRIS - odd) / 2)) * 2 + odd;
  const looking = { x: (width - iris) / 2, y: 0, across: iris, high: height - lid };
  const isRound = width >= ROUND_FROM.width && height >= ROUND_FROM.height;
  return [
    ...(isRound ? [{ ...whole, y: 1, high: height - 1, of: "white" }, { ...whole, x: 1, across: width - 2, high: 1, of: "white" }] as const : [{ ...whole, of: "white" }] as const),
    { ...whole, y: height - lid, high: lid, of: "ink" },
    { ...looking, of: iris >= COLOUR_FROM ? "iris" : "ink" },
    ...(iris >= COLOUR_FROM ? [{ x: looking.x + 1, y: 1, across: iris - 2, high: looking.high - 1, of: "ink" }] as const : []),
  ];
}

/** The art pixel each eye starts at, or null for one that isn't seen: two eyes keep a pixel of skin between them. */
export function eyeColumns(at: readonly [number, number], seen: readonly [boolean, boolean], width: number): readonly [number | null, number | null] {
  if (!seen[0] || !seen[1]) return [seen[0] ? Math.round(at[0] - width / 2) : null, seen[1] ? Math.round(at[1] - width / 2) : null];
  const apart = Math.max(width + 1, Math.round(Math.abs(at[0] - at[1])));
  const first = Math.round((at[0] + at[1]) / 2 - (apart + width) / 2);
  return at[0] <= at[1] ? [first, first + apart] : [first + apart, first];
}
