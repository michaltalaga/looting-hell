import type { AftermathRecord } from "../../domain/model/aftermath";
import { isMissionDone } from "../../domain/model/aftermath";
import type { MissionDefinition } from "../../domain/model/mission";
import { aboutPatient, handedToClient, keepsakeWonBy, relicWonBy } from "../../domain/model/mission";
import type { Errand } from "../campGrowth";
import type { CampaignContext } from "../campaignContext";
import type { RelicHome } from "../view/viewModel";
import type { ClientModel } from "../view/haulModel";
import { carriedName } from "./words";

/** What a client says of what they asked for: before the mission, while they wait for the band to come back, and as they get it or don't. */
interface ClientWords {
  readonly terms: string;
  readonly waits: string;
  readonly served: string;
  readonly refuses: string;
}

/** Who has a mission done, and what they pay for or want to take home, as it stands on its sheet; null where nobody asked for it. */
export function clientTerms(mission: MissionDefinition, context: CampaignContext): string | null {
  const words = wordsOf(mission, context);
  const client = clientOf(mission, context);
  return client && words ? `${client.name}, ${client.trade.toLowerCase()}, ${words.terms}` : null;
}

/** Who in the camp waits for something that is to be had on a raid, as it stands on its sheet; null for one the theme doesn't know. */
export function waitsFor({ for: { villager, needs } }: Errand, context: CampaignContext): string | null {
  const who = context.theme.clients?.find(({ id }) => id === villager);
  return who ? `${who.name}, ${who.trade.toLowerCase()}, waits for ${carriedName(context, needs.lootId)}` : null;
}

/** Whoever had the mission done, as they wait for the band to come back from it, and what comes of that; null where nobody did. */
export function clientModel(aftermath: AftermathRecord, context: CampaignContext): ClientModel | null {
  const { missionId, broughtBy, patient } = aftermath;
  const asked = missionId ? context.missions.mission(missionId) : undefined;
  const mission = asked && patient ? aboutPatient(asked, patient.name) : asked;
  const client = mission && clientOf(mission, context);
  const words = mission && wordsOf(mission, context);
  if (!mission?.objective || !words || !client) return null;
  const isServed = isMissionDone(aftermath);
  const propId = isServed ? handedToClient(mission) : null;
  return {
    villagerId: client.id,
    name: client.name,
    trade: client.trade,
    waits: words.waits,
    verdict: isServed ? words.served : words.refuses,
    isServed,
    takes: propId === null ? null : { propId, broughtBy: broughtBy ?? null },
  };
}

/** The relic a battle was fought for and won, which whoever wanted it takes home; null for any other battle. */
export function relicHome(aftermath: AftermathRecord, context: CampaignContext): RelicHome | null {
  const mission = aftermath.missionId ? context.missions.mission(aftermath.missionId) : undefined;
  const [relic, client] = mission && isMissionDone(aftermath) ? [relicWonBy(mission, context.theme.loot), clientOf(mission, context)] : [];
  return relic && client ? { lootId: relic.id, bearerId: client.id } : null;
}

const clientOf = ({ client }: MissionDefinition, { theme }: CampaignContext) => theme.clients?.find(({ id }) => id === client);

/** Null for a mission that isn't about anything. A relic is the band's own, so whoever wants it pays nothing and takes it home for them; what is of a permit goes up at the gate, where one is asked for; and whoever had to be shown that a fighter was missing never quite believes it. */
function wordsOf(mission: MissionDefinition, { theme }: CampaignContext): ClientWords | null {
  const { objective } = mission;
  if (!objective) return null;
  const { name } = objective;
  if (mission.rescue) return { terms: `says that ${name} is in bed and sleeping well`, waits: "Doesn't see what the fuss is about", served: `Says that ${name} looks much better today`, refuses: `Says that ${name} never left the bed` };
  if (relicWonBy(mission, theme.loot)) return { terms: `comes for ${name} and takes it home`, waits: `Waits for ${name}`, served: `Takes ${name} home`, refuses: `Goes home without ${name}` };
  if (keepsakeWonBy(mission, theme.loot)) return { terms: `nails ${name} up at the gate once it is brought`, waits: `Waits for ${name}`, served: `Nails ${name} up at the gate`, refuses: `Without ${name}, no permit` };
  switch (objective.type) {
    case "bring":
      return { terms: `pays once ${name} is brought`, waits: `Waits for ${name}`, served: `Takes ${name} and pays`, refuses: `Without ${name}, no pay` };
    case "break":
      return { terms: `pays once ${name} is broken down`, waits: `Waits for word of ${name}`, served: `Hears that ${name} is broken down, and pays`, refuses: `While ${name} stands, no pay` };
    case "kill":
      return { terms: `pays once ${name} is dead`, waits: `Waits for word of ${name}`, served: `Hears that ${name} is dead, and pays`, refuses: `While ${name} lives, no pay` };
  }
}
