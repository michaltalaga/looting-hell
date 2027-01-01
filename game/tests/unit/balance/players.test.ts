import { describe, expect, it } from "vitest";
import type { Crew } from "../../../balance/crew/crew.ts";
import type { CampaignJob, CampaignMission, CampaignTale, MissionTale } from "../../../balance/play/job.ts";
import { playersTaughtBy, whoHaveAlsoSeen } from "../../../balance/player/players.ts";
import { mean } from "../../../balance/numbers/ranges.ts";
import { campaignsInAll, playCampaigns } from "../../../balance/studies/campaigning.ts";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { fights, GUARDS, PRICE, PRIZES, STRENGTH } from "./madeUpGame";

const subjects = { typeIds: Object.keys(STRENGTH), missionIds: Object.keys(GUARDS), priceOf: () => PRICE };
const taught = (count: number) => playersTaughtBy(fights(300), count, subjects, new SeededRandom(3));

/** Missions to the vault that were won and brought only so much. */
const poorVaults = (count: number, prize: number): readonly MissionTale[] => Array.from({ length: count }, () => ({ missionId: "vault", isWon: true, isDone: true, rounds: 5, team: [], gold: { prize }, healing: 0 }));

describe("players who learned from the same fights", () => {
  it("each know something else a little wrong, and are right taken together", () => {
    const stronger = taught(12).map(({ practice }) => (practice.strength["brute"] ?? 0) / (practice.strength["looter"] ?? 1));
    expect(new Set(stronger).size).toBe(12);
    expect(mean(stronger)).toBeGreaterThan(1.6);
    expect(mean(stronger)).toBeLessThan(2.4);
  });

  it("learn from campaigns what missions bring, but not how strong anybody is", () => {
    const [before, after] = [taught(1), whoHaveAlsoSeen(taught(1), poorVaults(1000, 50), subjects, new SeededRandom(4))].map(([player]) => player?.practice);
    expect(before?.takes["vault"]?.won).toBe(PRIZES["vault"]);
    expect(after?.takes["vault"]?.won).toBeLessThan(100);
    expect(after?.takes["gate"]).toEqual(before?.takes["gate"]);
    expect(after?.strength).toEqual(before?.strength);
  });
});

describe("the campaigns of a study", () => {
  const PLAYERS = 8;
  const ways = [{ styleId: "usual", without: null }, { styleId: "usual", without: "brute" }];

  /** Plays them all on paper: the vault brings nearly nothing to whoever goes there without brutes. */
  async function played() {
    const rounds: (readonly CampaignJob[])[] = [];
    const crew: Crew = {
      play: async (jobs) => {
        const campaigns = jobs as unknown as readonly CampaignJob[];
        rounds.push(campaigns);
        const tales = campaigns.map(({ without }): CampaignTale => ({ isStuck: false, missions: poorVaults(100, without === "brute" ? 10 : 300) as unknown as readonly CampaignMission[] }));
        return tales as never;
      },
    };
    const tales = await playCampaigns(crew, taught(PLAYERS), subjects, { warbandId: "mob", changes: [], ways, missions: 5, seed: 1000 }, new SeededRandom(5));
    return { rounds, tales };
  }

  it("are played by a player each, with the same dice in every way to play", async () => {
    const { rounds, tales } = await played();
    const counted = rounds.at(-1) ?? [];
    const [usual, without] = ways.map((way) => counted.filter((job) => job.without === way.without));
    expect(tales.map((each) => each.length)).toEqual([PLAYERS, PLAYERS]);
    expect(new Set(usual?.map(({ practice }) => practice.strength["brute"])).size).toBe(PLAYERS);
    expect(without?.map(({ seed, practice }) => [seed, practice.strength])).toEqual(usual?.map(({ seed, practice }) => [seed, practice.strength]));
  });

  it("come after trials with other dice, from which only those who play the same way learn what missions bring", async () => {
    const { rounds } = await played();
    const [counted = [], trials] = [rounds.at(-1), rounds.slice(0, -1).flat()];
    expect(trials.length + counted.length).toBe(ways.length * campaignsInAll(PLAYERS));
    expect(trials.length).toBeGreaterThan(0);
    expect(trials.filter(({ seed }) => counted.some((job) => job.seed === seed))).toEqual([]);
    const vault = (without: string | null) => mean(counted.filter((job) => job.without === without).map(({ practice }) => practice.takes["vault"]?.won ?? 0));
    expect(vault(null)).toBe(300);
    expect(vault("brute")).toBeLessThan(100);
  });
});
