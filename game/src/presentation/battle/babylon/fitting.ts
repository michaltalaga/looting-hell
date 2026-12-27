import type { AbstractMesh, Skeleton } from "@babylonjs/core";
import { elbowRoomOf } from "./arms/elbowRoom";
import { lyingDownOf } from "./lyingDown";
import { sinkingOf, thickJointsOf } from "./sinking";

/**
 * Measures a body as it is modelled and dressed; the function it gives fits whatever move it is held in at that moment to
 * it, and says how far it is to be raised to be on the ground, in metres. Where it lies it does so with all of it, and its
 * arms are held clear of it. The bones' places are to be worked out before, and are after.
 */
export function fittingOf(skeleton: Skeleton, meshes: readonly AbstractMesh[]): () => number {
  const joints = thickJointsOf(skeleton, meshes);
  const [lieDown, makeElbowRoom, sinking] = [lyingDownOf(joints, meshes), elbowRoomOf(skeleton, meshes), sinkingOf(joints)];
  return () => {
    const rest = lieDown();
    makeElbowRoom(rest);
    return sinking() * (1 - rest.share) - rest.high * rest.share;
  };
}
