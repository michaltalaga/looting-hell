import type { CampListener } from "../../../campMoments";
import type { CampBearers } from "../../../components/bearers";
import type { Doing } from "../../../road/gathering";
import type { Standing } from "../../../road/ground";
import type { Goods } from "../../../loot/goods";
import type { Pose, PoseLayer } from "../../../road/poses";
import type { RoadPlan } from "../../../road/roadPlan";
import type { Speech } from "../../../../speech/speech";
import type { Goings } from "../../goings";
import type { Performer } from "../../performer";
import type { Gait } from "../../rooms";
import type { Places } from "../rows";
import type { HasDrollery } from "../whatGoesWrong";

/** Somebody whom the band comes home to at the gate of Hell: where they wait, and at what, if they do anything but stand there, and all that they show there. */
export interface Host {
  readonly id: string;
  readonly at: Standing;
  readonly doing?: Doing;
  readonly shows: readonly Pose[];
}

/** Whoever of the band steps up to them: where they may stand for that, the best place first, and all that they show there. */
export interface Caller {
  readonly id: string;
  readonly places: readonly Standing[];
  readonly shows: readonly Pose[];
}

/** What a stop is played with: when that begins, and whoever of all who are there is to do something. */
export interface Playing {
  readonly now: number;
  /** Somebody who is there, from now on held as they do what they are told here; null for whoever isn't there. */
  performerOf(id: string): Performer | null;
}

/**
 * Something that a band has to stop for at the gate of Hell as it comes home, before anybody goes where they are bound: to be
 * paid, or asked what they have to declare. It begins as soon as whoever is to step up is there; the others come to stand
 * round it meanwhile.
 */
export interface GateStop {
  /** Those who wait there, there before the band comes. */
  readonly hosts: readonly Host[];
  /** Null where nobody has to step up. */
  readonly caller: Caller | null;
  /** Where the others stand meanwhile, the best place first. */
  readonly round: Places;
  /** The moves somebody may need there besides standing and walking. */
  movesOf(id: string): readonly string[];
  /** Whoever steps up is there: has all of it go on from now on, whoever is still on their way, and says when it is over. */
  play(playing: Playing): number;
  /** What one of the others does besides while it goes on, on their way there or already standing round it: that is laid over however they are. Null for nothing. */
  besides?(id: string, now: number): PoseLayer | null;
  /** It is over: the hosts leave, or stay, however they are to be from then on. */
  leave(): void;
}

/** What there may be to stop for is told by this: the camp, who has which components there and which drolleries there are, and who comes home on foot, whoever leads them first, with what they have on them. Whoever is there may say something, and what happens is told. */
export interface Arriving {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  readonly goods: Goods;
  readonly walkers: readonly string[];
  readonly bearers: Pick<CampBearers, "with">;
  readonly hasDrollery: HasDrollery;
  readonly speech: Pick<Speech, "say">;
  readonly hear: CampListener;
}

/** One thing there may be to stop for; null while there is no call for it. */
export type StopFor = (arriving: Arriving) => GateStop | null;

/** How somebody goes about now, with whatever they have in their arms. */
export type GaitOf = (id: string) => Gait;
