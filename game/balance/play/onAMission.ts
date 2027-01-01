import type { CampaignContext } from "../../src/application/campaignContext.ts";
import type { CampaignSession } from "../../src/application/campaignSession.ts";
import type { Command } from "../../src/application/commands/command.ts";
import { chosenMission, encounterOf, healCost, previewMuster } from "../../src/application/queries.ts";
import { isMissionDone } from "../../src/domain/model/aftermath.ts";
import type { LedgerEntry } from "../../src/domain/model/campaign.ts";
import { findFighter } from "../../src/domain/model/warband.ts";
import type { BattleReportSource } from "../../src/domain/ports/battleReportSource.ts";
import { sum } from "../numbers/ranges.ts";
import type { Gold, MissionTale } from "./job.ts";

/** A campaign being played: its rules, its state, and what fights its battles. */
export interface Campaign {
  readonly context: CampaignContext;
  readonly session: CampaignSession;
  readonly battles: BattleReportSource;
}

/** What nobody at the board would do: the player thought it could be done, so either the rules have changed under them or they are at fault. */
export function must(session: CampaignSession, command: Command): void {
  const outcome = session.dispatch(command);
  if (!outcome.ok) throw new Error(`The player can't ${command.type}: ${JSON.stringify(outcome.refusal)}`);
}

/** Sends these of the band on a mission and brings them home, all of it by the game's own commands. */
export async function goOnMission({ context, session, battles }: Campaign, missionId: string, fighterIds: readonly string[]): Promise<MissionTale> {
  const counted = session.state.ledger.entries.length;
  // A band about to go on its opening fight has it chosen already.
  if (session.state.phase !== "muster") must(session, { type: "chooseMission", missionId });
  const picked = new Set(session.state.musterSelection);
  for (const fighterId of new Set([...picked, ...fighterIds])) if (picked.has(fighterId) !== fighterIds.includes(fighterId)) must(session, { type: "toggleMuster", fighterId });
  const typeIds = new Map(session.state.warband.fighters.map(({ id, recruitId }) => [id, recruitId]));
  must(session, { type: "joinBattle", dice: 0 });
  const mission = chosenMission(context, session.state);
  const report = await battles.fight(previewMuster(context, session.state).roster, ...(mission ? [encounterOf(context, mission, session.state)] : []));
  must(session, { type: "recordBattle", report });
  const { lastAftermath, ledger, warband } = session.state;
  const healing = sum(fighterIds.map((id) => findFighter(warband, id)).map((fighter) => (fighter ? healCost(context, session.state, fighter) : null) ?? 0));
  const team = (lastAftermath?.fighters ?? []).map(({ fighterId, takenOutBy, died }) => ({
    typeId: typeIds.get(fighterId) ?? "",
    fell: takenOutBy !== null,
    died,
    felled: sum(report.actions.filter((action) => action.fighterId === fighterId && action.kind === "takedown").map(({ count }) => count)),
  }));
  must(session, { type: "enterCamp" });
  return { missionId, isWon: lastAftermath?.outcome === "won", isDone: lastAftermath !== null && isMissionDone(lastAftermath), rounds: report.rounds, team, gold: goldIn([...ledger.entries.slice(counted), ...session.state.ledger.entries]), healing };
}

/** These entries of a ledger, all of a kind put together. */
export function goldIn(entries: readonly LedgerEntry[]): Gold {
  const gold: Record<string, number> = {};
  for (const { kind, amount } of entries) gold[kind] = (gold[kind] ?? 0) + amount;
  return gold;
}
