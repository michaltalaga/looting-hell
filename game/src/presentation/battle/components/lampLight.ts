import type { BattleBearers, BattleComponents, BattleSystem } from "./components";

/** How strong the light on somebody is who is near a lamp, and further off, and what share of its reach away from it that begins: steps, as light falls in rings in pixel art. */
const NEAR_BY = 1;
const FURTHER_OFF = 0.77;
const NEAR_BY_WITHIN = 0.6;

/** Finds which lamp or fire lights whom, by what shines and who catches light, and says from which side it falls on them: of several the one whose light is strongest there. */
export class LampLight implements BattleSystem {
  follow(bearers: BattleBearers): void {
    const lamps = bearers.bearing("shines").map(({ says }) => says);
    for (const { bearer, says } of bearers.bearing("catchesLight")) bearers.put(bearer.id, "lit", litBy(lamps, says));
  }
}

function litBy(lamps: readonly BattleComponents["shines"][], { at }: BattleComponents["catchesLight"]): BattleComponents["lit"] | null {
  let best: BattleComponents["shines"] | null = null;
  let nearest = 1;
  for (const lamp of lamps) {
    const share = lamp.at.subtract(at).length() / lamp.reach;
    if (share < nearest) [best, nearest] = [lamp, share];
  }
  return best && { at, toward: best.at.subtract(at).normalize(), colour: best.colour, strength: nearest < NEAR_BY_WITHIN ? NEAR_BY : FURTHER_OFF };
}
