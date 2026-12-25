import { SeededRandom } from "../infrastructure/random/seededRandom";
import type { SplashEnvironment } from "../presentation/battle/splash/battleSplash";

/** The ash falls the same way each time: dice of their own, so that showing a splash never changes a battle. */
const ASH_SEED = 1;

/** What a battle's splashes need, from the browser. */
export function browserSplash(view: Window): SplashEnvironment {
  return {
    random: new SeededRandom(ASH_SEED),
    frames: { next: (callback) => view.requestAnimationFrame(callback) },
    still: view.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
}
