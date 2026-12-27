import { Vector3 } from "@babylonjs/core";
import type { AbstractMesh, AnimationGroup, InstantiatedEntries, Material, Mesh, TransformNode } from "@babylonjs/core";
import type { FigureMove, WorkedMove } from "./figure.ts";
import { boundsOf, meshesOf } from "./modelParts.ts";
import type { Worker } from "./workedMoves.ts";

/** The least room a figure in a row is given, in metres: a fighter's, so a warband stands evenly. */
const SPACING = 0.95;
/** Metres left between a wide figure, such as a house, and the next. */
const GAP = 0.4;
/** How far above a figure's head its label sits, in metres. */
const LABEL_RISE = 0.12;

/** A figure on the stage: what was made of its models, its clips where it shares them, the moves it can make, and where its label goes. */
export interface Shown {
  readonly entries: InstantiatedEntries[];
  readonly clips: AnimationGroup[];
  readonly moves: readonly FigureMove[];
  /** Those of its moves that code works out, and what they are made with. */
  readonly worked: readonly WorkedMove[];
  readonly worker: Worker | null;
  readonly materials: Material[];
  /** What is drawn by code in it, such as water. */
  readonly surfaces: readonly Mesh[];
  readonly label: string | undefined;
  readonly forScale: boolean;
  /** Which of its eyes are gone. */
  readonly lostEyes: readonly number[];
  readonly top: Vector3;
  /** What hangs from its bones, such as a sword in its hand. */
  readonly attached: readonly InstantiatedEntries[];
  /** Those of them the figure is shown for, where it isn't shown for itself. */
  readonly inFocus: readonly InstantiatedEntries[];
  /** What each of its meshes is when it is pointed at, for those that are something. */
  readonly parts: ReadonlyMap<AbstractMesh, PartOfFace>;
  /** Fits the move it is held in now to its body, and says how far it is to be raised to be on the ground, in metres; null for what has no body. */
  readonly fit: (() => number) | null;
  /** Shows what its weapon shoots as it is held now, or puts it away, and pulls the weapon's string; null for one with nothing to be seen on it. */
  readonly load: (() => void) | null;
}

/** What a triangle of a mesh is when it is pointed at, by its number; nothing where it is no part of anything. */
export type PartOfFace = (face: number) => string | undefined;

/** A figure's animations: its models' own and the clips it shares. */
export function animationsOf(shown: Pick<Shown, "entries" | "clips">): AnimationGroup[] {
  return [...shown.entries.flatMap((entries) => entries.animationGroups), ...shown.clips];
}

/** Shows a figure's body and all that hangs from it, or takes it out of sight. */
export function unveil(shown: { readonly entries: readonly InstantiatedEntries[] }, seen: boolean): void {
  for (const root of shown.entries[0]?.rootNodes ?? []) root.setEnabled(seen);
}

/** Suits the move a figure makes to its body, as the game does: its arms stay out of its flesh and clothes, and it is on the ground where it lies or kneels. */
export function suit({ entries, fit, load }: Shown): void {
  const root = entries[0]?.rootNodes[0] as TransformNode | undefined;
  if (!root || !fit) return;
  root.position.y = 0;
  for (const node of [root, ...root.getDescendants(false)]) node.computeWorldMatrix(true);
  root.position.y = fit();
  load?.();
}

/**
 * Stands the figures side by side, centred on the origin, each given room for its width. Seen from the
 * front, +X is on the left, so the first figure stands furthest along it. What belongs under the ground, such as a hole,
 * stands on it here, as it couldn't be seen otherwise.
 */
export function standInRow(figures: readonly Shown[]): void {
  const roots = figures.map((shown) => shown.entries[0]?.rootNodes[0] as TransformNode | undefined);
  const spans = roots.map((root) => {
    if (!root) return { centre: 0, width: 0 };
    const { min, max } = root.getHierarchyBoundingVectors(true);
    const isUnderground = min.y + max.y < 0;
    if (isUnderground) root.position.y -= min.y;
    return { centre: (min.x + max.x) / 2, width: max.x - min.x };
  });
  const rooms = spans.map((span) => Math.max(SPACING, span.width + GAP));
  let edge = rooms.reduce((sum, room) => sum + room, 0) / 2;
  roots.forEach((root, index) => {
    const room = rooms[index] ?? 0;
    if (root) root.position.x = edge - room / 2 - (spans[index]?.centre ?? 0);
    edge -= room;
  });
}

/** Just over the head: a sword held up or out to a side moves the label nowhere. */
export function topOf(shown: Shown): Vector3 {
  const root = shown.entries[0]?.rootNodes[0];
  if (!root) return Vector3.Zero();
  const held = new Set(meshesOf(shown.attached));
  const { min, max } = boundsOf([root], (mesh) => !held.has(mesh));
  return new Vector3((min.x + max.x) / 2, max.y + LABEL_RISE, (min.z + max.z) / 2);
}

/** The clips first, then the parts, then the body they hang from. */
export function dispose(shown: Shown): void {
  for (const clip of shown.clips) clip.dispose();
  for (const entries of [...shown.entries].reverse()) entries.dispose();
  for (const material of shown.materials) material.dispose();
}
