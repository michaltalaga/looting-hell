import type { Fate } from "../../../application/view/viewModel";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import { roundRoom } from "../../battle/room/room";
import type { CampSetting } from "../../camp/campScene";
import type { Stance } from "../../camp/onFoot/performer";
import type { Rooms } from "../../camp/onFoot/rooms";
import { passageFor, roomThere } from "../../camp/onFoot/rooms";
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
import type { AfterBattleView, AfterBattleViewMaker, Befalling, Find, Fought, Haul, LootTold, PlaceAfterBattle } from "../afterBattleView";
import { HEAP_REACH } from "../heaped";
import type { LineUp } from "../lineUp";
import { lineUp } from "../lineUp";
import type { BeforeBand } from "../pictured";
import { beforeBand, everybodyPictured, lootPictured, TAKES } from "../pictured";
import { isDown, MOVES } from "../troupe/acts";
import type { Thrown } from "../troupe/bringing";
import type { Deal } from "../troupe/dealing";
import type { Loads } from "../troupe/loads";
import { loadsOf } from "../troupe/loads";
import type { Member, Thing } from "../troupe/member";
import { shareOut } from "../troupe/pockets";
import { sellAll } from "../troupe/sale";
import { Troupe } from "../troupe/troupe";
import { wholeBand } from "../wholeBand";
import { FALLS } from "./chestRoom";
import { LANDS } from "./courses";
import { DepartingSouls } from "./departingSouls";
import { FieldClock } from "./fieldClock";
import { FieldLight } from "./fieldLight";
import { CLIENT, FiguresSeen } from "./figuresSeen";
import { LevelShafts } from "./levelShafts";
import { LootSeen, TURNS_INTO_GOLD } from "./lootSeen";

/** Where the lamp over the fallen hangs, in metres: over their middle. */
const LIGHT = { x: 0, z: FIRST_ROW - 3, high: 11 } as const;
/** Nobody comes nearer to the middle of the pile than this, nor so near over it, in metres. */
const PILE_ROOM = roundRoom(HEAP_REACH + 0.05, 0.5);
/** The chest is looked at for so long once the last of the loot is in it; all who rise a level do so within so long, and the last of them is looked at for so long, in seconds. */
const CHEST_FULL = 1.1;
const RISE_WITHIN = 9;
const RISEN_FOR = 2;
const NOWHERE: Framing = { away: 1, raised: 0, over: 0 };
/** What the loot came to hangs this high over the chest's foot, in metres: clear of its open lid and of what falls in. */
const SUM_HIGH = 1;
/** What had come about before anybody looked did so this long ago, in seconds. */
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
  private readonly haul: Haul;
  private readonly loads: Loads;
  private readonly before: BeforeBand;
  private readonly figures: FiguresSeen;
  private readonly place: PlaceAfterBattle;
  private readonly stage: GateStage;
  private readonly loot: LootSeen;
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

  constructor(drawing: CampDrawnWith, look: CampLook, fought: readonly Fought[], haul: Haul, place: PlaceAfterBattle) {
    this.look = look;
    this.fought = fought;
    this.haul = haul;
    this.place = place;
    this.loads = loadsOf(haul.finds, fought.map((fighter) => ({ ...fighter, hasMoves: look.figureOf(fighter)?.campClips != null })), haul.client?.takes ?? null);
    this.before = beforeBand(haul, this.loads.lying);
    this.figures = new FiguresSeen(look, fought, haul, this.loads);
    let open = () => {};
    this.opened = new Promise((resolve) => {
      open = resolve;
    });
    this.onOpen = open;
    this.stage = new GateStage(drawing, { look, lamp: LIGHT, className: "after-battle-view", waiting: "Counting heads…" });
    this.rooms = roomsOf(this.stage.band, (id) => this.figures.of(id));
    this.loot = new LootSeen(this.stage.engine.loose, this.stage.band, look, haul);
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

  /** What is thrown, sold and given away. */
  get things(): { readonly loading: boolean } {
    return this.loot;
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

  /** Whoever had the mission done hears how it went, and pays and takes what is theirs or doesn't; as soon as they have answered, the finds are thrown onto the pile, and then sold off it. */
  async bringLoot(told: LootTold): Promise<void> {
    const { now } = this.clock;
    const { client } = this.haul;
    const deal = client && this.troupe.deal({ isServed: client.isServed, pays: this.haul.pay.length > 0, brings: this.loads.brings }, now);
    const thrown = this.troupe.bring(deal?.answers ?? now);
    this.lookAtLoot();
    await Promise.all([deal && this.settleUp(deal, told), this.sellFinds(thrown, deal?.over ?? now, told)]);
    if (!this.isOver) this.lookAtAll();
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
    const { client, pay, finds } = this.haul;
    this.isOver = true;
    this.troupe.settle(fates, now, client?.takes != null);
    for (const id of fates.keys()) this.figures.know(id);
    this.souls.clear();
    this.shafts.clear();
    const then = now - LONG_AGO;
    this.loot.throwDown([], [...finds.keys()].map((find) => ({ find, at: then })));
    this.loot.settleUp(shareOut(pay, pay.map(() => ({ by: CLIENT, at: then }))), client?.takes ? { to: CLIENT, how: { from: "", at: then } } : null);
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
    this.loot.update(this.clock.now);
    this.light.update(seconds);
    this.shafts.update(this.clock.now);
    this.souls.update(this.clock.now);
  }

  layTags(overlay: Overlay): void {
    for (const { id, over } of this.fought) {
      this.layTag(overlay, id, over.tag);
      if (this.stances.has(id)) overlay.cover(over.covering, this.stage.band.roomOf(id));
    }
    if (this.haul.client) this.layTag(overlay, CLIENT, this.haul.client.tag);
    if (this.before.chest) overlay.lay(this.haul.sum, this.stage.footOf(this.line.chest).add(new Vector3(0, SUM_HIGH, 0)), 0);
    this.loot.layTags(overlay, this.clock.now);
  }

  /** Everybody finds their place for the picture's shape; once they are seen, they keep it. */
  resized(): void {
    if (!this.stage.isOpen) this.layOut();
    this.frame();
  }

  /** The client answers, pays, and gets what they asked for. */
  private async settleUp({ answers, pays, passes, over }: Deal, told: LootTold): Promise<void> {
    const { pay } = this.haul;
    const paid = shareOut(pay, pays);
    this.loot.settleUp(paid, passes && { to: CLIENT, how: passes });
    await Promise.all([
      this.at(answers, () => told.answered()),
      ...paid.map(({ payment, share, at }) => this.at(at + FALLS, () => told.landed(pay[payment]?.spoil ?? 0, share))),
      this.at(over, () => {}),
    ]);
  }

  /** The finds land on the pile as they are thrown, and are sold off it one after another, not before `from`. */
  private async sellFinds(thrown: readonly Thrown[], from: number, told: LootTold): Promise<void> {
    if (this.haul.finds.length === 0) return;
    const sold = sellAll(this.loads.lying, thrown, from);
    const found = (find: number) => this.haul.finds[find] as Find;
    this.loot.throwDown(thrown, sold);
    await Promise.all([
      ...thrown.map(({ find, at }) => this.at(at + LANDS, () => told.thrownDown(found(find)))),
      ...sold.map(({ find, at }) => this.at(at + TURNS_INTO_GOLD + FALLS, () => told.landed(found(find).spoil, found(find).share))),
    ]);
    await this.clock.after(CHEST_FULL);
  }

  /** Does something at a time on the field, unless all is over by then. */
  private at(time: number, happens: () => void): Promise<void> {
    return this.clock.after(time - this.clock.now).then(() => {
      if (!this.isOver) happens();
    });
  }

  /** Looks at all of where the loot goes: the chest, the pile if there is one, and whoever pays. */
  private lookAtLoot(): void {
    const { middle: at, across } = lootPictured(this.line, this.before);
    const middle = this.stage.footOf(at);
    this.stage.viewer.lookAtGround(middle, across);
    this.light.over(() => middle, "loot");
  }

  private layTag(overlay: Overlay, id: string, tag: Piece): void {
    const stance = this.stances.get(id);
    if (!stance) return;
    const { tall, wide } = isDown(stance.pose) ? TAKES.lying : TAKES.standing;
    overlay.lay(tag, this.stage.footOf(stance), tall, wide);
  }

  private layOut(): void {
    this.line = this.linedUp();
    this.troupe = this.newTroupe();
    const { chest, pile } = this.line;
    if (this.before.chest) this.stage.models.place("chest", { ...chest, model: this.look.models.chest, height: this.stage.heightAt(chest) });
    this.loot.layOut({ chest: this.stage.footOf(chest), pile: this.stage.footOf(pile) }, this.loads.lying);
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
    const seen = everybodyPictured(this.line, this.fought, this.before, this.troupe.halfWide);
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
    const { spots, chest, pile, client } = this.line;
    const hasMoves = (id: string) => this.figures.of(id)?.campClips != null;
    const isLaden = (id: string) => id === this.loads.brings || (this.loads.of.get(id)?.inArms ?? null) !== null;
    const members: Member[] = this.fought.map(({ id, fell, fate }) => ({ id, fell, fate, spot: spots.get(id) as Standing, hasMoves: hasMoves(id), isLaden: isLaden(id) }));
    if (this.haul.client) members.push({ id: CLIENT, fell: false, fate: null, spot: client, hasMoves: hasMoves(CLIENT), isClient: true });
    const before: Record<"chest" | "pile", Thing | null> = {
      chest: this.before.chest ? { at: chest, room: () => this.stage.models.roomOf("chest") } : null,
      pile: this.before.pile ? { at: pile, room: () => roomThere(PILE_ROOM, pile) } : null,
    };
    const figureOf = (id: string) => this.figures.of(id);
    return new Troupe(members, before, this.loads.of, { walker: walkerOf(this.stage.band, figureOf), rooms: this.rooms, laid: laidOf(this.stage.band.laidDown, figureOf) });
  }

  /** Has everybody ready to do all they may have to do, so that nobody stands waiting for a move. */
  private makeReady(): void {
    const { brings, of } = this.loads;
    const ready = (id: string, clips: readonly string[]) => {
      const figure = this.figures.of(id);
      for (const clip of figure ? clips : []) this.stage.band.makeReady(figure as NonNullable<typeof figure>, { clip, holds: true, loaded: true, raised: 0 });
    };
    for (const { id, fell } of this.fought) ready(id, [...MOVES.onFeet, ...(fell ? MOVES.fallen : []), ...(id === brings || of.get(id)?.inArms != null ? MOVES.laden : [])]);
    if (this.haul.client) ready(CLIENT, MOVES.client);
  }
}
