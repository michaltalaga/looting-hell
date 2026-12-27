import type { Scene } from "@babylonjs/core";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import type { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";
import type { CampLook } from "../../../src/presentation/camp/road/campLook";
import type { RoadPlan } from "../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const NOTHING = (): void => undefined;
/** Draws nothing: neither light nor paint. */
const UNDRAWN = { spotlight: NOTHING, ring: NOTHING, stand: NOTHING, openGround: NOTHING, still: NOTHING, update: NOTHING, strike: NOTHING, stir: NOTHING, fighters: { body: NOTHING, held: NOTHING }, footSpot: null };

/** A warband's camp as the game sets it up, only never drawn, and what may be built there. `still`: whether everybody is where they belong at once, instead of walking there. `before`: what the player saw of it last. */
export function campStageOf(warbandId: string, scene: Scene, library: ModelLibrary, still = true, before?: ConstructorParameters<typeof Whereabouts>[0], chance = 0): { readonly stage: CampStage; readonly plan: RoadPlan; readonly look: CampLook; readonly improvements: ReturnType<typeof homeForWarband>["improvements"]; readonly whereabouts: Whereabouts } {
  const look = campLooks().lookFor(warbandId);
  const { improvements } = homeForWarband(LOOTING_HELL.home, warbandId);
  const plan = layRoad(improvements.map(({ id }) => ({ id, heals: Boolean(look.lifeAt(id).beds) })));
  const whereabouts = new Whereabouts(before, chance);
  const stage = new CampStage(scene, plan, look, library, () => UNDRAWN as never, whereabouts, { changed: NOTHING, rested: NOTHING, hear: NOTHING, clear: () => ({ right: 0, up: 0, wide: 1, high: 1 }), still: () => still });
  return { stage, plan, look, improvements, whereabouts };
}

/**
 * Has everybody looked at in their places: first all of them, then whoever goes round several places in each of the others,
 * the rest staying as they were. `settled` sets the camp up again and waits until everybody is there.
 */
export async function atEachStop({ rounds }: Pick<Whereabouts, "rounds">, settled: () => Promise<void>, look: (stop: number, isLookedAt: (id: string) => boolean) => Promise<void> | void): Promise<void> {
  for (let stop = 0; stop === 0 || [...rounds.values()].includes(stop); stop += 1) {
    await look(stop, (id) => stop === 0 || rounds.get(id) === stop);
    for (const id of rounds.keys()) rounds.set(id, stop + 1);
    await settled();
  }
}
