import type { Fate } from "../../../application/view/viewModel";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import type { CampSetting } from "../../camp/campScene";
import type { Stance } from "../../camp/onFoot/performer";
import type { Rooms } from "../../camp/onFoot/rooms";
import { passageFor } from "../../camp/onFoot/rooms";
import { laidOf, roomsOf } from "../../camp/people/bandRooms";
import { walkerOf } from "../../camp/people/bandWalker";
import type { CastMember } from "../../camp/people/cast";
import { castAs } from "../../camp/people/cast";
import type { CampLook } from "../../camp/road/campLook";
import type { Standing } from "../../camp/road/ground";
import type { Overlay } from "../../camp/view/overlay";
import type { CampDrawnWith } from "../../camp/view/roadCampScene";
import type { Framing } from "../../gate/fieldCamera";
import { FIRST_ROW } from "../../gate/gateGround";
import type { GatePlay } from "../../gate/gateStage";
import { GateStage } from "../../gate/gateStage";
import { Vector3 } from "../../space/vector3";
import type { Piece } from "../../ui/piece";
import type { AfterBattleView, AfterBattleViewMaker, Befalling, Fought, PlaceAfterBattle } from "../afterBattleView";
import type { LineUp } from "../lineUp";
import { lineUp } from "../lineUp";
import { everybodyPictured } from "../pictured";
import { MOVES } from "../troupe/acts";
import { Troupe } from "../troupe/troupe";
import { wholeBand } from "../wholeBand";
import { DepartingSouls } from "./departingSouls";
import { FieldClock } from "./fieldClock";
import { FieldLight } from "./fieldLight";
import { FiguresSeen } from "./figuresSeen";
import { LevelShafts } from "./levelShafts";
import { TagsOver } from "./tagsOver";

/** Where the lamp over the fallen hangs, in metres: over their middle. */
const LIGHT = { x: 0, z: FIRST_ROW - 3, high: 11 } as const;
/** All who rise a level do so within so long, and the last of them is looked at for so long, in seconds. */
const RISE_WITHIN = 9;
const RISEN_FOR = 2;
const NOWHERE: Framing = { away: 1, raised: 0, over: 0 };

/** Everybody in 3D on the road before the gate of Hell, in the style the camp is drawn in: the fallen lie in front, the others stand behind them. */
export function bandAtGate(drawing: CampDrawnWith): AfterBattleViewMaker {
  return ({ look }: CampSetting, fought, place) => new BandAtGate(drawing, look, fought, place);
}

class BandAtGate implements AfterBattleView, GatePlay {
  readonly opened: Promise<void>;
  readonly onOpen: () => void;
  private readonly fought: readonly Fought[];
  private readonly figures: FiguresSeen;
  private readonly place: PlaceAfterBattle;
  private readonly stage: GateStage;
  private readonly tags: TagsOver;
  private readonly souls: DepartingSouls;
  private readonly light: FieldLight;
  private readonly shafts: LevelShafts;
  private readonly clock = new FieldClock();
  private readonly rooms: Rooms;
  private isMeasured = false;
  private isOver = false;
  private line: LineUp;
  /** How the viewer sees all of them. */
  private whole: Framing;
  /** Stop hearing that what lies over the picture has another size. */
  private readonly leavePlaces: readonly Unsubscribe[];
  private troupe: Troupe;
  private stances: ReadonlyMap<string, Stance> = new Map();

  constructor(drawing: CampDrawnWith, look: CampLook, fought: readonly Fought[], place: PlaceAfterBattle) {
    this.fought = fought;
    this.place = place;
    this.figures = new FiguresSeen(look, fought);
    let open = () => {};
    this.opened = new Promise((resolve) => {
      open = resolve;
    });
    this.onOpen = open;
    this.stage = new GateStage(drawing, { look, lamp: LIGHT, name: "after-battle-view", waiting: "Counting heads…" });
    this.tags = new TagsOver(this.stage, fought);
    this.rooms = roomsOf(this.stage.band, (id) => this.figures.of(id));
    this.souls = new DepartingSouls(this.stage.engine);
    this.light = new FieldLight(this.stage.engine);
    this.shafts = new LevelShafts(this.stage.engine);
    this.makeReady();
    this.line = this.linedUp();
    this.troupe = this.newTroupe();
    this.whole = this.framed();
    this.lookAtAll();
    this.stage.begin(this);
    this.leavePlaces = [place.sheet, place.room].map((part) => part.listen(() => this.frame()));
  }

  get piece(): Piece {
    return this.stage.piece;
  }

  awaitFate(fighterId: string): Promise<void> {
    const wait = this.troupe.attend(fighterId, this.clock.now);
    this.stage.viewer.lookAtOne(() => this.footOf(fighterId));
    this.light.over(() => this.middleOf(fighterId), "awaited");
    return this.clock.after(wait);
  }

  beat(): void {
    this.light.beat();
  }

  showFate(fighterId: string, fate: Fate): Befalling {
    const { wordless, lasts } = this.troupe.tell(fighterId, fate, this.clock.now);
    this.figures.know(fighterId);
    if (fate === "dead") this.souls.leave(() => this.lineOf(fighterId), this.clock.now);
    this.light.over(() => this.middleOf(fighterId), fate === "dead" ? "dead" : "alive");
    return { worded: this.clock.after(wordless), over: this.clock.after(lasts) };
  }

  lookAtAll(): void {
    this.light.over(null);
    this.stage.viewer.look(() => this.stage.footOf({ x: 0, z: FIRST_ROW }), () => this.whole);
  }

  goBack(): void {
    this.troupe.goBack(this.clock.now);
  }

  async raiseUp(fighterIds: readonly string[], rises: (fighterId: string) => void): Promise<void> {
    const { now } = this.clock;
    const times = this.troupe.exult(fighterIds, now, RISE_WITHIN);
    await Promise.all([...times].map(([id, at]) => this.at(at, () => {
      this.shafts.fall(this.footOf(id), this.clock.now);
      this.light.over(() => this.middleOf(id), "risen");
      rises(id);
    })));
    await this.clock.after(RISEN_FOR);
    this.light.over(null);
  }

  hurry(times: number): void {
    this.clock.times = times;
  }

  finish(fates: ReadonlyMap<string, Fate>): void {
    const { now } = this.clock;
    this.isOver = true;
    this.troupe.settle(fates, now);
    for (const id of fates.keys()) this.figures.know(id);
    this.souls.clear();
    this.shafts.clear();
    this.lookAtAll();
    this.clock.finish();
  }

  dispose(): void {
    for (const leave of this.leavePlaces) leave();
    this.stage.dispose();
  }

  passing(seconds: number): number {
    return this.clock.pass(seconds);
  }

  cast(): readonly CastMember[] {
    // How much room everybody takes is only known once their models are there.
    if (!this.isMeasured && !this.stage.band.loading) {
      this.isMeasured = true;
      this.resized();
      this.troupe.measure();
    }
    this.stances = this.troupe.at(this.clock.now);
    return [...this.stances].flatMap(([id, stance]) => {
      const figure = this.figures.of(id);
      return figure ? [{ id, figure, flows: true, ...castAs(stance, (at) => this.stage.heightAt(at)) }] : [];
    });
  }

  moved(seconds: number): void {
    this.light.update(seconds);
    this.shafts.update(this.clock.now);
    this.souls.update(this.clock.now);
  }

  layTags(overlay: Overlay): void {
    this.tags.lay(overlay, this.stances);
  }

  nameOver(id: string): Piece | null {
    return this.tags.nameOver(id);
  }

  /** Everybody finds their place for the picture's shape; once they are seen, they keep it. */
  resized(): void {
    if (!this.stage.isOpen) this.layOut();
    this.frame();
  }

  /** Does something at a time on the field, unless all is over by then. */
  private at(time: number, happens: () => void): Promise<void> {
    return this.clock.after(time - this.clock.now).then(() => {
      if (!this.isOver) happens();
    });
  }

  private layOut(): void {
    this.line = this.linedUp();
    this.troupe = this.newTroupe();
  }

  private frame(): void {
    this.whole = this.framed();
  }

  /** How all of them are seen in the picture as it is now, with what lies over it. */
  private framed(): Framing {
    const { picture } = this.stage;
    // Not on the page yet, so nobody sees it.
    if (!picture) return NOWHERE;
    const [room, sheet] = [this.stage.boxOf(this.place.room), this.stage.boxOf(this.place.sheet)];
    const seen = everybodyPictured(this.line, this.fought, this.troupe.halfWide);
    return wholeBand(seen, { picture, right: room?.right ?? picture.wide, bottom: room?.bottom ?? picture.high, sheet });
  }

  private footOf(fighterId: string): Vector3 {
    return this.stage.footOf(this.troupe.at(this.clock.now).get(fighterId) ?? { x: 0, z: FIRST_ROW });
  }

  /** From where to where somebody's body reaches, whether they lie, get up or stand. */
  private lineOf(fighterId: string): readonly [Vector3, Vector3] {
    const foot = this.footOf(fighterId);
    return this.stage.band.lineOf(fighterId) ?? [foot, foot];
  }

  private middleOf(fighterId: string): Vector3 {
    return Vector3.Center(...this.lineOf(fighterId));
  }

  private linedUp(): LineUp {
    const ids = this.fought.map(({ id }) => id);
    return lineUp(this.fought.map(({ id, fell, figure }) => ({ id, fell, leads: figure.leader })), this.stage.aspect, passageFor(this.rooms, ids));
  }

  private newTroupe(): Troupe {
    const figureOf = (id: string) => this.figures.of(id);
    const members = this.fought.map(({ id, fell, fate }) => ({ id, fell, fate, spot: this.line.spots.get(id) as Standing, hasMoves: figureOf(id)?.campClips != null }));
    return new Troupe(members, { walker: walkerOf(this.stage.band, figureOf), rooms: this.rooms, laid: laidOf(this.stage.band.laidDown, figureOf) });
  }

  /** Has everybody ready to do all they may have to do, so that nobody stands waiting for a move. */
  private makeReady(): void {
    for (const { id, fell } of this.fought) {
      const figure = this.figures.of(id);
      if (figure) { for (const clip of [...MOVES.onFeet, ...(fell ? MOVES.fallen : [])]) this.stage.band.makeReady(figure, { clip, holds: true, raised: 0 }); }
    }
  }
}
