import { startingChoice } from "./application/options/choiceOption";
import { adminAccess } from "./composition/adminAccess";
import { adminOptions } from "./composition/adminOptions";
import { TILES_FOR } from "./composition/battleGrounds";
import { battleLooks, battleScreen } from "./composition/battleScreen";
import { browserSettings } from "./composition/browserSettings";
import { composeCursor } from "./composition/composeCursor";
import { composeOptions } from "./composition/composeOptions";
import { battleSplashes, composeSound, hearBattle } from "./composition/composeSound";
import { bandSizeFrom, behindFrom, composeTrial, firstFrom, moodFrom, placeFrom, TRIAL_BAND_SIZES, TRIAL_CHOICES, TRIAL_MOODS, trialPlaces } from "./composition/composeTrial";
import type { Mood } from "./composition/looksByMood";
import { MOVEMENT_CHOICE, movementOn, movementsOn } from "./composition/movements";
import { THEME } from "./composition/theme";
import { fetchFromSite, openPage, pageRandom } from "./page";
import { FLAT } from "./presentation/battle/babylon/pixel/pixelLens";
import { addressWith } from "./presentation/battle/tactics/addressWith";
import { linkPicker } from "./presentation/battle/tactics/linkPicker";
import { moodPicker } from "./presentation/battle/tactics/moodPicker";
import { placePicker } from "./presentation/battle/tactics/placePicker";
import { markPage } from "./presentation/dom/markLook";
import { box } from "./presentation/ui/pieces";
import { siteFiles } from "./siteFiles";
import { siteMoves } from "./siteMoves";
import "./presentation/battle/tactics/trialBattle.css";

/** The trial battle's page: fighters picked for it fight, freely or on hexes, apart from any campaign, and each battle left leads to a new one. */

/** The trial's own settings, so that trying a look here leaves the hex battle's as it was. */
const TRIAL_LOOK_SETTING = "trial-battle-look";
const TRIAL_MOOD_SETTING = "trial-battle-mood";

const root = openPage();
const { search } = window.location;
const settings = browserSettings(window);
const place = placeFrom(search);
const field = { props: THEME.battlefield?.props ?? [], terrains: [place] };
const movement = movementOn(field, new URLSearchParams(search).get(MOVEMENT_CHOICE));
const [looks, isAdmin] = await Promise.all([battleLooks(siteFiles, siteMoves, { lens: FLAT, tilesOf: TILES_FOR[movement] }), adminAccess(window.location, fetchFromSite).isAdmin()]);
const mood = moodFrom(search, settings.read(TRIAL_MOOD_SETTING));
const look = startingChoice(looks[mood], new URLSearchParams(search).get("look"), settings.read(TRIAL_LOOK_SETTING));
const fightersASide = bandSizeFrom(search);
/** Its looks are chosen on the page itself, as there are more here to compare than the game has. */
const { pace, cursorSize, sound } = composeOptions(settings);
markPage(document.documentElement, look.id);
composeCursor(document, { cursorSize });
const sounds = composeSound(window, sound);
const { screen } = battleScreen(root, { look, place: place.name, announce: battleSplashes(sounds)(), options: { pace, cursorSize, sound } });
showIn(mood);
const trial = composeTrial({
  fightersASide,
  first: firstFrom(search),
  against: firstFrom(search, "against"),
  behind: behindFrom(search),
  place,
  movement,
  view: screen,
  random: pageRandom(),
  pace: () => pace.chosen,
  goesBack: adminOptions(isAdmin).goesBack,
  finish: () => window.location.reload(),
});
hearBattle(screen, trial, sounds);
trial.battle.start();

/** Shows the battle in this mood, and the choices with it: the other places' pictures are in the same one. */
function showIn(mood: Mood): void {
  const addressAsking = (choice: string) => (id: string) => addressWith(window.location.search, choice, id);
  const movements = movementsOn(field);
  screen.offerLooks(looks[mood], (id) => {
    markPage(document.documentElement, id);
    settings.write(TRIAL_LOOK_SETTING, id);
  });
  const choices = [
    moodPicker(TRIAL_MOODS, mood, (chosen) => {
      settings.write(TRIAL_MOOD_SETTING, chosen);
      // The address may ask for a mood too: from now on for this one, or the next battle would go back.
      window.history.replaceState(null, "", addressWith(window.location.search, TRIAL_CHOICES.mood, chosen));
      showIn(chosen);
    }),
    placePicker(trialPlaces(mood), place.id, addressAsking(TRIAL_CHOICES.place)),
    linkPicker({ what: "Fighters a side", label: "A side", choices: TRIAL_BAND_SIZES.map((size) => ({ id: String(size), name: String(size) })), chosen: String(fightersASide), addressOf: addressAsking(TRIAL_CHOICES.size) }),
    ...(movements.length > 1 ? [linkPicker({ what: "How fighters move", choices: movements, chosen: movement, addressOf: addressAsking(MOVEMENT_CHOICE) })] : []),
  ];
  screen.layBesides((place) => ({ ...box({ name: "trial-choices" }, ...choices), place }));
}
