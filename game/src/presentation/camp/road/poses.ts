import type { Marker } from "./cemetery";
import type { Doing } from "./gathering";

/** What somebody carries that takes both hands and is set up again where it is to stand: what marks a grave, or the long shovel a relic is lifted into its window with. */
export type Burden = Marker | "peel";

/** How a figure shows what a fighter does. */
export interface Pose {
  /** The clip it plays, over and over. */
  readonly clip: string;
  /** Whether what it holds shows: hands busy with something else have put it down. */
  readonly holds: boolean;
  /** What they carry in place of what they hold. */
  readonly bears?: Burden;
  /** Whether they have what their figure brings: in both arms, or on the board of the long shovel where they bear that. */
  readonly loaded?: boolean;
  /** What it has in its mouth, by its kind: something that the camp's stray brings. */
  readonly inMouth?: string;
  /** How high its floor is, in metres, such as a bed's. */
  readonly raised: number;
  /** The iron they beat on the anvil before them: out of a fire, or cold; without it, they are at no anvil. */
  readonly iron?: Iron;
  /** How far through the clip it is held still, from 0 to 1; without it, the clip plays. */
  readonly at?: number;
  /** How far it has walked, in metres: the clip then goes on by that alone, so that no foot slides over the ground. */
  readonly walked?: number;
  /** Other moves on top of it, in this order. They are all seen of somebody whose moves flow; of anybody else, the one that shows the most. */
  readonly over?: readonly PoseLayer[];
}

/** How iron comes to an anvil: glowing where there is a fire for it, or cold, to be mended. */
export type Iron = "hot" | "cold";

/** A moment of another move, laid over a pose. */
export interface PoseLayer {
  readonly clip: string;
  /** How far through the clip, from 0 to 1. */
  readonly at: number;
  /** How much of it shows, from 0 to 1. */
  readonly share: number;
  /** The one limb that goes on as it did under this move, such as an arm that holds something. */
  readonly keeps?: Limb;
  /** The one limb this shows in, while all else goes on as it did, such as the head of whoever looks up as they walk. */
  readonly only?: Limb;
}

/** A limb, by the names of the bone it begins with and of the one it hangs from. */
export interface Limb {
  readonly from: string;
  readonly on: string;
}

/** The clips every figure's own model holds; the rest are the camp's, lent to it. */
export const OWN_CLIPS: ReadonlySet<string> = new Set(["idle", "walk", "attack", "death"]);
/** How high the straw sack of a sickbed is where somebody lies on it, in metres. */
const BED = 0.4;

const standing = (clip: string): Pose => ({ clip, holds: true, raised: 0 });
const handsFull = (clip: string, raised = 0): Pose => ({ clip, holds: false, raised });

export const POSES: Readonly<Record<Doing, Pose>> = {
  stand: standing("idle"),
  drill: standing("attack"),
  talk: standing("talk"),
  nod: standing("nod"),
  refuse: standing("refuse"),
  forge: { ...standing("hammer"), iron: "hot" },
  hammer: { ...standing("hammer"), iron: "cold" },
  dig: standing("dig"),
  shovel: standing("shovel"),
  bless: standing("bless"),
  stir: standing("stir"),
  saw: standing("saw"),
  "look-out": standing("look-out"),
  "keep-desk": standing("at-desk"),
  "nod-off": standing("desk-doze"),
  "do-papers": standing("desk-papers"),
  "fold-arms": handsFull("fold-arms"),
  drink: handsFull("drink"),
  lean: handsFull("lean"),
  sit: handsFull("sit"),
  "sit-talk": handsFull("sit-talk"),
  crouch: handsFull("crouch"),
  tend: handsFull("nurse"),
  pray: handsFull("pray"),
  rummage: handsFull("rummage"),
  "look-over": handsFull("look-over"),
  knock: handsFull("knock"),
  "hang-up": handsFull("hang-up"),
  count: handsFull("count"),
  "keep-watch": handsFull("keep-watch"),
  lie: handsFull("lie", BED),
  "paws-dig": handsFull("paws-dig"),
  sniff: handsFull("sniff"),
  steal: handsFull("steal"),
  "steal-high": handsFull("steal-high"),
  gnaw: handsFull("gnaw"),
  doze: handsFull("doze"),
  "after-a-flea": handsFull("after-a-flea"),
};

/** All the moves that are seen in a pose, those laid over it with it. */
export const movesIn = ({ clip, over = [] }: Pose): readonly string[] => [clip, ...over.map((layer) => layer.clip)];

/** Somebody on their way, this many metres since they set off. */
export const walking = (walked: number): Pose => ({ ...standing("walk"), walked });

/** What is seen of a pose where moves can't be laid over each other: the last of them that covers more than half of the whole body, or else the pose without any. */
export function plainly({ over, ...pose }: Pose): Pose {
  const most = over?.findLast(({ share, keeps, only }) => !keeps && !only && share > 0.5);
  return most ? { clip: most.clip, at: most.at, holds: pose.holds, raised: pose.raised } : pose;
}

/** What of a figure says how it shows a pose. */
export interface Poser {
  /** The model that holds its moves of the camp; null: it has none. */
  readonly campClips: string | null;
  /** What it does in place of some moves, by their clips, where it lies on something: on the ground it does as everybody does. */
  readonly instead?: Instead;
}

/** Moves of a figure's own for some that everybody does, by the clips of those, and whether what it takes up for them shows. */
export type Instead = Readonly<Record<string, Pick<Pose, "clip" | "holds">>>;

/** What a figure shows of a pose: the pose itself, what it does in its place, or standing where its body has no such move. */
export function poseShown(pose: Pose, { campClips, instead }: Poser): Pose {
  if (!OWN_CLIPS.has(pose.clip) && !campClips) return POSES.stand;
  return pose.raised > 0 ? { ...pose, ...instead?.[pose.clip] } : pose;
}
