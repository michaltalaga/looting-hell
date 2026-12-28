import type { AftermathRecord } from "../../domain/model/aftermath";
import { isMissionDone } from "../../domain/model/aftermath";
import type { MissionDefinition, MissionObjective } from "../../domain/model/mission";
import type { CampaignContext } from "../campaignContext";
import type { ClientModel } from "./viewModel";

/** What a client says of what they asked for: before the mission, while they wait for the band to come back, and as they pay or don't. */
interface ClientWords {
  readonly terms: string;
  readonly waits: string;
  readonly pays: string;
  readonly refuses: string;
}

/** Who has a mission done, and what they pay for, as it stands on its sheet; null where nobody asked for it. */
export function clientTerms(mission: MissionDefinition, context: CampaignContext): string | null {
  const { objective } = mission;
  const client = clientOf(mission, context);
  return client && objective ? `${client.name}, ${client.trade.toLowerCase()}, pays ${wordsOf(objective).terms}` : null;
}

/** Whoever had the mission done, as they wait for the band to come back from it, and what comes of that; null where nobody did. */
export function clientModel(aftermath: AftermathRecord, context: CampaignContext): ClientModel | null {
  const { missionId, broughtBy } = aftermath;
  const mission = missionId ? context.missions.mission(missionId) : undefined;
  const client = mission && clientOf(mission, context);
  if (!mission?.objective || !client) return null;
  const { objective } = mission;
  const pays = isMissionDone(aftermath);
  const words = wordsOf(objective);
  return {
    villagerId: client.id,
    name: client.name,
    trade: client.trade,
    waits: words.waits,
    verdict: pays ? words.pays : words.refuses,
    pays,
    takes: pays && objective.type === "bring" ? { propId: objective.propId, broughtBy: broughtBy ?? null } : null,
  };
}

const clientOf = ({ client }: MissionDefinition, { theme }: CampaignContext) => theme.clients?.find(({ id }) => id === client);

function wordsOf(objective: MissionObjective): ClientWords {
  const { name } = objective;
  switch (objective.type) {
    case "bring":
      return { terms: `once ${name} is brought`, waits: `Waits for ${name}`, pays: `Takes ${name} and pays`, refuses: `Without ${name}, no pay` };
    case "kill":
      return { terms: `once ${name} is dead`, waits: `Waits for word of ${name}`, pays: `Hears that ${name} is dead, and pays`, refuses: `While ${name} lives, no pay` };
  }
}
