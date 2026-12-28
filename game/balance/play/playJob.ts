import type { Job, TaleOf } from "./job.ts";
import { playCampaign } from "./playCampaign.ts";
import { playMission } from "./playMission.ts";
import type { World, WorldWith } from "./world.ts";

/** Plays jobs, in one world for each set of changes: making one takes a while, and the battlefields kept in it are fought on again. */
export function jobPlayer(worldWith: WorldWith): <J extends Job>(job: J) => Promise<TaleOf<J>> {
  const worlds = new Map<string, World>();
  const worldOf = ({ changes }: Job): World => {
    const name = JSON.stringify(changes);
    const world = worlds.get(name) ?? worldWith(changes);
    worlds.set(name, world);
    return world;
  };
  // What a job comes to goes by its kind, which TypeScript can't follow through the choice.
  return async <J extends Job>(job: J) => (await (job.kind === "mission" ? playMission(worldOf(job), job) : playCampaign(worldOf(job), job))) as TaleOf<J>;
}
