import type { Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

// A game further on than a test has played it: its save is changed and opened again.

/** What of a saved campaign the tests change. */
interface Changes {
  readonly missionsDone?: readonly string[];
  /** What it keeps of what it carried out of hell. */
  readonly relics?: readonly string[];
  /** Buildings, by the level they are at. */
  readonly built?: Readonly<Record<string, number>>;
  /** The funny things there are, as an admin switches them on. */
  readonly drolleries?: readonly string[];
  /** What everybody in the band has learnt so far, too little for a level. */
  readonly experience?: number;
  /** The buildings that somebody is there for by now, the camp being no further along than that, and which of its places on the road it stands in, counted from the gate. */
  readonly camp?: { readonly here: readonly string[]; readonly site: number };
  /** The mission that a team is being picked for, by its id. */
  readonly picksFor?: string;
  /** The player is reading the missions: in the camp unless this or `picksFor` says otherwise. */
  readonly readsMissions?: boolean;
}

/** Where the changed game opens, by its phase. */
const SCREENS = { camp: "camp-screen", board: "board-screen", muster: "muster-screen" } as const;

/** Has the game that is open saved with these changes and opens it again, in the camp, before the missions or where a team is picked. */
async function changeSave(page: Page, { picksFor, readsMissions, ...changes }: Changes): Promise<void> {
  const now = picksFor === undefined ? { phase: readsMissions ? "board" as const : "camp" as const } : { phase: "muster" as const, missionId: picksFor };
  const isSaved = await page.evaluate(async ({ missionsDone, relics, built, drolleries, experience, camp, now }) => {
    const game = `/api/games/${new URLSearchParams(window.location.search).get("game")}`;
    const { state } = (await (await fetch(game)).json()) as { state: { campaign: { warband: { fighters: readonly object[] }; home: { levels: object } } } };
    const { warband, home } = state.campaign;
    const fighters = warband.fighters.map((fighter) => ({ ...fighter, ...(experience === undefined ? {} : { experience }) }));
    const funny = drolleries ? { drolleries: { byChance: {}, switchedOn: drolleries } } : {};
    const campaign = { ...state.campaign, ...now, ...funny, warband: { ...warband, fighters, ...(missionsDone ? { missionsDone } : {}), ...(relics ? { stash: relics.map((lootId) => ({ lootId, amount: 1 })) } : {}) }, home: { ...home, levels: { ...home.levels, ...built }, ...(camp ? { growth: camp } : {}) } };
    return (await fetch(game, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ summary: {}, state: { ...state, campaign }, steps: [] }) })).ok;
  }, { ...changes, now });
  expect(isSaved).toBe(true);
  await page.reload();
  await expect(page.getByTestId(SCREENS[now.phase])).toBeVisible();
}

/** The band has done these missions. */
export const hasDone = (page: Page, missionsDone: readonly string[], others: Changes = {}) => changeSave(page, { ...others, missionsDone });

/** The band has these relics, and a place for them. */
export const hasRelics = (page: Page, relics: readonly string[]) => changeSave(page, { relics, built: { reliquary: 1 } });

/** The band has a place for the relics it carries out of hell, without which no mission for one can be taken. */
export const hasReliquary = (page: Page) => changeSave(page, { built: { reliquary: 1 } });

/** The camp is this far along: who is there by now, by the buildings they want, and in which of its places. */
export const campIsAt = (page: Page, site: number, here: readonly string[], others: Changes = {}) => changeSave(page, { ...others, camp: { here, site } });

/** Everybody in the band has this much experience, less than a level takes. */
export const hasLearnt = (page: Page, experience: number) => changeSave(page, { experience });

/** What the band has behind it once it has this many of the three papers a permit for looting takes, with its notice up at the gate. */
export function hasPapers(page: Page, many: number): Promise<void> {
  const [missionsDone, relics] = [["permit-form", "permit-seal", "permit-signature"], ["permit-form", "permit-seal", "notarys-hand"]].map((all) => all.slice(0, many));
  return hasDrolleries(page, ["permit"], { missionsDone, relics, built: { reliquary: 1 } });
}

/** These funny things are there, as an admin switches them on, with whatever else the band has behind it. */
export const hasDrolleries = (page: Page, drolleries: readonly string[], others: Changes = {}) => changeSave(page, { ...others, drolleries });

/** The player picks a team for this mission, with this going on that is funny, all by their ids. */
export const picksATeam = (page: Page, picksFor: string, drolleries: readonly string[]) => hasDrolleries(page, drolleries, { picksFor });
