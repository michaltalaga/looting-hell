import { lootingHellWorld } from "../balance/lootingHellWorld.ts";
import { studyBand } from "../balance/studies/studyBand.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { BalancePage } from "./balance/balancePage.ts";
import type { BrowserCrew } from "./balance/browserCrew.ts";
import { crewInBrowser } from "./balance/browserCrew.ts";
import { BrowserOpenSections } from "./editor/infrastructure/browserOpenSections.ts";
import { howLong } from "./balance/settings.ts";
import "./admin.css";
import "./balance/balance.css";

/** The balance page's composition root: the simulator, played by threads of this browser, one for each the computer has but the page's own. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const threads = Math.max(1, navigator.hardwareConcurrency - 1);
const hire = () => new Worker(new URL("./balanceWorker.ts", import.meta.url), { type: "module" });
let crew: BrowserCrew | null = null;

new BalancePage({
  title: "Looting Hell: balance",
  links: [{ label: "Content editor", href: "." }],
  warbands: LOOTING_HELL.warbandTypes,
  sections: new BrowserOpenSections(localStorage),
  howLong: howLong(new URLSearchParams(location.search)),
  study: (order, onStudied) => studyBand(crew ??= crewInBrowser(hire, threads), lootingHellWorld, order, onStudied),
  stop: () => {
    crew?.dismiss();
    crew = null;
  },
}).mount(root);
