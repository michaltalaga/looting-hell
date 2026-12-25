import type { Page } from "@playwright/test";

// Quick battles say nothing of who struck whom. To test what is shown of battles fought turn by turn without fighting
// one, which takes minutes on the CPU, their steps are given blows as the page reads them.

interface FoughtStep {
  readonly events: readonly { readonly type: string; readonly aftermath?: { readonly fighters: readonly { readonly fighterId: string }[] } }[];
}

const FOE = "foe";
const FOE_WOUNDS = 1000;
const FIGHTER_WOUNDS = 20;

/** Has every battle of the game open on this page read as fought turn by turn: each fighter strikes once more than the one after, and the last fells an enemy. */
export async function noteBlows(page: Page): Promise<void> {
  await page.route("**/api/games/*/steps", async (route) => {
    const response = await route.fetch();
    const { steps } = (await response.json()) as { steps: readonly FoughtStep[] };
    await route.fulfill({ response, json: { steps: steps.map(withBlows) } });
  });
}

function withBlows(step: FoughtStep): FoughtStep {
  const fighters = step.events.find(({ type }) => type === "battleRecorded")?.aftermath?.fighters.map(({ fighterId }) => fighterId);
  return fighters ? { ...step, events: [...step.events, { type: "battleFought", course: { sideId: "ours", events: [opening(fighters), ...fighters.flatMap((id, index) => blowsOf(id, fighters.length - index))] } } as FoughtStep["events"][number]] } : step;
}

function opening(fighters: readonly string[]) {
  const standing = (id: string, sideId: string, woundsLeft: number) => ({ id, sideId, woundsLeft, at: { x: 0, z: 0 }, facing: 0 });
  return { type: "battleOpened", battle: { takedowns: {}, activation: null, battle: { fighters: [...fighters.map((id) => standing(id, "ours", FIGHTER_WOUNDS)), standing(FOE, "theirs", FOE_WOUNDS)] } } };
}

function blowsOf(attackerId: string, times: number) {
  const strike = [
    { type: "walked", fighterId: attackerId, steps: 2, route: [{ x: 1, z: 1 }] },
    { type: "strikeRolled", attackerId, defenderId: FOE, weaponName: "Cleaver", attacks: 3, hits: 2, criticals: 1, wounds: 7 },
    { type: "struck", attackerId, defenderId: FOE, weaponId: "cleaver", result: "hit", wounds: 7 },
    { type: "struck", attackerId: FOE, defenderId: attackerId, weaponId: "cleaver", result: "hit", wounds: 2 },
  ];
  return [...Array.from({ length: times }, () => strike).flat(), ...(times === 1 ? [{ type: "fighterDown", fighterId: FOE, by: attackerId }] : [])];
}
