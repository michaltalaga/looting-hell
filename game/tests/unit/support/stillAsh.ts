import type { Ash, SplashEnvironment } from "../../../src/presentation/battle/splash/battleSplash";
import { OnPage } from "../../../src/presentation/dom/ui/kinds/drawing";

/** The surroundings of a battle's titles where nothing is drawn of their ash. */
export const stillAsh = (ash: Partial<Ash> = {}): SplashEnvironment => ({
  still: false,
  ash: () => ({ drawn: new OnPage(document.createElement("canvas")), burst: () => undefined, stop: () => undefined, ...ash }),
});
