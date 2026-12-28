import type { CastMember } from "../../people/cast";
import { anvilWork } from "../../road/anvilWork";
import type { CampLook } from "../../road/campLook";
import type { Standing } from "../../road/ground";
import { poseShown } from "../../road/poses";
import type { RoadPlan } from "../../road/roadPlan";
import type { Thing } from "../../road/thing";
import { SUNK } from "../../road/thing";
import type { CampModels } from "../campModels";
import { groundUnderfoot } from "../roadLand";

/** What of all that stands in the camp is such a thing, by the names they are put down under. */
const IN_USE = /^(bed|work) /;

/** What is only there while somebody has a use for it: beds, and what is beaten on the anvils. */
export class ThingsInUse {
  private readonly models: CampModels;
  private readonly plan: RoadPlan;
  private readonly look: CampLook;
  private readonly chance: number;

  constructor(models: CampModels, plan: RoadPlan, look: CampLook, chance: number) {
    this.models = models;
    this.plan = plan;
    this.look = look;
    this.chance = chance;
  }

  /** Has these beds be there, and what each of these people works at, and nothing else of the kind. */
  put(beds: readonly Standing[], cast: readonly CastMember[]): void {
    const things = new Map([...beds.map((bed) => this.bedAt(bed)), ...cast.flatMap((member) => this.workOf(member))]);
    for (const [name, thing] of things) this.models.place(name, thing);
    this.models.keepOnly((name) => !IN_USE.test(name) || things.has(name));
  }

  private bedAt(bed: Standing): readonly [name: string, bed: Thing] {
    return [`bed ${bed.x.toFixed(2)} ${bed.z.toFixed(2)}`, { ...bed, model: this.look.models.bed, height: groundUnderfoot(this.plan, bed) }];
  }

  /** The piece somebody beats on their anvil, once they stand there. */
  private workOf({ figure, pose, flows, ...hammerer }: CastMember): readonly (readonly [name: string, piece: Thing])[] {
    const { iron } = poseShown(pose, figure);
    const piece = iron && !flows ? anvilWork(hammerer, iron, this.look, this.chance) : null;
    // It lies on something, so it doesn't sink into the ground as what stands there does.
    return piece ? [[`work ${hammerer.id}`, { ...piece, height: piece.height + SUNK }]] : [];
  }
}
