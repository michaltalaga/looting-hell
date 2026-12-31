import type { Fate } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureOfPerson } from "../camp/pictured";
import { Changes } from "../ui/changes";
import type { PieceOf } from "../ui/piece";
import { box, doll, live } from "../ui/pieces";
import type { AfterBattleView, AfterBattleViewMaker, Befalling, Fought } from "./afterBattleView";
import { scarred } from "./scarred";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels. */
const STAND_IN_HEIGHT = 120;
const DOWN: ReadonlySet<Fate> = new Set(["dead", "wounded"]);

/** Everybody side by side as pictures, the fallen first: for a browser that draws no 3D. Nothing is acted out, so nothing is waited for. */
export const bandInPictures: AfterBattleViewMaker = (setting, fought) => new BandInPictures(setting, fought);

class BandInPictures implements AfterBattleView {
  readonly opened = Promise.resolve();
  readonly piece: PieceOf<"live">;
  private readonly changes = new Changes();
  private readonly setting: CampSetting;
  private readonly fought: readonly Fought[];
  /** What the player knows became of the fallen. */
  private fates: ReadonlyMap<string, Fate>;
  private lookedAt: string | null = null;

  constructor(setting: CampSetting, fought: readonly Fought[]) {
    this.setting = setting;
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

  goBack(): void {
    // Nobody has left their place.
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
    return box({ name: "after-battle-view in-pictures", marks: { view: "pictures", state: "ready" } }, ...this.fought.map((each) => this.placeOf(each)));
  }

  /** Whoever fell lies there until it is known that they got up. */
  private placeOf(fighter: Fought): PieceOf<"part"> {
    const { id, fell, figure, over } = fighter;
    const fate = this.fates.get(id);
    const isUp = fate !== undefined && !DOWN.has(fate);
    const picture = pictureOfPerson(this.setting, isUp ? scarred(fighter) : fighter, fell && !isUp, { name: "fate-figure", standIn: doll(figure, STAND_IN_HEIGHT) });
    return box({ name: `fought-place ${id === this.lookedAt ? "looked-at" : ""} ${fate ? `fate-${fate}` : ""}`, key: id }, picture, over.tag);
  }
}
