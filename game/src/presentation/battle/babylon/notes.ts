import type { Node } from "@babylonjs/core";

/** What a model's file says beside one of its parts or bones; undefined where it says nothing. */
export const notesOn = (node: Node | null): unknown => (node?.metadata as { readonly gltf?: { readonly extras?: unknown } } | null | undefined)?.gltf?.extras;
