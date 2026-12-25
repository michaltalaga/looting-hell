import type { TransformNode } from "@babylonjs/core";

/**
 * Works out where these nodes are now, each of them given after what it hangs from. Babylon's own way of asking for that,
 * by force and node by node, works out all that a node hangs from again each time: for a finger, a dozen bones.
 */
export function placeAnew(nodes: readonly TransformNode[]): void {
  // From the last: a node marked already doesn't mark what hangs from it.
  for (let last = nodes.length - 1; last >= 0; last -= 1) nodes[last]?.markAsDirty();
  for (const node of nodes) node.computeWorldMatrix();
}
