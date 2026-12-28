import { SeededRandom } from "../infrastructure/random/seededRandom";
import type { SplashEnvironment } from "../presentation/battle/splash/battleSplash";
import { PageAsh } from "../presentation/dom/battle/pageAsh";
import { prefersStillness } from "../presentation/dom/prefersStillness";

/** The ash falls the same way each time: dice of their own, so that showing a splash never changes a battle. */
const ASH_SEED = 1;

/** What a battle's splashes need, from the browser. */
export function browserSplash(view: Window): SplashEnvironment {
  const still = prefersStillness(view);
  const drawnBy = { random: new SeededRandom(ASH_SEED), frames: { next: (callback: (timeMs: number) => void) => view.requestAnimationFrame(callback) }, still };
  return { still, ash: () => new PageAsh(drawnBy) };
}
