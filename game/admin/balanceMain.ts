import { lootingHellWorld } from "../balance/lootingHellWorld.ts";
import { studyBand } from "../balance/studies/studyBand.ts";
import { Tooltip } from "../src/presentation/dom/tooltip/tooltip.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { BalancePage } from "./balance/balancePage.ts";
import { pageCrew } from "./balance/pageCrew.ts";
import { BrowserOpenSections } from "./editor/infrastructure/browserOpenSections.ts";
import { editorTips } from "./editor/view/editorTips.ts";
import { howLong } from "./balance/settings.ts";
import "./admin.css";
import "./balance/balance.css";

/** The balance page's composition root: the simulator, played by threads of this browser. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
new Tooltip(document, editorTips);

const crew = pageCrew();

new BalancePage({
  title: "Looting Hell: balance",
  links: [{ label: "Content editor", href: "." }, { label: "Simulate a mission", href: "simulate.html" }],
  warbands: LOOTING_HELL.warbandTypes,
  sections: new BrowserOpenSections(localStorage),
  howLong: howLong(new URLSearchParams(location.search)),
  study: async (order, onStudied) => studyBand(await crew.get(), lootingHellWorld, order, onStudied),
  stop: () => crew.dismiss(),
}).mount(root);
