import { Engine } from "@babylonjs/core";
import type { TrialMood } from "./composition/composeTrial";
import { bandSizeFrom, composeTrial, FIRST_TRIAL_LOOK, moodFrom, placeFrom, TRIAL_BAND_SIZES, TRIAL_CHOICES, TRIAL_MOODS, trialLooks, trialPlaces } from "./composition/composeTrial";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";
import { modelCatalogue } from "./presentation/battle/modelCatalogue";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { el } from "./presentation/dom/elements";
import { startingStyle } from "./presentation/battle/stylePicker";
import { addressWith } from "./presentation/battle/tactics/addressWith";
import { bandSizePicker } from "./presentation/battle/tactics/bandSizePicker";
import { moodPicker } from "./presentation/battle/tactics/moodPicker";
import { openingOnBand } from "./presentation/battle/tactics/openingView";
import { placePicker } from "./presentation/battle/tactics/placePicker";
import { TacticsScreen } from "./presentation/battle/tactics/tacticsScreen";
import "./presentation/battle/tactics/trialBattle.css";

/** The trial battle's page: the figures on trial fight on the hex board, apart from any campaign, and each battle left leads to a new one. */

const SETTINGS_PREFIX = "looting-hell.";
/** The trial's own settings, so that trying a look here leaves the hex battle's as it was. */
const TRIAL_LOOK_SETTING = "trial-battle-look";
const TRIAL_MOOD_SETTING = "trial-battle-mood";
const SEED_RANGE = 4_294_967_296;
/** Phones have three or more dots to a page pixel: past two a side the eye gains nothing and the graphics card draws twice as much. */
const MOST_DOTS_A_PIXEL = 2;

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
const { search } = window.location;
const files = siteModelFiles((url) => fetch(url));
const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const looks = trialLooks({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files), settings }, openingOnBand(window.innerWidth, window.innerHeight));
const mood = moodFrom(search, settings.read(TRIAL_MOOD_SETTING));
const look = startingStyle(looks[mood], new URLSearchParams(search).get("look"), settings.read(TRIAL_LOOK_SETTING) ?? FIRST_TRIAL_LOOK);
const screen = new TacticsScreen(root, (canvas) => new Engine(canvas, true, { stencil: true, limitDeviceRatio: MOST_DOTS_A_PIXEL }, true), look);
const fightersASide = bandSizeFrom(search);
const place = placeFrom(search);
const choices = root.appendChild(el("div", { className: "trial-choices" }));
showIn(mood);
const trial = composeTrial({
  fightersASide,
  place,
  view: screen,
  random: new SeededRandom(seedFrom(search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE))),
  finish: () => window.location.reload(),
});
screen.connect(trial);
trial.battle.start();

/** Shows the battle in this mood, and the choices with it: the other places' pictures are in the same one. */
function showIn(mood: TrialMood): void {
  screen.offerLooks(looks[mood], (id) => settings.write(TRIAL_LOOK_SETTING, id));
  choices.replaceChildren(
    moodPicker(TRIAL_MOODS, mood, (chosen) => {
      settings.write(TRIAL_MOOD_SETTING, chosen);
      // The address may ask for a mood too: from now on for this one, or the next battle would go back.
      window.history.replaceState(null, "", addressWith(window.location.search, TRIAL_CHOICES.mood, chosen));
      showIn(chosen);
    }),
    placePicker(trialPlaces(mood), place.id, (id) => addressWith(window.location.search, TRIAL_CHOICES.place, id)),
    bandSizePicker(TRIAL_BAND_SIZES, fightersASide, (size) => addressWith(window.location.search, TRIAL_CHOICES.size, String(size))),
  );
}
