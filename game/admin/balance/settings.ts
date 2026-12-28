import type { StudyOrder } from "../../balance/studies/studyBand.ts";

/** How thoroughly to look: longer makes what is found surer. */
export interface HowLong {
  readonly id: string;
  readonly label: string;
  readonly order: Pick<StudyOrder, "fights" | "campaigns" | "missions">;
}

const MISSIONS = 30;

export const HOW_LONG: readonly HowLong[] = [
  { id: "usual", label: "60 campaigns", order: { fights: 700, campaigns: 60, missions: MISSIONS } },
  { id: "quick", label: "A quick look, 20", order: { fights: 300, campaigns: 20, missions: MISSIONS } },
  { id: "thorough", label: "Surer, 200", order: { fights: 2000, campaigns: 200, missions: MISSIONS } },
];

/** The choices of how long to look; an address that names numbers of its own (`?fights=40&campaigns=4&missions=5`) has those alone, as the browser tests do. */
export function howLong(address: URLSearchParams): readonly HowLong[] {
  const [fights, campaigns, missions] = ["fights", "campaigns", "missions"].map((name) => Number(address.get(name)));
  if (!fights || !campaigns || !missions) return HOW_LONG;
  return [{ id: "asked", label: `${campaigns} campaigns`, order: { fights, campaigns, missions } }];
}
