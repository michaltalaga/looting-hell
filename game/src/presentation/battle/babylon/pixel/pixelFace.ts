import type { TransformNode } from "@babylonjs/core";
import type { BakedBody } from "../bakedBody";

/** The bone a pixel fighter's face is measured from. */
export const FACE_SOCKET = "socket_head";

type Triple = readonly [number, number, number];

/** Where a pixel fighter's eyes are, measured from its head's socket, in metres, kept in the model beside that bone. */
export interface PixelFace {
  readonly eyes: readonly [Triple, Triple];
  /** The way the face looks, and the way from its first eye to its second. */
  readonly ahead: Triple;
  readonly side: Triple;
  /** An eye's width and height, in metres. */
  readonly size: readonly [number, number];
  /** The eyes' colour. */
  readonly ink: string;
}

/** A body's face, or null for one whose model says nothing of it: a plain body keeps the eyes it was made with. */
export function faceOf(body: BakedBody): PixelFace | null {
  const socket = body.skeleton.bones.find((bone) => bone.name === FACE_SOCKET)?.getTransformNode() as TransformNode | null | undefined;
  const extras = (socket?.metadata as { gltf?: { extras?: { face?: PixelFace } } } | null | undefined)?.gltf?.extras;
  return extras?.face ?? null;
}
