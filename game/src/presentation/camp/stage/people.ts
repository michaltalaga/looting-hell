import type { Vector3 } from "../../space/vector3";
import type { WhileTheySpeak } from "../components/whileTheySpeak";
import type { Goings } from "../onFoot/goings";
import type { Burials } from "../onFoot/home/burials";
import type { WalkHome } from "../onFoot/home/walkHome";
import type { Homecoming } from "../onFoot/homecoming";
import type { Stance } from "../onFoot/performer";
import { isLow } from "../onFoot/upAndDown";
import type { CastMember } from "../people/cast";
import { castAs } from "../people/cast";
import type { CampCreature } from "../road/campLook";
import type { GroundPoint } from "../road/ground";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { pointAt } from "../road/thing";
import type { CampFigures } from "./campFigures";

/** What somebody covers to the pointer, from the ground up: so tall, in metres, and this share of it wide. Whoever lies down covers their bed. */
const TAKES = { standing: { tall: 1.85, wide: 0.62 }, low: { tall: 1.25, wide: 0.62 }, lying: { tall: 1, wide: 1.5 } } as const;
/** A creature on four legs is longer than it is tall, which is how it stands or lies. */
const ON_FOUR_LEGS = { wide: 1.3 } as const;

/** Where a fighter or a villager is in the camp, and what they cover there to the pointer. */
export interface PersonsPlace {
  readonly id: string;
  /** What they are on, straight under them: the ground, a ladder's rung, a loft or a hanging cage. */
  readonly ground: Vector3;
  /** How high over the camp's ground that is, in metres. */
  readonly climbed: number;
  /** How high over what they are on the bed they lie in is, in metres. */
  readonly raised: number;
  /** In metres, and as a share of that. */
  readonly tall: number;
  readonly wide: number;
  /** Where they belong now, whether or not they are there yet: of whoever goes round, the place they have got to. Nothing for whoever is only carried through. */
  readonly belongs?: GroundPoint;
}

export function placeAt({ id, x, z, pose, loft, hangsOver }: Stance & { readonly id: string }, plan: RoadPlan, creature?: CampCreature): PersonsPlace {
  const [climbed, raised] = loft || hangsOver ? [pose.raised, 0] : [0, pose.raised];
  const takes = creature ? { tall: creature.tall, ...ON_FOUR_LEGS } : raised > 0 ? TAKES.lying : isLow(pose) ? TAKES.low : TAKES.standing;
  return { id, ground: pointAt({ x, z }, groundUnderfoot(plan, hangsOver ?? { x, z }) + climbed), climbed, raised, ...takes };
}

/** How everybody is at this moment, wherever that comes from: they go about on their own, or carry and are carried, or dig. */
export class People {
  private readonly plan: RoadPlan;
  private readonly figures: CampFigures;
  private readonly goings: Goings;
  private readonly homecoming: Homecoming;
  private readonly burials: Pick<Burials, "digs" | "leftBy">;
  private readonly walkHome: Pick<WalkHome, "doneBesides">;
  private readonly speaking: Pick<WhileTheySpeak, "mayBe" | "isNow" | "posed">;
  /** Who moved when last looked at. */
  private walking: readonly string[] = [];

  constructor(plan: RoadPlan, figures: CampFigures, goings: Goings, homecoming: Homecoming, burials: Pick<Burials, "digs" | "leftBy">, walkHome: Pick<WalkHome, "doneBesides">, speaking: People["speaking"]) {
    this.plan = plan;
    this.figures = figures;
    this.goings = goings;
    this.homecoming = homecoming;
    this.burials = burials;
    this.walkHome = walkHome;
    this.speaking = speaking;
  }

  /** Where everybody is now, and how much of the picture they take there. */
  get places(): readonly PersonsPlace[] {
    return this.placesOf(this.figures.ids);
  }

  placeOf(id: string): PersonsPlace | null {
    return this.placesOf([id])[0] ?? null;
  }

  /** The same of those who moved when last looked at. */
  get walkers(): readonly PersonsPlace[] {
    return this.placesOf(this.walking);
  }

  /** Looks who is on the move now; says whether anybody is, or was the last time. */
  lookWhoMoves(): boolean {
    const were = this.walking;
    this.walking = this.figures.ids.filter((id) => this.isOnTheMove(id));
    return this.walking.length > 0 || were.length > 0;
  }

  /** Everybody who can be seen now, as they are drawn. */
  get cast(): readonly CastMember[] {
    return this.figures.ids.flatMap((id) => {
      const [figure, stance] = [this.figures.of(id), this.stanceOf(id)];
      if (!figure || !stance) return [];
      // Whoever is called elsewhere does there what they came for, whatever they say.
      const mayChange = !this.goings.isCalledAway(id) && this.speaking.mayBe(id);
      const pose = mayChange ? this.speaking.posed(id, stance.pose) : stance.pose;
      return [{ id, figure, ...castAs({ ...stance, pose }, (at) => groundUnderfoot(this.plan, at)), flows: mayChange || this.isOnTheMove(id) }];
    });
  }

  private isOnTheMove(id: string): boolean {
    return this.goings.isOnTheMove(id) || this.homecoming.stanceOf(id) !== null || this.burials.digs(id) !== null || this.burials.leftBy(id) !== null || this.walkHome.doneBesides(id) !== null || this.speaking.isNow(id);
  }

  /** How somebody is now; the dead are only seen while they are carried. */
  stanceOf(id: string): Stance | null {
    const stance = this.goings.stanceOf(id) ?? this.homecoming.stanceOf(id);
    if (!stance) return null;
    const [digs, left, besides] = [this.burials.digs(id), this.burials.leftBy(id), this.walkHome.doneBesides(id)];
    return { ...stance, pose: { ...stance.pose, ...digs, ...(besides && { over: [...(stance.pose.over ?? []), besides] }) }, ...(left && { left }) };
  }

  private placesOf(ids: readonly string[]): readonly PersonsPlace[] {
    return ids.flatMap((id) => {
      const [stance, belongs] = [this.stanceOf(id), this.goings.ownPlaceOf(id)];
      return stance ? [{ ...placeAt({ ...stance, id }, this.plan, this.figures.of(id)?.creature), ...(belongs && { belongs }) }] : [];
    });
  }
}
