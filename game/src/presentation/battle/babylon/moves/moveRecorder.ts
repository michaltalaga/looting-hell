import type { AssetContainer, Node, Scene, TransformNode } from "@babylonjs/core";
import { AnimationGroup, Matrix, Vector3 } from "@babylonjs/core";
import type { Steps } from "../../../figures/bitByBit";
import { PUT_AWAY } from "../../../figures/bow/bowstring";
import type { MovesAsked, RecordedMove, RecordedMoves } from "../../../figures/moves/recordedMove";
import { AS_MODELLED } from "../../../figures/moves/recordedMove";
import { Grip } from "../arms/grip";
import { inLargerHand } from "../arms/largeHands";
import { fittingOf } from "../fitting";
import { partName } from "../modelPieces";
import { placeAnew } from "../placeAnew";
import type { ModelCopy } from "./modelCopy";
import { copyOf, jointsOf, nameInModel } from "./modelCopy";

/** The shader divides by how many rows a clip has after its first, so a pose held still has its one row twice. */
const FEWEST_ROWS = 2;
/** Frames per second of glTF animations in Babylon. */
const GLTF_FPS = 60;
const FLOATS_PER_MATRIX = 16;
const FLOATS_PER_PLACE = 3;
const SOCKET = "socket_";

/** Clips of another model with the same bones, for a body that lacks them. What they don't move stays as the body's own clip `after` starts, such as fingers closed round what it holds, and what it holds in them. */
export interface LentClips {
  readonly groups: readonly AnimationGroup[];
  readonly after: string;
}

/** What is to be recorded of a body. */
export interface ToRecord extends Pick<MovesAsked, "clips" | "still"> {
  readonly lent: LentClips | null;
}

/**
 * Plays a body's clips on a copy of its model, frame by frame, and records them: the bone matrices and each socket's
 * place, lying down with all of it where it lies, its arms held clear of the body, and all raised wherever it would be in
 * the ground. The body is measured once, however many of its clips are recorded, and each is recorded alike whatever was
 * played before it.
 */
export class MoveRecorder {
  private readonly copy: ModelCopy;
  private readonly scene: Scene;
  private readonly moving: readonly Rested[];
  private readonly sockets: ReadonlyMap<string, TransformNode>;
  private readonly joints: readonly TransformNode[];
  private readonly grip: Grip;
  private readonly fit: () => number;

  /** `leftOut`: the parts that don't say how thick the body is. */
  constructor(url: string, container: AssetContainer, scene: Scene, leftOut: ReadonlySet<string>) {
    const copy = copyOf(url, container);
    this.copy = copy;
    this.scene = scene;
    this.moving = copy.nodes.filter((node) => !copy.meshes.includes(node as (typeof copy.meshes)[number])).map(restedOf);
    const joints = jointsOf(copy);
    this.sockets = new Map(joints.filter(({ bone }) => bone.name.startsWith(SOCKET)).map(({ bone, node }) => [bone.name, node]));
    this.joints = joints.map(({ node }) => node);
    this.grip = new Grip(copy.skeleton);
    this.fit = fittingOf(copy.skeleton, copy.meshes.filter((mesh) => !leftOut.has(partName(mesh))));
  }

  /** The clips asked for that the body has, or how it stands as modelled where it has none of them. It may be left for later after every row. */
  *record({ clips, still, lent }: ToRecord): Steps<RecordedMoves> {
    const moves = new Map<string, RecordedMove>();
    for (const [clip, rate] of clips) {
      const played = this.playing(clip, lent);
      if (played) moves.set(clip, yield* this.play(played, rate, still));
    }
    if (moves.size === 0) moves.set(AS_MODELLED, this.asModelled());
    return moves;
  }

  dispose(): void {
    for (const group of this.copy.clips) group.dispose();
    this.copy.nodes[0]?.dispose();
    this.copy.skeleton.dispose();
  }

  /** A clip by its name, and what holds what is in the body's hands meanwhile, where the clip is another model's. */
  private playing(clip: string, lent: LentClips | null): Played | null {
    const own = this.copy.clips.find(({ name }) => nameInModel(name) === clip);
    if (own) return { group: own, isLent: false, begin: () => this.rest(), hold: () => {}, end: () => {} };
    const others = lent?.groups.find(({ name }) => name === clip);
    if (!lent || !others) return null;
    const group = this.borrowed(others);
    const placed = new Set(group.targetedAnimations.map(({ target }) => target as TransformNode));
    return { group, isLent: true, begin: () => this.closeHands(lent.after), hold: () => this.grip.keep(placed), end: () => group.dispose() };
  }

  /** Another model's clip, played on this copy's bones, found by their names, and fitted to them as they are modelled. */
  private borrowed({ name, targetedAnimations }: AnimationGroup): AnimationGroup {
    this.rest();
    const bones = new Map(this.copy.nodes.map((node) => [nameInModel(node.name), node]));
    const own = new AnimationGroup(name, this.scene);
    for (const { animation, target } of targetedAnimations) {
      const bone = bones.get((target as Node).name);
      if (bone) own.addTargetedAnimation(inLargerHand(animation, bone), bone);
    }
    return own;
  }

  private *play({ group, isLent, begin, hold, end }: Played, rate: number, still: boolean): Steps<RecordedMove> {
    const rows = still ? FEWEST_ROWS : Math.max(FEWEST_ROWS, Math.floor(((group.to - group.from) / GLTF_FPS) * rate) + 1);
    const move = this.unwritten({ rows, rate, isLent });
    begin();
    group.start(false);
    group.pause();
    for (let row = 0; row < rows; row += 1) {
      group.goToFrame(Math.min(group.from + (row * GLTF_FPS) / rate, group.to));
      this.place();
      hold();
      this.write(move, row);
      yield;
    }
    group.stop();
    end();
    return move;
  }

  private asModelled(): RecordedMove {
    const move = this.unwritten({ rows: 1, rate: 1, isLent: false });
    this.rest();
    this.place();
    this.write(move, 0);
    return move;
  }

  /** Has the body as it is modelled, so that nothing of the clip before is left in what the next one doesn't move. */
  private rest(): void {
    for (const { rest } of this.moving) rest();
  }

  /** Has it as this clip of its own begins, which says how its hands are closed. */
  private closeHands(after: string): void {
    this.rest();
    const before = this.copy.clips.find(({ name }) => nameInModel(name) === after);
    if (!before) return;
    before.start(false);
    before.pause();
    before.goToFrame(before.from);
    before.stop();
    this.place();
    this.grip.note();
  }

  private place(): void {
    placeAnew(this.moving.map(({ node }) => node));
  }

  private unwritten(of: Pick<RecordedMove, "rows" | "rate" | "isLent">): RecordedMove {
    const { skeleton, sources } = this.copy;
    const { rows } = of;
    return {
      ...of,
      bones: sources.map(() => new Float32Array((skeleton.bones.length + 1) * FLOATS_PER_MATRIX * rows)),
      sockets: new Map([...this.sockets.keys()].map((name) => [nameInModel(name), new Float32Array(FLOATS_PER_MATRIX * rows)])),
      joints: this.joints.map(() => new Float32Array(FLOATS_PER_PLACE * rows)),
    };
  }

  /** Fits the body as it is held now to what it stands or lies on, and writes it down. */
  private write({ rows, bones, sockets, joints }: RecordedMove, row: number): void {
    const { skeleton, sources } = this.copy;
    const raised = new Vector3(0, this.fit(), 0);
    skeleton.prepare(true);
    for (const [index, mesh] of sources.entries()) {
      const data = rowOf(bones[index] as Float32Array, row, rows);
      data.set(skeleton.getTransformMatrices(mesh));
      // The mesh's bones move it in its own space.
      raise(data, Vector3.TransformNormal(raised, Matrix.Invert(mesh.getWorldMatrix())));
    }
    for (const [name, node] of this.sockets) {
      const data = rowOf(sockets.get(nameInModel(name)) as Float32Array, row, rows);
      node.getWorldMatrix().copyToArray(data);
      raise(data, raised);
    }
    for (const [joint, node] of this.joints.entries()) bodily(node).getAbsolutePosition().add(raised).toArray(joints[joint] as Float32Array, row * FLOATS_PER_PLACE);
  }
}

/** A clip being played: how the body is before it, how it holds things in every frame, and what is put away after it. */
interface Played {
  readonly group: AnimationGroup;
  readonly isLent: boolean;
  readonly begin: () => void;
  readonly hold: () => void;
  readonly end: () => void;
}

/** A node, and what puts it back as it is modelled. */
interface Rested {
  readonly node: TransformNode;
  readonly rest: () => void;
}

function restedOf(node: TransformNode): Rested {
  const [position, turned, scaling] = [node.position.clone(), node.rotationQuaternion?.clone() ?? null, node.scaling.clone()];
  return {
    node,
    rest: () => {
      node.position = position.clone();
      node.rotationQuaternion = turned?.clone() ?? null;
      node.scaling = scaling.clone();
    },
  };
}

const rowOf = (data: Float32Array, row: number, rows: number): Float32Array => data.subarray((data.length / rows) * row, (data.length / rows) * (row + 1));

/** What of the body is at a joint: the hand itself, where what hangs there is put away. */
const bodily = (node: TransformNode): TransformNode => (node.getAbsolutePosition().y < PUT_AWAY ? (node.parent as TransformNode) : node);

/** Moves everything these matrices place by as much. */
function raise(matrices: Float32Array, { x, y, z }: Vector3): void {
  for (let matrix = 0; matrix < matrices.length; matrix += FLOATS_PER_MATRIX) {
    for (const [axis, by] of [x, y, z].entries()) matrices[matrix + 12 + axis] = (matrices[matrix + 12 + axis] ?? 0) + by;
  }
}
