import { fractionOf } from "../../../../battle/fraction";
import type { Found } from "../../../components/bearers";
import { refuses } from "../../../loot/handing";
import type { Placement } from "../../../road/arrangeBand";
import type { PoseLayer } from "../../../road/poses";
import { POSES } from "../../../road/poses";
import { standing, stays } from "../../walking";
import type { Places } from "../rows";
import { inRows } from "../rows";
import { DROLLERIES } from "../whatGoesWrong";
import { AT_THE_DESK, ATTENDS, DECLARING_MOVES, looksUp, refusesLaden, STAMP_FALLS, stamps } from "./declaring";
import type { Arriving, Caller, GateStop, Host, Playing, StopFor } from "./gateStop";
import { upTo } from "./steppingUp";

/** The others stand round it, up the road, where they come from: the nearest so far from whoever sits there, in metres, and from here to here round them, in degrees from the way they face. */
const ROUND = { nearest: 2.6, ways: [-20, 115] } as const;
/** The question has been read after so long, though it stays up for longer; it is stamped so long after the answer has been given, which is looked at for so long, in seconds. */
const READ = 1.4;
const SILENCE = 0.5;
const LOOKED_AT = 1.2;
/** The others look at the sky as soon as they hear the question, wherever they are by then, each at a moment of their own within so long, in seconds. */
const LOOK_AWAY = { after: 0.3, within: 0.7 } as const;

/** What the customs need of the camp: where whoever asks sits, what they say, and who of the band steps up to them. */
interface Needs extends Pick<Arriving, "goings" | "goods" | "speech" | "hear" | "walkers"> {
  readonly officer: Placement;
  readonly says: Found<"inspects">["says"];
  readonly caller: string;
}

/** Somebody asks whether the band has anything to declare, as soon as whoever speaks for it stands before them. They say no, everybody else looks at the sky, whatever they have in their arms, and that is stamped. */
export class CustomsStop implements GateStop {
  readonly hosts: readonly Host[];
  readonly caller: Caller;
  readonly round: Places;
  private readonly needs: Needs;
  /** When they were asked; null before that. */
  private asked: number | null = null;

  constructor(needs: Needs) {
    this.needs = needs;
    const { officer, caller } = needs;
    this.hosts = [{ id: officer.id, at: officer, doing: ATTENDS, shows: AT_THE_DESK }];
    this.caller = { id: caller, places: upTo(officer), shows: this.isLaden(caller) ? [] : [POSES.refuse] };
    this.round = inRows(officer, ROUND.nearest, ROUND.ways);
  }

  movesOf(id: string): readonly string[] {
    const { officer, caller, walkers } = this.needs;
    if (id === officer.id) return DECLARING_MOVES.stamps;
    if (id === caller) return DECLARING_MOVES.answers;
    return walkers.includes(id) ? DECLARING_MOVES.looksAway : [];
  }

  play({ now, ...there }: Playing): number {
    const { officer, says, caller, goods, speech, hear } = this.needs;
    const [host, speaker] = [there.performerOf(officer.id), there.performerOf(caller)];
    if (!host || !speaker) return now;
    this.asked = now;
    speech.say([{ by: officer.id, words: says.asks }]);
    const answers = now + READ;
    goods.at(answers, () => speech.say([{ by: caller, words: says.answered }]));
    const stands = speaker.at(now);
    const stamped = speaker.thereafter(answers, (this.isLaden(caller) ? refusesLaden : refuses)(stands), stays(standing(stands, goods.gaitOf(caller).stands), 0)) + SILENCE;
    host.thereafter(stamped - STAMP_FALLS, stamps(officer), stays(standing(officer, POSES[ATTENDS]), 0));
    goods.at(stamped, () => {
      hear({ type: "declarationStamped" });
      speech.say([{ by: officer.id, words: says.concludes }]);
    });
    return stamped + LOOKED_AT;
  }

  /** Whoever doesn't speak for them finds something to look at up there, as if none of it were theirs. */
  besides(id: string, now: number): PoseLayer | null {
    if (this.asked === null || id === this.needs.caller) return null;
    return looksUp(now - this.asked - LOOK_AWAY.after - LOOK_AWAY.within * fractionOf(id));
  }

  leave(): void {
    this.needs.goings.send(this.needs.officer.id, null);
  }

  private isLaden(id: string): boolean {
    return this.needs.goods.isLaden(id);
  }
}

/** Only while there is that drollery: whoever sits there otherwise lets everybody by. Whoever leads speaks for the band there, if they have their arms free, or else the first who does, or whoever leads all the same. */
export const stopForCustoms: StopFor = ({ goings, goods, walkers, bearers, hasDrollery, speech, hear }) => {
  if (!hasDrollery(DROLLERIES.stopped)) return null;
  const [found] = bearers.with("inspects");
  const officer = found && goings.ownPlaceOf(found.id);
  const caller = walkers.find((id) => !goods.isLaden(id)) ?? walkers[0];
  return officer && caller !== undefined ? new CustomsStop({ goings, goods, walkers, speech, hear, officer, says: found.says, caller }) : null;
};
