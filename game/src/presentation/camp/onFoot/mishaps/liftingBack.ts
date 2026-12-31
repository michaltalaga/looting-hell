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

/** They take up who lies on the ground, by a step up to them, and lay them down on something low: how long each takes, in seconds, from when to when the hands are under them and no longer, and how far before their feet that is, in metres: so far that nobody stands in anybody until then, however stout the one and wherever the arms of the other lie (`liftedBackOn.test.ts`). The moves are made for it (`pipeline/handling/loot.py`). */
export const TAKES_UP = { clip: "carry-lift", lasts: 2.3, under: [1.0, 1.4], ahead: 0.88 } as const;
const LAYS_DOWN = { clip: "carry-lay", lasts: 1.9, under: [0.75, 1.0], ahead: 0.6 } as const;
/** Each of the two takes hold so far from the middle of whoever lies there, toward the head and toward the feet, in metres. */
const TAKE_HOLD = { front: 0.46, rear: -0.46 } as const;
/** On their way from the ends of the stretcher to the far side of whoever lies beside it they go round their head and their feet: so far ahead of its middle, in metres, until they are on that side. */
const ROUND = { front: 1.35, rear: -1.75 } as const;
/** The one behind it stands right before it and whoever lies there, so they step back so far before they turn, in metres. */
const STEPS_BACK = { front: 0, rear: 0.4 } as const;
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
  const onTheFarSide = TAKES_UP.ahead + Math.abs(lying.aside);
  const across = byBearer((bearer) => besideOf(middle, facingIt(bearer, lying.aside, onTheFarSide)));
  together.next((bearer, at) => goes[bearer](at, [by({ aside: onTheFarSide, ahead: ROUND[bearer] }), across[bearer]], across[bearer].turn, EMPTY_HANDED, STEPS_BACK[bearer]));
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
