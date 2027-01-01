import { lootingHellWorld } from "../balance/lootingHellWorld.ts";
import { studyOneMission } from "../balance/studies/oneMission.ts";
import { browserSettings } from "../src/composition/browserSettings.ts";
import { FIGURE_SETS } from "../src/composition/figureSets.ts";
import { GAME_LOOKS } from "../src/composition/gameLooks.ts";
import { portraitName } from "../src/presentation/battle/portraitName.ts";
import { Tooltip } from "../src/presentation/dom/tooltip/tooltip.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { PORTRAITS } from "../src/themes/lootingHell/portraits.ts";
import { KeptTryOut } from "./balance/mission/keptTryOut.ts";
import { levelStarts } from "./balance/mission/levels.ts";
import { MissionPage } from "./balance/mission/missionPage.ts";
import { howManyTimes } from "./balance/mission/times.ts";
import { pageCrew } from "./balance/pageCrew.ts";
import { BrowserOpenSections } from "./editor/infrastructure/browserOpenSections.ts";
import { editorTips } from "./editor/view/editorTips.ts";
import "./admin.css";
import "./balance/balance.css";
import "./balance/mission/mission.css";

/** The composition root of the page that simulates one mission: the simulator, played by threads of this browser. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
new Tooltip(document, editorTips);

const crew = pageCrew();
const world = lootingHellWorld([]);
/** Fighters as the game's own look draws them. */
const figureOf = FIGURE_SETS[GAME_LOOKS[0].figures];

new MissionPage({
  title: "Looting Hell: simulate a mission",
  links: [{ label: "Content editor", href: "." }, { label: "Balance", href: "balance.html" }],
  theme: LOOTING_HELL,
  levels: levelStarts(world.context(world.dice(1)).ruleset.advancement),
  times: howManyTimes(new URLSearchParams(location.search)),
  portraitOf: ({ figure }) => {
    const drawn = figure ? figureOf(figure) : null;
    return drawn ? PORTRAITS.get(portraitName(drawn)) ?? null : null;
  },
  sections: new BrowserOpenSections(localStorage),
  kept: new KeptTryOut(browserSettings(window)),
  study: async (order, onPlayed) => studyOneMission(await crew.get(), lootingHellWorld, order, onPlayed),
  stop: () => crew.dismiss(),
}).mount(root);
