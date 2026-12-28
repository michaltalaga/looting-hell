import { describe, expect, it } from "vitest";
import { BandCommander } from "../../../src/application/battle/tactics/commander/bandCommander";
import { playOut } from "../../../src/application/battle/tactics/playOut";
import { battlefieldOf } from "../../../src/composition/battlefieldProviders";
import { openTactics } from "../../../src/composition/openTactics";
import { isStanding } from "../../../src/domain/battle/battleState";
import type { Footprint } from "../../../src/domain/battle/footprint";
import { distanceTo } from "../../../src/domain/battle/footprint";
import { heightOf, metresBetween } from "../../../src/domain/battle/point";
import type { Theme } from "../../../src/domain/model/theme";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { PACES } from "../../../src/rules/battle/tactics/paces";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { TRIAL_BANDS, TRIAL_WEAPONS } from "../../../src/themes/trialBattle/trialBands";
import { TRIAL_TERRAINS } from "../../../src/themes/trialBattle/trialTerrains";

const [BAND] = TRIAL_BANDS;
const ROSTER = {
  warbandId: "band",
  warbandName: "Band",
  warbandTypeId: BAND!.id,
  rating: 0,
  abilities: [],
  fighters: BAND!.recruits.slice(0, 6).map((kind, index) => ({ id: `band-${index}`, name: kind.name, recruitId: kind.id, stats: kind.stats, equipment: kind.equipment })),
};
/** How near to each other two people may stand, and to a thing's ground, from their middle, in metres: a little nearer than they mean to, as one may stop between two cells, or right before a closed door. */
const APART = 0.9;
const OFF_THINGS = 0.3;

function open(place: string, seed: number) {
  const terrains = TRIAL_TERRAINS.filter(({ id }) => id === place);
  const theme: Theme = { ...LOOTING_HELL, warbandTypes: TRIAL_BANDS, equipment: [...LOOTING_HELL.equipment, ...TRIAL_WEAPONS], battlefield: { props: LOOTING_HELL.battlefield!.props, terrains } };
  return openTactics({ theme, roster: ROSTER, random: new SeededRandom(seed), pace: () => PACES.at(-1)!, fields: battlefieldOf(theme) });
}

describe("battles where fighters go anywhere", () => {
  it.each([["cottages", 3], ["farm", 7], ["town-street", 5], ["open-country", 2]])("are fought to their end in %s", (place, seed) => {
    const { session, sideId, rivalId, rivalPlayer } = open(place, seed);
    const { obstacles, stairs } = session.state.battle.board;
    // Right before stairs somebody is on their way up or down.
    const isStairs = ({ at }: Footprint) => stairs.some((flight) => flight.at.x === at.x && flight.at.z === at.z);
    const things = obstacles.flatMap(({ footing }) => (footing && !isStairs(footing) ? [footing] : []));
    const seen: string[] = [];
    const look = () => {
      const standing = session.state.battle.fighters.filter(isStanding);
      for (const [index, one] of standing.entries()) {
        if (things.some((thing) => heightOf(thing.at) === heightOf(one.at) && distanceTo(thing, one.at) < OFF_THINGS)) seen.push(`${one.id} in a thing`);
        // Those who are on their way may come by closer.
        if (session.busy || session.state.phase !== "fighting") continue;
        for (const other of standing.slice(index + 1)) if (metresBetween(one.at, other.at) < APART) seen.push(`${one.id} in ${other.id}`);
      }
    };
    const own = new BandCommander();
    playOut(session, { sideId, commander: { decide: (...asked) => (look(), own.decide(...asked)) } }, { sideId: rivalId, commander: rivalPlayer });
    expect(session.state.phase).toBe("over");
    expect(session.state.retreated).toBeNull();
    expect([...new Set(seen)]).toEqual([]);
  }, 60_000);
});
