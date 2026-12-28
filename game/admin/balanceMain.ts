import { threadsFor } from "../balance/crew/crew.ts";
import { lootingHellWorld } from "../balance/lootingHellWorld.ts";
import { studyBand } from "../balance/studies/studyBand.ts";
import { Tooltip } from "../src/presentation/dom/tooltip/tooltip.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { BALANCE_PLAYER_API } from "./balance/api.ts";
import { BalancePage } from "./balance/balancePage.ts";
import { battlesFoughtBy } from "./balance/battlesInBrowser.ts";
import { crewInBrowser, CrewWhenNeeded } from "./balance/browserCrew.ts";
import { BrowserOpenSections } from "./editor/infrastructure/browserOpenSections.ts";
import { HttpApi } from "./editor/infrastructure/httpApi.ts";
import { editorTips } from "./editor/view/editorTips.ts";
import { howLong } from "./balance/settings.ts";
import "./admin.css";
import "./balance/balance.css";

/** The balance page's composition root: the simulator, played by threads of this browser on half of the computer's cores. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
new Tooltip(document, editorTips);

const threads = threadsFor(navigator.hardwareConcurrency);
const server = new HttpApi(BALANCE_PLAYER_API, (url, init) => fetch(url, init));
/** All threads run one program, loaded once (`balanceWorker.ts` in one file). */
const crew = new CrewWhenNeeded(async () => {
  const code = await server.askFor("program", server.url());
  const [program, name] = [URL.createObjectURL(new Blob([code], { type: "text/javascript" })), await battlesFoughtBy(code)];
  return crewInBrowser(() => new Worker(program, { type: "module", name }), threads);
});

new BalancePage({
  title: "Looting Hell: balance",
  links: [{ label: "Content editor", href: "." }],
  warbands: LOOTING_HELL.warbandTypes,
  sections: new BrowserOpenSections(localStorage),
  howLong: howLong(new URLSearchParams(location.search)),
  study: async (order, onStudied) => studyBand(await crew.get(), lootingHellWorld, order, onStudied),
  stop: () => crew.dismiss(),
}).mount(root);
