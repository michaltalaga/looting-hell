import { eased, shareOf } from "../../../domain/shares";
import type { Deed } from "../../camp/onFoot/deeds";
import type { Gait } from "../../camp/onFoot/rooms";
import type { Pose } from "../../camp/road/poses";

// The Undertaker's moves with his stick and his ledger, made by `pipeline/handling/measuring.py`, whose measures and moments are repeated here.

/** How he goes about as he measures people: the stick upright in his hand, the ledger under his arm. */
export const WITH_HIS_STICK: Gait = { stands: { clip: "measure-stand", holds: true, raised: 0 }, walk: "measure-walk", rounds: 1.5 };

/** His ledger comes down over a head, from so high to so low in all of the move, as his hand holds it, in metres and seconds; it is so thick from there down. */
const COMES_DOWN = { clip: "measure", from: 2, to: 1.56, takes: 1.6, thick: 0.026 } as const;
/** The stick is set down beside somebody, the ledger lifted over their head, lowered onto it, lifted off it twice by so much of the move and let down again, held there, lifted off it as high as it was before, and taken away, in seconds. */
const MEASURES = { setsDown: 0.2, lifts: 0.6, taps: 0.3, by: 0.12, holds: 0.7, takesOff: 0.5, takesAway: 0.5 } as const;
const TAPS = 2;
/** He writes a line of the move that has him write two, his quill heard at these moments, and has the name down by then. */
const WRITES = { clip: "write-down", lasts: 4.9, takes: 2.6, scratches: [0.1, 0.6, 1.1], down: 1.7 } as const;
/** He strikes somebody out with two strokes, and sighs. */
const CROSSES_OUT = { clip: "cross-out", takes: 3.6, scratches: [0.75, 1.4], struck: 1.6 } as const;

/** All the poses he takes there besides walking, for whoever makes them ready. */
export const HIS_POSES: readonly Pose[] = [WITH_HIS_STICK.stands, ...[COMES_DOWN.clip, WRITES.clip, CROSSES_OUT.clip].map((clip): Pose => ({ clip, holds: true, raised: 0 }))];

/** Measures somebody whose crown is so high now over the ground he stands on, in metres, asked anew at every moment, as it rises and falls with their breath and the ledger on it: `stick` as that comes down on the ground, `known` once he knows how long they are. */
export function measuring(crown: () => number, stick: () => void, known: () => void): Deed {
  const { clip, from, to, takes, thick } = COMES_DOWN;
  const { setsDown, lifts, taps, by, holds, takesOff, takesAway } = MEASURES;
  /** How far through the move the ledger lies on their head as it is now. */
  const onCrown = () => shareOf(from - thick - crown(), 0, from - to);
  const lowered = lifts + onCrown() * takes;
  const tapped = lowered + TAPS * taps;
  const lifted = tapped + holds;
  const leaves = lifted + takesOff;
  /** How far through the move the ledger is: over the head, on it, and off it again for a moment at each tap. */
  const lowAt = (seconds: number): number => {
    if (seconds >= lifted) return onCrown() * (1 - eased(shareOf(seconds, lifted, leaves)));
    const tap = seconds > lowered && seconds < tapped ? Math.abs(Math.sin((Math.PI * (seconds - lowered)) / taps)) : 0;
    return Math.max(0, onCrown() * eased(shareOf(seconds, lifts, lowered)) - by * tap);
  };
  const shareAt = (seconds: number) => eased(shareOf(seconds, 0, lifts)) * (1 - eased(shareOf(seconds, leaves, leaves + takesAway)));
  return {
    takes: leaves + takesAway,
    at: (seconds) => ({ pose: { ...WITH_HIS_STICK.stands, over: [{ clip, at: lowAt(seconds), share: shareAt(seconds) }] } }),
    ends: WITH_HIS_STICK.stands,
    turns: [{ after: setsDown, so: stick }, { after: tapped, so: known }],
  };
}

/** Writes somebody down: `scratch` each time his quill runs over the page, `done` once they are on it. */
export const writingDown = (scratch: () => void, done: () => void): Deed => onThePage(WRITES, WRITES.lasts, scratch, { after: WRITES.down, so: done });

/** Strikes somebody out again. */
export const crossingOut = (scratch: () => void, done: () => void): Deed => onThePage(CROSSES_OUT, CROSSES_OUT.takes, scratch, { after: CROSSES_OUT.struck, so: done });

/** `lasts`: how long all of the move takes, of which he does so much. */
const onThePage = ({ clip, takes, scratches }: { readonly clip: string; readonly takes: number; readonly scratches: readonly number[] }, lasts: number, scratch: () => void, done: Deed["turns"][number]): Deed => ({
  takes,
  at: (seconds) => ({ pose: { clip, holds: true, raised: 0, at: seconds / lasts } }),
  ends: WITH_HIS_STICK.stands,
  turns: [...scratches.map((after) => ({ after, so: scratch })), done],
});
