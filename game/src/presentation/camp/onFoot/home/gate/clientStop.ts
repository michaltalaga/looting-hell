import type { Goods } from "../../../loot/goods";
import { ARMS_OUT, emptiesPockets, HAND_OPENS, HANDING_MOVES, refuses, talks } from "../../../loot/handing";
import type { ClientSeen } from "../../../loot/loot";
import type { Standing } from "../../../road/ground";
import { besideOf } from "../../../road/ground";
import type { RoadPlan } from "../../../road/roadPlan";
import { POSES } from "../../../road/poses";
import type { Goings } from "../../goings";
import type { Performer } from "../../performer";
import { LADEN, STROLL } from "../../rooms";
import { standing, stays } from "../../walking";
import type { Places } from "../rows";
import { inRows } from "../rows";
import type { Caller, GateStop, Host, Playing, StopFor } from "./gateStop";

/** Where the client waits, from the middle of the road to its right and up the road, in metres, turned to the road's other side: both of them are seen from the side as one gives and the other takes. */
const WAITS = { right: 1.5, z: 62, turn: -90 } as const;
/** Whoever steps up to them stands so far off, or a step more, as near as their arms let them, in metres, and no further round to either side than this, in degrees. */
const UP_TO = { nearest: 0.6, step: 0.05, steps: 24, ways: [0, 15, -15] } as const;
/** The others stand round it, up the road, where they come from: the nearest so far from the client, in metres, and from here to here round them, in degrees from the way the client faces. */
const ROUND = { nearest: 2.3, ways: [-100, 25] } as const;
/** Whoever stands before the client is looked at for so long before anybody does anything, in seconds. */
const LOOKED_AT = 0.6;
/** The client's arms are out for so long before a thing is given over, and it is looked at for so long after, in seconds. */
const PASSES = { heldOut: 0.45, seen: 0.7 } as const;
/** What the client says to it is there to be read for so long at least, in seconds. */
const READ = 3;
/** With the thing in their arms they stand in their own place, or this near to it, in metres, where they have no room for it there. */
const OWN_PLACE = { step: 0.4, steps: 8, ways: [0, 45, -45, 90, -90, 135, -135, 180] } as const;

/** What the client needs of the camp, and who of the band steps up to them. */
interface Needs {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  readonly goods: Goods;
  readonly client: ClientSeen;
  readonly caller: string;
}

/** Whoever had the mission done waits at the gate for the band. One steps up to them with what they asked for, or with word of it, and is paid, or isn't. */
export class ClientStop implements GateStop {
  readonly hosts: readonly Host[];
  readonly caller: Caller;
  readonly round: Places;
  private readonly needs: Needs;

  constructor(needs: Needs) {
    this.needs = needs;
    const { plan, client, caller, goods } = needs;
    const at: Standing = { x: plan.gate.x + WAITS.right, z: WAITS.z, turn: WAITS.turn };
    this.hosts = [{ id: client.villagerId, at, shows: [STROLL.stands, POSES.refuse, ARMS_OUT] }];
    this.caller = { id: caller, places: upTo(at), shows: goods.isLaden(caller) ? [ARMS_OUT] : [POSES.talk] };
    this.round = inRows(at, ROUND.nearest, ROUND.ways);
  }

  movesOf(id: string): readonly string[] {
    if (id === this.needs.client.villagerId) return HANDING_MOVES.receives;
    return id === this.needs.caller ? HANDING_MOVES.speaks : [];
  }

  play({ now, ...there }: Playing): number {
    const { goods, client: { villagerId, isServed, pays, tag }, caller } = this.needs;
    const [host, speaker] = [there.performerOf(villagerId), there.performerOf(caller)];
    if (!host || !speaker) return now;
    const [at, stands] = [host.at(now), speaker.at(now)];
    const answers = goods.isLaden(caller) ? now + LOOKED_AT : speaker.thereafter(now, talks(stands), stays(standing(stands), 0));
    goods.at(answers, () => tag.answer());
    const read = answers + READ;
    if (!isServed) return Math.max(read, host.thereafter(answers, refuses(at), stays(standing(at), 0)));
    const paid = pays.length === 0 ? answers : host.thereafter(answers, emptiesPockets(at), stays(standing(at), 0));
    if (pays.length > 0) goods.pay(caller, HAND_OPENS.emptyPocket.map((opens) => ({ by: villagerId, at: answers + opens })));
    return Math.max(read, goods.seenWith.get(villagerId)?.inArms === "prize" ? this.givesOver(speaker, host, paid) : paid);
  }

  /** With what they asked for in their arms the client goes to where they belong, and stands there with it for as long as the player looks on. */
  leave(): void {
    const { goings, goods, client: { villagerId } } = this.needs;
    goods.isSettled();
    const own = goings.ownPlaceOf(villagerId);
    if (!own) return;
    const near = Array.from({ length: OWN_PLACE.steps }, (_, step) => OWN_PLACE.ways.map((way) => ({ ...besideOf({ ...own, turn: own.turn + way }, { x: 0, out: step * OWN_PLACE.step, turn: 0 }), turn: own.turn }))).flat();
    const place = goods.isLaden(villagerId) && own.high === undefined && !own.up ? goings.firstClearFor(villagerId, near, [LADEN.stands]) : null;
    goings.send(villagerId, place && place !== "not yet" ? { ...place, doing: "stand", goes: LADEN } : null);
  }

  /** What the client asked for goes from arms to arms; says when both have done with it. */
  private givesOver(giver: Performer, host: Performer, paid: number): number {
    const { goods, client: { villagerId }, caller } = this.needs;
    const [at, stands] = [host.at(paid), giver.at(paid)];
    const passes = paid + PASSES.heldOut;
    const theirs = goods.passOn(caller, villagerId, passes);
    host.thereafter(paid, stays(standing(at, ARMS_OUT), theirs - paid), stays(standing(at, LADEN.stands), 0));
    giver.from(passes, stays(standing(stands, ARMS_OUT), theirs - passes), stays(standing(stands), 0));
    return theirs + PASSES.seen;
  }
}

/** Whoever had the mission done is waited on by whoever has what they asked for, or else by somebody with nothing on them, the leader first. */
export const stopForClient: StopFor = ({ plan, goings, goods, walkers }) => {
  const { haul } = goods;
  const caller = walkers.find((id) => goods.seenWith.get(id)?.inArms === "prize") ?? walkers.find((id) => !goods.seenWith.has(id)) ?? walkers[0];
  return haul?.client && caller !== undefined ? new ClientStop({ plan, goings, goods, client: haul.client, caller }) : null;
};

/** Where one may stand to speak with somebody there, the nearest first. */
function upTo(at: Standing): readonly Standing[] {
  return Array.from({ length: UP_TO.steps }, (_, step) => UP_TO.ways.map((way) => besideOf({ ...at, turn: at.turn + way }, { x: 0, out: UP_TO.nearest + step * UP_TO.step, turn: 180 }))).flat();
}
