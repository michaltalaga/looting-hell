import { fractionOf } from "../../../../battle/fraction";
import type { Found } from "../../../components/bearers";
import { refuses } from "../../../loot/handing";
import type { Placement } from "../../../road/arrangeBand";
import { POSES } from "../../../road/poses";
import type { Performer } from "../../performer";
import { standing, stays } from "../../walking";
import type { Places } from "../rows";
import { inRows } from "../rows";
import { DROLLERIES } from "../whatGoesWrong";
import { AT_THE_DESK, ATTENDS, DECLARING_MOVES, looksUp, looksUpLaden, STAMP_FALLS, stamps } from "./declaring";
import type { Arriving, Caller, GateStop, Host, Playing, StopFor } from "./gateStop";
import { upTo } from "./steppingUp";

/** The others stand round it, up the road, where they come from: the nearest so far from whoever sits there, in metres, and from here to here round them, in degrees from the way they face. */
const ROUND = { nearest: 2.6, ways: [-20, 115] } as const;
/** The question has been read after so long, though it stays up for longer; once it is answered all look at the sky for so long before that is stamped, which is looked at for so long, in seconds. */
const READ = 2;
const SILENCE = 1.9;
const LOOKED_AT = 1.6;
/** The others begin to look at the sky once the answer has begun, each at a moment of their own within so long, in seconds. */
const LOOK_AWAY = { after: 0.5, within: 0.7 } as const;

/** What the customs need of the camp: where whoever asks sits, what they say, and who of the band steps up to them. */
interface Needs extends Pick<Arriving, "goings" | "goods" | "speech" | "hear" | "walkers"> {
  readonly officer: Placement;
  readonly says: Found<"inspects">["says"];
  readonly caller: string;
}

/** Somebody asks whether the band has anything to declare. Whoever speaks for it says no, everybody looks at the sky, whatever they have in their arms, and that is stamped. */
export class CustomsStop implements GateStop {
  readonly hosts: readonly Host[];
  readonly caller: Caller;
  readonly round: Places;
  private readonly needs: Needs;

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
    if (!walkers.includes(id)) return [];
    if (this.isLaden(id)) return DECLARING_MOVES.laden;
    return id === caller ? [...DECLARING_MOVES.free, ...DECLARING_MOVES.answers] : DECLARING_MOVES.free;
  }

  play({ now, ...there }: Playing): number {
    const { officer, says, caller, walkers, goods, speech, hear } = this.needs;
    const [host, speaker] = [there.performerOf(officer.id), there.performerOf(caller)];
    if (!host || !speaker) return now;
    speech.say([{ by: officer.id, words: says.asks }]);
    const answers = now + READ;
    // Nobody shakes their head over what they have in their arms: they don't even answer.
    const answered = this.isLaden(caller) ? answers : speaker.thereafter(answers, refuses(speaker.at(now)));
    this.looksAway(caller, speaker, answered);
    for (const id of walkers) {
      const performer = id === caller ? null : there.performerOf(id);
      if (performer) this.looksAway(id, performer, answers + LOOK_AWAY.after + LOOK_AWAY.within * fractionOf(id));
    }
    const stamped = answered + SILENCE;
    host.thereafter(stamped - STAMP_FALLS, stamps(officer), stays(standing(officer, POSES[ATTENDS]), 0));
    goods.at(stamped, () => {
      hear({ type: "declarationStamped" });
      speech.say([{ by: officer.id, words: says.concludes }]);
    });
    return stamped + LOOKED_AT;
  }

  leave(): void {
    this.needs.goings.send(this.needs.officer.id, null);
  }

  /** Finds something to look at up there, from then on. */
  private looksAway(id: string, performer: Performer, from: number): void {
    const at = performer.at(from);
    performer.thereafter(from, (this.isLaden(id) ? looksUpLaden : looksUp)(at), stays(standing(at, this.needs.goods.gaitOf(id).stands), 0));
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
