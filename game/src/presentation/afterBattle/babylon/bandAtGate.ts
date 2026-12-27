import { Vector3 } from "@babylonjs/core";
import type { Mesh } from "@babylonjs/core";
import type { Fate } from "../../../application/view/viewModel";
import { laidOf, roomsOf } from "../../camp/babylon/bandRooms";
import { walkerOf } from "../../camp/babylon/bandWalker";
import { castAs } from "../../camp/babylon/band/cast";
import type { CastMember } from "../../camp/babylon/band/cast";
import type { Overlay } from "../../camp/babylon/overlay";
import type { CampDrawnWith } from "../../camp/babylon/roadCampScene";
import type { CampSetting } from "../../camp/campScene";
import type { Stance } from "../../camp/onFoot/performer";
import { passageFor } from "../../camp/onFoot/rooms";
import type { Rooms } from "../../camp/onFoot/rooms";
import type { CampFigure, CampLook } from "../../camp/road/campLook";
import type { Standing } from "../../camp/road/ground";
import { GateStage } from "../../gate/babylon/gateStage";
import type { GatePlay } from "../../gate/babylon/gateStage";
import type { Framing } from "../../gate/babylon/fieldCamera";
import { FIRST_ROW } from "../../gate/gateGround";
import type { Box } from "../../gate/picture";
import type { AfterBattleView, AfterBattleViewMaker, Befalling, Fought, Haul, Landed, PlaceAfterBattle, Spoil } from "../afterBattleView";
import { lineUp } from "../lineUp";
import type { LineUp } from "../lineUp";
import { scarred } from "../scarred";
import { isDown, MOVES } from "../troupe/acts";
import { shareOut } from "../troupe/pockets";
import { Troupe } from "../troupe/troupe";
import type { Throw } from "../troupe/troupe";
import { wholeBand } from "../wholeBand";
import type { BandSeen } from "../wholeBand";
import { DepartingSouls } from "./departingSouls";
import { FieldClock } from "./fieldClock";
import { FieldLight } from "./fieldLight";
import { LevelShafts } from "./levelShafts";
import { FALLS, Spoils } from "./spoils";

/** Where the lamp over the fallen hangs, in metres: over their middle. */
const LIGHT = { x: 0, z: FIRST_ROW - 3, high: 11 } as const;
/** The room somebody takes to the pointer: how tall they are, in metres, and how wide, as a share of that. */
const TAKES = { lying: { tall: 0.75, wide: 2.6 }, standing: { tall: 1.85, wide: 0.62 } } as const;
/** The chest as the viewer sees it: how far before its middle its front is, how high and how wide it stands open, in metres. */
const CHEST = { before: 0.45, tall: 0.75, wide: 1.6 } as const;
/** The hand that takes things out of a pocket, by its bone. */
const POCKET_HAND = "hand_l";
/** The chest is looked at for so long once the last of the loot is in it; all who rise a level do so within so long, and the last of them is looked at for so long, in seconds. */
const CHEST_FULL = 1.1;
const RISE_WITHIN = 9;
const RISEN_FOR = 2;
const NOWHERE: Framing = { away: 1, raised: 0, over: 0 };
/** What the loot came to hangs this high over the chest's foot, in metres: clear of its open lid and of what falls in. */
const SUM_HIGH = 1;
/** Loot that lay in the chest before anybody looked fell in this long ago, in seconds. */
const LONG_AGO = 60;

/** Everybody in 3D on the road before the gate of Hell, in the style the camp is drawn in: the fallen lie in front, the others stand behind them. */
export function bandAtGate(drawing: CampDrawnWith): AfterBattleViewMaker {
  return ({ look }: CampSetting, fought, haul, place) => new BandAtGate(drawing, look, fought, haul, place);
}

class BandAtGate implements AfterBattleView, GatePlay {
  readonly opened: Promise<void>;
  readonly onOpen: () => void;
  private readonly look: CampLook;
  private readonly fought: readonly Fought[];
  private readonly loot: readonly Spoil[];
  private readonly sum: HTMLElement;
  private readonly place: PlaceAfterBattle;
  private readonly stage: GateStage;
  private readonly spoils: Spoils;
  private readonly souls: DepartingSouls;
  private readonly light: FieldLight;
  private readonly shafts: LevelShafts;
  private readonly clock = new FieldClock();
  private readonly rooms: Rooms;
  private isMeasured = false;
  private line: LineUp;
  /** How the viewer sees all of them. */
  private whole: Framing;
  private readonly placeChanges = new ResizeObserver(() => this.frame());
  private troupe: Troupe;
  private stances: ReadonlyMap<string, Stance> = new Map();
  /** Whose fate has been seen. */
  private readonly known: Set<string>;

  constructor(drawing: CampDrawnWith, look: CampLook, fought: readonly Fought[], { loot, sum }: Haul, place: PlaceAfterBattle) {
    this.look = look;
    this.fought = fought;
    this.loot = loot;
    this.sum = sum;
    this.place = place;
    this.known = new Set(fought.filter(({ fate }) => fate !== null).map(({ id }) => id));
    let open = () => {};
    this.opened = new Promise((resolve) => {
      open = resolve;
    });
    this.onOpen = open;
    this.stage = new GateStage(drawing, { look, lamp: LIGHT, className: "after-battle-view", waiting: "Counting heads…" });
    this.rooms = roomsOf(this.stage.band, (id) => this.figureOf(id));
    this.spoils = new Spoils(this.stage.scene, this.stage.library, this.stage.drawing);
    this.spoils.makeReady(loot.flatMap(({ lootId }) => look.lootModel(lootId) ?? []));
    this.souls = new DepartingSouls(this.stage.drawing);
    this.light = new FieldLight(this.stage.drawing);
    this.shafts = new LevelShafts(this.stage.drawing);
    this.makeReady();
    this.line = this.linedUp();
    this.troupe = this.newTroupe();
    this.whole = this.framed();
    this.lookAtAll();
    this.stage.begin(this);
    for (const part of [place.sheet, place.room]) this.placeChanges.observe(part);
  }

  get element(): HTMLElement {
    return this.stage.element;
  }

  /** What falls into the chest. */
  get things(): { readonly loading: boolean; readonly meshes: readonly Mesh[] } {
    return this.spoils;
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
    this.known.add(fighterId);
    if (fate === "dead") this.souls.leave(() => this.lineOf(fighterId), this.clock.now);
    this.light.over(() => this.middleOf(fighterId), fate === "dead" ? "dead" : "alive");
    return { worded: this.clock.after(wordless), over: this.clock.after(lasts) };
  }

  lookAtAll(): void {
    this.light.over(null);
    this.stage.viewer.look(() => this.stage.footOf({ x: 0, z: FIRST_ROW }), () => this.whole);
  }

  async bringLoot(landed: Landed): Promise<void> {
    const { now } = this.clock;
    if (this.loot.length === 0) return this.clock.after(this.troupe.goHome(now) - now);
    const throws = this.troupe.emptyPockets(now);
    const chest = this.stage.footOf(this.line.chest);
    this.stage.viewer.lookAtChest(chest);
    this.light.over(() => chest, "chest");
    await Promise.all(this.throwIn(throws).map(({ at, spoil, share }) => this.clock.after(at + FALLS - now).then(() => landed(spoil, share))));
    await this.clock.after(CHEST_FULL);
    this.lookAtAll();
  }

  async raiseUp(fighterIds: readonly string[], rises: (fighterId: string) => void): Promise<void> {
    const { now } = this.clock;
    const times = this.troupe.exult(fighterIds, now, RISE_WITHIN);
    await Promise.all([...times].map(([id, at]) => this.clock.after(at - now).then(() => {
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
    this.troupe.settle(fates, now);
    for (const id of fates.keys()) this.known.add(id);
    this.souls.clear();
    this.shafts.clear();
    this.throwIn(Array.from({ length: this.fought.length * 2 }, () => ({ by: "", at: now - LONG_AGO })));
    this.lookAtAll();
    this.clock.finish();
  }

  dispose(): void {
    this.placeChanges.disconnect();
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
    return this.everybody();
  }

  moved(seconds: number): void {
    this.spoils.update(this.clock.now, (id) => this.stage.band.jointOf(id, POCKET_HAND));
    this.light.update(seconds);
    this.shafts.update(this.clock.now);
    this.souls.update(this.clock.now);
  }

  layTags(overlay: Overlay): void {
    for (const { id, tag, covering } of this.fought) {
      const stance = this.stances.get(id);
      if (!stance) continue;
      const { tall, wide } = isDown(stance.pose) ? TAKES.lying : TAKES.standing;
      overlay.lay(tag, this.stage.footOf(stance), tall, wide);
      overlay.cover(covering, this.stage.band.roomOf(id));
    }
    if (this.loot.length > 0) overlay.lay(this.sum, this.stage.footOf(this.line.chest).add(new Vector3(0, SUM_HIGH, 0)), 0);
  }

  /** Everybody finds their place for the picture's shape; once they are seen, they keep it. */
  resized(): void {
    if (!this.stage.isOpen) this.layOut();
    this.frame();
  }

  private layOut(): void {
    this.line = this.linedUp();
    this.troupe = this.newTroupe();
    if (this.loot.length > 0) this.stage.models.place("chest", { ...this.line.chest, model: this.look.models.chest, height: this.stage.heightAt(this.line.chest) });
  }

  private frame(): void {
    this.whole = this.framed();
  }

  /** How all of them are seen in the picture as it is now, with what lies over it. */
  private framed(): Framing {
    const { clientWidth: wide, clientHeight: high } = this.element;
    // Not on the page yet, so nobody sees it.
    if (wide === 0 || high === 0) return NOWHERE;
    const picture = { wide, high, halfUp: this.stage.viewer.halfUp };
    const [room, sheet] = [this.boxOf(this.place.room), this.boxOf(this.place.sheet)];
    return wholeBand(this.seen, { picture, right: room?.right ?? wide, bottom: room?.bottom ?? high, sheet });
  }

  /** Where a part of the screen lies over the picture; null while it isn't there. */
  private boxOf(part: HTMLElement): Box | null {
    const [whole, box] = [this.element.getBoundingClientRect(), part.getBoundingClientRect()];
    return box.width > 0 ? { left: box.left - whole.left, right: box.right - whole.left, top: box.top - whole.top, bottom: box.bottom - whole.top } : null;
  }

  /** Everybody in their places, and the chest. */
  private get seen(): BandSeen {
    const { spots, chest, halfWide } = this.line;
    const those = (areDown: boolean, { tall, wide }: { readonly tall: number; readonly wide: number }) => this.fought.filter(({ fell }) => fell === areDown).map(({ id }) => ({ at: spots.get(id) as Standing, tall, wide: tall * wide }));
    return {
      lying: those(true, TAKES.lying),
      standing: those(false, TAKES.standing),
      chest: this.loot.length > 0 ? { at: { x: chest.x, z: chest.z - CHEST.before }, tall: CHEST.tall, wide: CHEST.wide } : null,
      halfWide: Math.max(halfWide, this.troupe.halfWide),
    };
  }

  /** Has the loot fall in with these throws. */
  private throwIn(throws: readonly Throw[]): ReturnType<typeof shareOut> {
    const modelOf = (spoil: number) => this.look.lootModel(this.loot[spoil]?.lootId ?? "");
    const dropped = shareOut(this.loot, throws, (lootId) => this.look.lootModel(lootId) === null);
    this.spoils.drop(dropped.map((each) => ({ ...each, model: modelOf(each.spoil) })), this.stage.footOf(this.line.chest));
    return dropped;
  }

  /** Everybody as they are now. */
  private everybody(): readonly CastMember[] {
    return this.fought.flatMap((fighter) => {
      const { id } = fighter;
      // A wound that marks them for good is part of their fate, so it isn't seen before that is.
      const figure = this.look.figureOf(this.known.has(id) ? scarred(fighter) : fighter);
      const stance = this.stances.get(id);
      return figure && stance ? [{ id, figure, flows: true, ...castAs(stance, (at) => this.stage.heightAt(at)) }] : [];
    });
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

  private figureOf(fighterId: string): CampFigure | null {
    const fighter = this.fought.find(({ id }) => id === fighterId);
    return fighter ? this.look.figureOf(fighter) : null;
  }

  private newTroupe(): Troupe {
    const members = this.fought.map((fighter) => ({ ...fighter, spot: this.line.spots.get(fighter.id) as Standing, hasMoves: this.look.figureOf(fighter)?.campClips != null }));
    const chest = { at: this.line.chest, room: () => this.stage.models.roomOf("chest") };
    return new Troupe(members, this.loot.length > 0 ? chest : null, walkerOf(this.stage.band, (id) => this.figureOf(id)), this.rooms, laidOf(this.stage.band.laidDown, (id) => this.figureOf(id)));
  }

  /** Has everybody ready to do all they may have to do, so that nobody stands waiting for a move. */
  private makeReady(): void {
    for (const fighter of this.fought) {
      const figure = this.look.figureOf(fighter);
      if (!figure) continue;
      const moves = [...MOVES.onFeet, ...(fighter.fell ? MOVES.fallen : [])];
      for (const clip of moves) this.stage.band.makeReady(figure, { clip, holds: true, raised: 0 });
    }
  }
}
