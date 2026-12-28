import type { Skeleton, TransformNode } from "@babylonjs/core";
import { Matrix } from "../../../space/matrix";
import type { FighterFigure } from "../../fighterFigure";
import type { BakedBody } from "../bakedBody";
import type { FighterPose } from "../fighterCrowd";

/** The bone a pixel fighter's face is measured from. */
const FACE_SOCKET = "socket_head";
const FLOATS_PER_MATRIX = 16;

type Triple = readonly [number, number, number];

/** Where a pixel fighter's eyes are, measured from its head's socket, in metres, kept in the model beside that bone. */
export interface PixelFace {
  readonly eyes: readonly [Triple, Triple];
  /** The way the face looks, and the way from its first eye to its second. */
  readonly ahead: Triple;
  readonly side: Triple;
  /** An eye's width and height, in metres. */
  readonly size: readonly [number, number];
  /** The eyes' colour, and, seen from near, that of their whites and of the ring round their pupils, for those that have any. */
  readonly ink: string;
  readonly white?: string;
  readonly iris?: string;
}

/** A face as a figure holds its head now. */
export interface PlacedFace {
  readonly face: PixelFace;
  /** Where the bone is that the face is measured from. */
  readonly head: Matrix;
  /** Which of its eyes are gone. */
  readonly lost: readonly number[];
}

/** Of a figure's look, what a face depends on. */
type EyesOf = Pick<FighterFigure, "lostEyes">;

/** What each body's model says of its face, looked up once. */
const faces = new WeakMap<BakedBody, PixelFace | null>();

/** The face on the bones of a figure that stands by itself; null for one whose model says nothing of it. */
export function faceOn(skeleton: Skeleton, { lostEyes = [] }: EyesOf = {}): PlacedFace | null {
  const socket = socketOf(skeleton);
  const face = socket && faceAt(socket);
  return face ? { face, head: Matrix.of(socket.computeWorldMatrix(true).clone()), lost: lostEyes } : null;
}

/** The face of a fighter drawn from a baked body; null for one whose model says nothing of it: a plain body keeps the eyes it was made with. */
export function faceInPose({ figure: { lostEyes = [] }, body, row, placement }: Pick<FighterPose, "figure" | "body" | "row" | "placement">): PlacedFace | null {
  let face = faces.get(body);
  if (face === undefined) {
    const socket = socketOf(body.skeleton);
    face = socket && faceAt(socket);
    faces.set(body, face);
  }
  const places = body.sockets.get(FACE_SOCKET);
  return face && places ? { face, head: Matrix.FromArray(places, row * FLOATS_PER_MATRIX).multiply(placement), lost: lostEyes } : null;
}

function socketOf(skeleton: Skeleton): TransformNode | null {
  return skeleton.bones.find((bone) => bone.name === FACE_SOCKET)?.getTransformNode() ?? null;
}

function faceAt(socket: TransformNode): PixelFace | null {
  return (socket.metadata as { gltf?: { extras?: { face?: PixelFace } } } | null | undefined)?.gltf?.extras?.face ?? null;
}
