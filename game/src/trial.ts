import { Engine } from "@babylonjs/core";
import { bandSizeFrom, composeTrial, FIRST_TRIAL_LOOK, placeFrom, TRIAL_BAND_SIZES, TRIAL_CHOICES, TRIAL_PLACES, trialLooks } from "./composition/composeTrial";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";
import { modelCatalogue } from "./presentation/battle/modelCatalogue";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { el } from "./presentation/dom/elements";
import { startingStyle } from "./presentation/battle/stylePicker";
import { addressWith } from "./presentation/battle/tactics/addressWith";
import { bandSizePicker } from "./presentation/battle/tactics/bandSizePicker";
import { lookAtBand } from "./presentation/battle/tactics/openingView";
import { placePicker } from "./presentation/battle/tactics/placePicker";
import { TacticsScreen } from "./presentation/battle/tactics/tacticsScreen";
import "./presentation/battle/tactics/trialBattle.css";

/** The trial battle's page: the figures on trial fight on the hex board, apart from any campaign, and each battle left leads to a new one. */

const SETTINGS_PREFIX = "looting-hell.";
/** The trial's own setting, so that trying a look here leaves the hex battle's as it was. */
const TRIAL_LOOK_SETTING = "trial-battle-look";
const SEED_RANGE = 4_294_967_296;
/** Phones have three or more dots to a page pixel: past two a side the eye gains nothing and the graphics card draws twice as much. */
const MOST_DOTS_A_PIXEL = 2;

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
const { search } = window.location;
const files = siteModelFiles((url) => fetch(url));
const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const looks = trialLooks({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files), settings });
const look = startingStyle(looks, new URLSearchParams(search).get("look"), settings.read(TRIAL_LOOK_SETTING) ?? FIRST_TRIAL_LOOK);
const screen = new TacticsScreen(root, (canvas) => new Engine(canvas, true, { stencil: true, limitDeviceRatio: MOST_DOTS_A_PIXEL }, true), look);
screen.offerLooks(looks, (id) => settings.write(TRIAL_LOOK_SETTING, id));
const fightersASide = bandSizeFrom(search);
const place = placeFrom(search);
root.append(
  el(
    "div",
    { className: "trial-choices" },
    placePicker(TRIAL_PLACES, place.id, (id) => addressWith(search, TRIAL_CHOICES.place, id)),
    bandSizePicker(TRIAL_BAND_SIZES, fightersASide, (size) => addressWith(search, TRIAL_CHOICES.size, String(size))),
  ),
);
const trial = composeTrial({
  fightersASide,
  place,
  view: screen,
  random: new SeededRandom(seedFrom(search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE))),
  finish: () => window.location.reload(),
});
screen.connect(trial);
trial.battle.start();
openOnBand();

/** Once the board is drawn, and so framed whole, moves in on the band. */
function openOnBand(): void {
  if (screen.stage.isReady) lookAtBand(screen.stage, window.innerWidth, window.innerHeight);
  else requestAnimationFrame(openOnBand);
}
