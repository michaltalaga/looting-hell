import type { Fate } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureOfPerson } from "../camp/pictured";
import type { Likeness } from "../camp/road/campLook";
import { Changes } from "../ui/changes";
import type { Child, PieceOf } from "../ui/piece";
import { box, doll, live } from "../ui/pieces";
import type { AfterBattleView, AfterBattleViewMaker, AwaitingSeen, Befalling, Fought, Haul, LootTold } from "./afterBattleView";
import { scarred } from "./scarred";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels. */
const STAND_IN_HEIGHT = 120;
const DOWN: ReadonlySet<Fate> = new Set(["dead", "wounded"]);

/** Everybody side by side as pictures, the fallen first: for a browser that draws no 3D. Nothing is acted out, so nothing is waited for. */
export const bandInPictures: AfterBattleViewMaker = (setting, fought, haul) => new BandInPictures(setting, fought, haul);

class BandInPictures implements AfterBattleView {
  readonly opened = Promise.resolve();
  readonly piece: PieceOf<"live">;
  private readonly changes = new Changes();
  private readonly setting: CampSetting;
  private readonly haul: Haul;
  private readonly fought: readonly Fought[];
  /** What the player knows became of the fallen. */
  private fates: ReadonlyMap<string, Fate>;
  private lookedAt: string | null = null;

  constructor(setting: CampSetting, fought: readonly Fought[], haul: Haul) {
    this.setting = setting;
    this.haul = haul;
    this.fought = [...fought.filter(({ fell }) => fell), ...fought.filter(({ fell }) => !fell)];
    this.fates = new Map(fought.flatMap(({ id, fate }) => (fate ? [[id, fate]] : [])));
    this.piece = live(this.changes.listen, () => this.everybody());
  }

  awaitFate(fighterId: string): Promise<void> {
    this.lookAt(fighterId);
    return Promise.resolve();
  }

  beat(): void {
    // A picture has no light that could go with it.
  }

  showFate(fighterId: string, fate: Fate): Befalling {
    this.know(new Map([[fighterId, fate]]));
    return { worded: Promise.resolve(), over: Promise.resolve() };
  }

  lookAtAll(): void {
    this.lookAt(null);
  }

  declare(stamped: () => void): Promise<void> {
    stamped();
    return Promise.resolve();
  }

  bringLoot(told: LootTold): Promise<void> {
    const { finds, pay, client } = this.haul;
    if (client) told.answered();
    for (const find of finds) told.thrownDown(find);
    for (const { spoil, share } of [...pay, ...finds]) told.landed(spoil, share);
    return Promise.resolve();
  }

  raiseUp(fighterIds: readonly string[], rises: (fighterId: string) => void): Promise<void> {
    for (const id of fighterIds) rises(id);
    return Promise.resolve();
  }

  hurry(): void {
    // Nothing here takes any time.
  }

  finish(fates: ReadonlyMap<string, Fate>): void {
    this.know(fates);
    this.lookAtAll();
  }

  dispose(): void {
    // Pictures are gone as soon as they aren't shown.
  }

  private know(fates: ReadonlyMap<string, Fate>): void {
    this.fates = new Map([...this.fates, ...fates]);
    this.changes.tell();
  }

  private lookAt(fighterId: string | null): void {
    this.lookedAt = fighterId;
    this.changes.tell();
  }

  private everybody(): PieceOf<"part"> {
    const { finds, pay, client, customs, sum } = this.haul;
    return box({ name: "after-battle-view in-pictures", marks: { view: "pictures", state: "ready" } }, finds.length + pay.length > 0 && sum, customs && this.placeOfAwaiting(customs), ...this.fought.map((each) => this.placeOf(each)), client && this.placeOfAwaiting(client));
  }

  /** Whoever fell lies there until it is known that they got up. */
  private placeOf(fighter: Fought): PieceOf<"part"> {
    const { id, fell, figure, over } = fighter;
    const fate = this.fates.get(id);
    const isUp = fate !== undefined && !DOWN.has(fate);
    return box({ name: `fought-place ${id === this.lookedAt ? "looked-at" : ""} ${fate ? `fate-${fate}` : ""}`, key: id }, this.pictureFor(isUp ? scarred(fighter) : fighter, fell && !isUp, doll(figure, STAND_IN_HEIGHT)), over.tag);
  }

  private readonly placeOfAwaiting = ({ villagerId, tag }: AwaitingSeen): PieceOf<"part"> => box({ name: "fought-place awaiting-place", key: villagerId }, this.pictureFor({ villagerId }, false), tag);

  private readonly pictureFor = (likeness: Likeness, down: boolean, standIn?: Child): PieceOf<"picture"> => pictureOfPerson(this.setting, likeness, down, { name: "fate-figure", standIn });
}
