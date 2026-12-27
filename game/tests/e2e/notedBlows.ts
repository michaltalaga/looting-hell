import type { Page } from "@playwright/test";

// Quick battles say nothing of who struck whom. To test what is shown of battles fought turn by turn without fighting
// one, which takes minutes on the CPU, their steps are given blows as the page reads them.

interface Fought {
  readonly fighterId: string;
  readonly name: string;
  readonly takenOutBy: string | null;
}

interface FoughtStep {
  readonly events: readonly { readonly type: string; readonly aftermath?: { readonly fighters: readonly Fought[] } }[];
}

const FOE = { fighterId: "foe", name: "Horned warden" };
const FOES = [FOE, { fighterId: "imp-1", name: "Imp" }, { fighterId: "imp-2", name: "Imp" }];
const FOE_WOUNDS = 1000;
const FIGHTER_WOUNDS = 20;

/** Has every battle of the game open on this page read as fought turn by turn: each fighter strikes the warden once more than the one after, and the last fells him, who has felled whoever fell. */
export async function noteBlows(page: Page): Promise<void> {
  await page.route("**/api/games/*/steps", async (route) => {
    const response = await route.fetch();
    const { steps } = (await response.json()) as { steps: readonly FoughtStep[] };
    await route.fulfill({ response, json: { steps: steps.map(withBlows) } });
  });
}

function withBlows(step: FoughtStep): FoughtStep {
  const fighters = step.events.find(({ type }) => type === "battleRecorded")?.aftermath?.fighters;
  return fighters ? { ...step, events: [...step.events, { type: "battleFought", course: { sideId: "ours", events: [opening(fighters), ...fighters.flatMap((fighter, index) => blowsOf(fighter, fighters.length - index))] } } as FoughtStep["events"][number]] } : step;
}

function opening(fighters: readonly Fought[]) {
  const standing = ({ fighterId: id, name }: Pick<Fought, "fighterId" | "name">, sideId: string, woundsLeft: number) => ({ id, name, sideId, woundsLeft, at: { x: 0, z: 0 }, facing: 0 });
  return { type: "battleOpened", battle: { takedowns: {}, activation: null, battle: { fighters: [...fighters.map((fighter) => standing(fighter, "ours", FIGHTER_WOUNDS)), ...FOES.map((foe) => standing(foe, "theirs", FOE_WOUNDS))] } } };
}

function blowsOf({ fighterId: attackerId, takenOutBy }: Fought, times: number) {
  const defenderId = FOE.fighterId;
  const strike = [
    { type: "walked", fighterId: attackerId, steps: 2, route: [{ x: 1, z: 1 }] },
    { type: "strikeRolled", attackerId, defenderId, weaponName: "Cleaver", attacks: 3, hits: 2, criticals: 1, wounds: 7 },
    { type: "struck", attackerId, defenderId, weaponId: "cleaver", result: "hit", wounds: 7 },
    { type: "struck", attackerId: defenderId, defenderId: attackerId, weaponId: "cleaver", result: "hit", wounds: 2 },
  ];
  return [
    ...Array.from({ length: times }, () => strike).flat(),
    ...(takenOutBy === null ? [] : [{ type: "fighterDown", fighterId: attackerId, by: defenderId }]),
    ...(times === 1 ? [{ type: "fighterDown", fighterId: defenderId, by: attackerId }] : []),
  ];
}
