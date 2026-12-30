import { eased, shareOf } from "../../../../domain/shares";
import type { Beside, Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import { POSES } from "../../road/poses";
import { EMPTY_HANDED } from "../bearing";
import type { Stands } from "../carrying";
import type { Deed, Two } from "../carrying/deed";
import { Together } from "../carrying/together";
import type { Gait } from "../rooms";
import { LADEN } from "../rooms";
import type { Spilled } from "../settingDown/tipped";
import type { Bearer } from "../stretcher";
import { byBearer, LIES, middleOf } from "../stretcher";
import { plays } from "../walking";

/** They take up who lies on the ground, and lay them down on something low: how long each takes, in seconds, from when to when the hands are under them and no longer, and how far before their feet that is, in metres. The moves are made for it (`pipeline/handling/loot.py`). */
export const TAKES_UP = { clip: "carry-lift", lasts: 2.3, under: [1.0, 1.4], ahead: 0.5 } as const;
const LAYS_DOWN = { clip: "carry-lay", lasts: 1.9, under: [0.75, 1.0], ahead: 0.6 } as const;
/** Each of the two takes hold so far from the middle of whoever lies there, toward the head and toward the feet, in metres. */
const TAKE_HOLD = { front: 0.46, rear: -0.46 } as const;
/** On their way between the ends of the stretcher and the far side of whoever lies beside it they go round their head and their feet, by here, so far from its middle to that side and ahead, in metres. */
const ROUND = { front: { aside: 1, ahead: 1.35 }, rear: { aside: 1, ahead: -1.55 } } as const;
/** And back past the ends of its poles by here. */
const PAST_THE_POLES = { front: { aside: 0.72, ahead: 1.15 }, rear: { aside: 0.72, ahead: -1.3 } } as const;

/** How one goes with both arms round somebody, whatever they hold otherwise left out. */
const BEARING: Gait = { ...LADEN, stands: { ...LADEN.stands, holds: false, loaded: false } };

export const LIFTING_MOVES: readonly string[] = [TAKES_UP.clip, LAYS_DOWN.clip, BEARING.stands.clip, BEARING.walk, POSES.stand.clip, EMPTY_HANDED.walk];

/** Where they stand to take somebody up who lies so far to the left of the stretcher's middle, or to the right for less than 0: on the far side, facing it. */
export function besideWhoLies(middle: Standing, aside: number): Stands {
  const { front, rear } = byBearer((bearer) => besideOf(middle, facingIt(bearer, aside, TAKES_UP.ahead + Math.abs(aside))));
  return { from: rear, to: front };
}

/** On the side somebody lies on, so far from the stretcher's middle, facing it. */
const facingIt = (bearer: Bearer, aside: number, far: number): Beside => ({ x: Math.sign(aside) * far, out: TAKE_HOLD[bearer] - LIES.aside, turn: -90 * Math.sign(aside) });

/**
 * They put the stretcher down, go round whoever lies beside it, take them up from the ground between them, step up to the
 * stretcher, lay them down on it, and take it up again. `lying`: how that one lies there until then.
 */
export function liftsBack({ places, goes }: Two, lying: Spilled): Deed {
  const middle = middleOf(places);
  const side = Math.sign(lying.aside);
  const by = ({ aside, ahead }: { readonly aside: number; readonly ahead: number }) => besideOf(middle, { x: side * aside, out: ahead, turn: 0 });
  const together = new Together({ places, goes });
  together.lowers();
  together.standUp();
  const across = byBearer((bearer) => besideOf(middle, facingIt(bearer, lying.aside, TAKES_UP.ahead + Math.abs(lying.aside))));
  together.next((bearer, at) => goes[bearer](at, [by(ROUND[bearer]), across[bearer]], across[bearer].turn, EMPTY_HANDED));
  const takesUp = together.next((_, at) => plays(at, TAKES_UP.clip, TAKES_UP.lasts));
  const before = byBearer((bearer) => besideOf(middle, facingIt(bearer, lying.aside, LAYS_DOWN.ahead)));
  const carries = together.next((bearer, at) => goes[bearer](at, [before[bearer]], before[bearer].turn, BEARING));
  const laysDown = together.next((_, at) => plays(at, LAYS_DOWN.clip, LAYS_DOWN.lasts));
  together.next((bearer, at) => goes[bearer](at, [by(PAST_THE_POLES[bearer]), places[bearer]], places[bearer].turn, EMPTY_HANDED));
  together.takeUp();
  const during = (seconds: number, from: number, [begins, ends]: readonly [number, number]) => eased(shareOf(seconds, from + begins, from + ends));
  return {
    lasts: together.lasts,
    at(seconds) {
      const borne = during(seconds, takesUp, TAKES_UP.under) * (1 - during(seconds, laysDown, LAYS_DOWN.under));
      const isLost = seconds < laysDown + LAYS_DOWN.under[1];
      // In their arms it no longer matters where they lay.
      const rider = seconds < carries ? { ...lying, borne } : { ...lying, slid: 0, turnedOver: 0, loose: 0, borne };
      return { stances: together.at(seconds), held: together.held(seconds), isLost, tips: { leans: 0, turnedOver: 0, rider } };
    },
  };
}
