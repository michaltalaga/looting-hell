import type { TallyModel } from "../../../application/view/tallyModel";
import { Vector3 } from "../../space/vector3";
import { levelPips } from "../../ui/parts/levelPips";
import { plate, trade } from "../../ui/parts/plate";
import { hireMark, TO_HIRE } from "../../ui/parts/toHire";
import type { PieceOf } from "../../ui/piece";
import { pressable } from "../../ui/pieces";
import type { CampSceneModel, CampTarget, SceneBuilding } from "../campScene";
import { isSameTarget } from "../campScene";
import type { ShutIn } from "../components/shutIn";
import { shutIn } from "../components/shutIn";
import type { CampLook } from "../road/campLook";
import type { GroundPoint } from "../road/ground";
import { planksOf } from "../road/missionBoard";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { missionBoardOf, tallyBoardOf } from "../road/sceneryNow";
import { TALLY } from "../road/tallyBoard";
import { pointAt } from "../road/thing";
import type { CampStage } from "../stage/campStage";
import type { GravePlace } from "../stage/cemetery";
import type { PersonsPlace } from "../stage/people";
import type { Overlay } from "./overlay";
import type { Pickables } from "./pickables";
import { isSmallThing } from "./smallThingButtons";

/** How wide the rings are round what can be picked, in metres. */
const RING = { person: 1.15, hire: 1, board: 3.6, tally: 1.5, building: 6.2, grave: 2.1, notice: 2 } as const;
/** How high over a building's top its plate hangs, in metres. */
const PLATE_ABOVE = 0.35;
/** No lower than this over a plot where somebody waits, as it would hide their face, in metres. */
const OVER_WHO_WAITS = 2.5;
/** How high over the road the gate's plate hangs, in metres: over its mouth. */
const GATE_PLATE = 7;
/** What a grave covers to the pointer: from this far before its middle, so tall, both in metres, and this share of it wide. */
const GRAVE = { before: 1.1, tall: 1.9, wide: 0.6 } as const;
/** What a notice covers to the pointer: so tall, in metres, and this share of it wide. */
const NOTICE = { tall: 4.4, wide: 0.6 } as const;
/** What the names of the dead begin with among what can be picked, for as long as they are seen on the way to their graves. */
const BODY = "body ";

/** Somebody seen in the camp: one of the band, a villager, or one of the dead who is carried to their grave. */
interface Person {
  readonly kind: "fighter" | "villager";
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly isDead: boolean;
}

/** Where the signs at the picture's edges take the player. */
export interface SignsLead {
  readonly toCemetery: () => void;
  readonly toCamp: () => void;
}

/** A plate that takes the player to another part of the camp. */
const signpost = (text: string, label: string, press: () => void): PieceOf<"button"> => pressable({ name: "camp-plate camp-way", label, press }, plate(text));

/** The buttons laid over the camp, one for whatever can be picked there: buildings, people, graves, where one hires and the missions' board, and the signs to what is out of sight. */
export class CampButtons {
  private readonly look: CampLook;
  private readonly overlay: Overlay;
  private readonly pickables: Pickables;
  private readonly signs: { readonly cemetery: PieceOf<"button">; readonly camp: PieceOf<"button"> };
  private model: CampSceneModel | null = null;

  constructor(look: CampLook, overlay: Overlay, pickables: Pickables, { toCemetery, toCamp }: SignsLead) {
    this.look = look;
    this.overlay = overlay;
    this.pickables = pickables;
    this.signs = { cemetery: signpost("Cemetery", "Go to the cemetery", toCemetery), camp: signpost("Camp", "Back to the camp", toCamp) };
  }

  /** Has a button for all that is in the camp now, and for nothing else. */
  show(model: CampSceneModel, { plan, look, places, bearers }: CampStage, graves: readonly GravePlace[]): void {
    this.model = model;
    const present = new Set([...(model.missions.length > 0 ? ["missions"] : []), ...(model.tally ? ["tally"] : []), ...(model.gate ? ["hell"] : []), "hire", ...model.notices.map(({ id }) => `notice ${id}`), ...model.buildings.map(({ id }) => `building ${id}`), ...places.map(({ id }) => this.nameOf(id)), ...graves.map(({ id }) => `grave ${id}`)]);
    this.showBuildings(model.buildings, plan);
    for (const grave of graves) this.showGrave(grave);
    for (const place of places) this.showPerson(place, shutIn(bearers, place.id));
    this.showSigns(plan);
    this.showHire(plan, look);
    if (model.missions.length > 0) this.showBoard(plan, look);
    for (const notice of model.notices) this.showNotice(plan, notice);
    if (model.tally) this.showTally(plan, look, model.tally);
    if (model.gate) this.showGate(plan, model.gate);
    this.pickables.keepOnly((name) => present.has(name) || isSmallThing(name));
  }

  /** Keeps the buttons of those on the move with them. The dead are on the move for as long as they are seen. */
  goWith(walkers: readonly PersonsPlace[]): void {
    const seen = new Set(walkers.map(({ id }) => this.nameOf(id)));
    this.pickables.keepOnly((name) => !name.startsWith(BODY) || seen.has(name));
    for (const place of walkers) {
      // One who has only now come out of the gate of Hell has no button yet.
      if (this.pickables.has(this.nameOf(place.id))) this.layPerson(place);
      else this.showPerson(place);
    }
  }

  /** Somebody's button for as long as their name shows on it. */
  nameOver(id: string): PieceOf<"live"> | null {
    const name = this.nameOf(id);
    return this.pickables.isNamed(name) ? this.pickables.buttonOf(name) : null;
  }

  /** Hangs the buildings' plates over their tops, once those are known. */
  hangPlates({ plan, sites }: CampStage): void {
    for (const plot of plan.plots) {
      const button = this.pickables.buttonOf(`building ${plot.id}`);
      const top = sites.topOf(plot.id);
      const least = this.isWaitedFor(plot.id) ? plan.heightAt(plot) + OVER_WHO_WAITS : -Infinity;
      if (button && top !== null) this.overlay.hang(button, new Vector3(plot.x, Math.max(least, top + PLATE_ABOVE), plot.z));
    }
  }

  private isWaitedFor(building: string): boolean {
    return this.model?.buildings.some(({ id, waiting }) => id === building && waiting !== null) ?? false;
  }

  private showBuildings(buildings: readonly SceneBuilding[], plan: RoadPlan): void {
    for (const { id, name, status, level, maxLevel, waiting } of buildings) {
      const plot = plan.plots.find((candidate) => candidate.id === id);
      if (!plot) continue;
      const at = pointAt(plot, plan.heightAt(plot));
      const button = this.pickables.put(`building ${id}`, { target: { kind: "building", id }, look: `camp-plate status-${status}`, key: `plot:${id}`, label: waiting ? `${name}. ${waiting.needs}` : name, at, ring: RING.building * plot.scale, marks: { plot: id }, face: [plate(name, waiting ? trade(waiting.needs) : level > 0 && levelPips(level, maxLevel))] });
      this.overlay.hang(button, at);
    }
  }

  /** Shows somebody where they are. Whoever won't have what they are in opened is one with it to the pointer, and nobody knows of them before they are heard: until then there is only what is shut. */
  private showPerson(place: PersonsPlace, within: ShutIn | null = null): void {
    const person = this.whoIs(place.id);
    if (!person) return;
    const { kind, id, name, role, isDead } = person;
    const as = isDead ? "body" : kind;
    const isShut = within !== null && !isSameTarget(this.model?.selected ?? null, { kind, id });
    this.pickables.put(this.nameOf(id), {
      target: { kind, id },
      look: "camp-figure-button",
      key: `${as}:${id}`,
      label: isShut ? within.offer : isDead ? `The body of ${name}, ${role}` : `${name}, ${role}`,
      at: place.ground,
      ring: RING.person,
      marks: { [as]: id },
      face: [isShut ? plate(within.offer) : plate(name, kind === "villager" && trade(role))],
      ...(within && { outline: ({ models }) => models.outlineOf(within.thing) }),
    });
    this.layPerson(place);
  }

  /** Lays somebody's button and ring where they are. */
  private layPerson({ id, ground, raised, tall, wide }: PersonsPlace): void {
    const name = this.nameOf(id);
    const button = this.pickables.buttonOf(name);
    if (!button) return;
    this.pickables.move(name, ground.add(new Vector3(0, raised, 0)));
    this.overlay.lay(button, ground, tall, wide);
  }

  /** What somebody who is seen is called among what can be picked. The dead have their graves there too, as those may be far from where they are carried yet. */
  private nameOf(id: string): string {
    if (this.look.villager(id)) return `villager ${id}`;
    return this.isDead(id) ? `${BODY}${id}` : `fighter ${id}`;
  }

  private isDead(id: string): boolean {
    return this.model?.dead.some((fighter) => fighter.id === id) ?? false;
  }

  private whoIs(id: string): Person | null {
    const fighter = [...(this.model?.band ?? []), ...(this.model?.dead ?? [])].find((member) => member.id === id);
    if (fighter) return { kind: "fighter", id, name: fighter.figure.name, role: fighter.figure.role, isDead: this.isDead(id) };
    const villager = this.look.villager(id);
    return villager && { kind: "villager", id, name: villager.name, role: villager.trade, isDead: false };
  }

  private showGrave({ id, ground }: GravePlace): void {
    const fighter = this.model?.dead.find((candidate) => candidate.id === id);
    if (!fighter) return;
    const { figure: { name, role }, epitaph } = fighter;
    const button = this.pickables.put(`grave ${id}`, { target: { kind: "fighter", id }, look: "camp-figure-button", key: `fighter:${id}`, label: `The grave of ${name}, ${role}${epitaph ? `. ${epitaph}` : ""}`, at: ground, ring: RING.grave, marks: { grave: id }, face: [plate(name, epitaph && trade(epitaph))], outline: (stage) => stage.outlines.ofGrave(id) });
    this.overlay.lay(button, ground.add(new Vector3(0, 0, -GRAVE.before)), GRAVE.tall, GRAVE.wide);
  }

  /** The way to the cemetery, once there is one, and back to the camp from there: each from the picture's edge while what it leads to is off that side. */
  private showSigns(plan: RoadPlan): void {
    const { graveyard, gathers } = plan;
    const at = (place: GroundPoint) => graveyard.hasGate ? pointAt(place, groundUnderfoot(plan, place)) : null;
    this.overlay.point(this.signs.cemetery, at(graveyard.entrance), "left");
    this.overlay.point(this.signs.camp, at(gathers), "right");
  }

  private showHire(plan: RoadPlan, { gathering: { hire } }: CampLook): void {
    const at = pointAt(hire, groundUnderfoot(plan, hire));
    const button = this.pickables.put("hire", { target: { kind: "hire" }, look: "camp-hire", key: "hire", label: TO_HIRE.label, at, ring: RING.hire, face: [plate(TO_HIRE.says), hireMark()] });
    this.overlay.lay(button, at, 0);
  }

  /** What the missions are nailed to opens them, once there are any. Whoever stands before it sees the camp round its planks, so those alone are the board to them. */
  private showBoard(plan: RoadPlan, look: CampLook): void {
    const board = missionBoardOf(look);
    if (!board) return;
    const { scale = 1 } = board;
    const target: CampTarget = { kind: "missions" };
    const at = pointAt(board, groundUnderfoot(plan, board));
    const planks = planksOf(board, at.y);
    const [topLeft, topRight] = planks as [Vector3, Vector3];
    const outline = (stage: CampStage) => (stage.isVisited(target) ? planks : stage.outlines.of(target));
    const button = this.pickables.put("missions", { target, look: "camp-plate", key: "board", label: "Missions", at, ring: RING.board * scale, face: [plate("Missions")], outline });
    this.overlay.hang(button, Vector3.Lerp(topLeft, topRight, 0.5).add(new Vector3(0, PLATE_ABOVE, 0)));
  }

  /** What hangs at the gate is read by a click on it. */
  private showNotice(plan: RoadPlan, { id, heading }: CampSceneModel["notices"][number]): void {
    const place = this.look.noticeAt(id);
    if (!place) return;
    const at = pointAt(place, groundUnderfoot(plan, place));
    const button = this.pickables.put(`notice ${id}`, { target: { kind: "notice", id }, look: "camp-figure-button", key: `notice:${id}`, label: heading, at, ring: RING.notice, face: [plate("Notice")] });
    this.overlay.lay(button, at, NOTICE.tall, NOTICE.wide);
  }

  /** The coffin lid that missions without a death are counted on, where it stands. */
  private showTally(plan: RoadPlan, look: CampLook, { counts, count }: TallyModel): void {
    const board = tallyBoardOf(look);
    if (!board) return;
    const at = pointAt(board, groundUnderfoot(plan, board));
    const says = `${counts}: ${count}`;
    const button = this.pickables.put("tally", { target: { kind: "tally" }, look: "camp-figure-button coffin-lid", key: "tally", label: says, at, ring: RING.tally, face: [plate(says)] });
    this.overlay.lay(button, at, TALLY.high, TALLY.wide / TALLY.high);
  }

  /** The gate opens the map of what lies behind it. */
  private showGate(plan: RoadPlan, { name, leadsTo }: NonNullable<CampSceneModel["gate"]>): void {
    const at = pointAt(plan.gate, plan.heightAt(plan.gate));
    const button = this.pickables.put("hell", { target: { kind: "hell" }, look: "camp-plate", key: "hell", label: name, at, ring: RING.board, face: [plate(leadsTo)] });
    this.overlay.hang(button, at.add(new Vector3(0, GATE_PLATE, 0)));
  }
}
