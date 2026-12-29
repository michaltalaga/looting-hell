import { Vector3 } from "@babylonjs/core";
import { el } from "../../../dom/elements";
import { levelPips } from "../../../dom/levelPips";
import type { CampSceneModel, CampTarget, SceneBuilding } from "../../campScene";
import type { CampLook } from "../../road/campLook";
import { CEMETERY_GATE } from "../../road/cemetery";
import { missionBoardOf } from "../../road/gathering";
import { BOARD } from "../../road/missionBoard";
import type { RoadPlan } from "../../road/roadPlan";
import { pointAt } from "../campModels";
import type { CampStage } from "../campStage";
import type { Overlay } from "../overlay";
import { groundUnderfoot } from "../roadLand";
import type { GravePlace } from "../stage/cemetery";
import type { PersonsPlace } from "../stage/people";
import { planksOf } from "../stage/placesToVisit";
import type { Pickables } from "./pickables";
import { isRelic } from "./relicButtons";

/** How wide the rings are round what can be picked, in metres. */
const RING = { person: 1.15, hire: 1, board: 3.6, building: 6.2, grave: 2.1 } as const;
/** How high over a building's top its plate hangs, in metres. */
const PLATE_ABOVE = 0.35;
/** How high over the road the gate's plate hangs, in metres: over its mouth. */
const GATE_PLATE = 7;
/** What a grave covers to the pointer: from this far before its middle, so tall, both in metres, and this share of it wide. */
const GRAVE = { before: 1.1, tall: 1.9, wide: 0.6 } as const;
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
function signpost(text: string, label: string, onClick: () => void): HTMLButtonElement {
  return el("button", { className: "camp-plate camp-way", attrs: { type: "button", "aria-label": label }, onClick }, el("span", { className: "plate" }, text));
}

const plate = (...words: Parameters<typeof el>[2][]) => el("span", { className: "plate" }, ...words);

/** The buttons laid over the camp, one for whatever can be picked there: buildings, people, graves, where one hires and the missions' board, and the signs to what is out of sight. */
export class CampButtons {
  private readonly look: CampLook;
  private readonly overlay: Overlay;
  private readonly pickables: Pickables;
  private readonly signs: { readonly cemetery: HTMLButtonElement; readonly camp: HTMLButtonElement };
  private model: CampSceneModel | null = null;

  constructor(look: CampLook, overlay: Overlay, pickables: Pickables, { toCemetery, toCamp }: SignsLead) {
    this.look = look;
    this.overlay = overlay;
    this.pickables = pickables;
    this.signs = { cemetery: signpost("Cemetery", "Go to the cemetery", toCemetery), camp: signpost("Camp", "Back to the camp", toCamp) };
  }

  /** Has a button for all that is in the camp now, and for nothing else. */
  show(model: CampSceneModel, { plan, places }: CampStage, graves: readonly GravePlace[]): void {
    this.model = model;
    const present = new Set(["missions", ...(model.gate ? ["hell"] : []), "hire", ...model.buildings.map(({ id }) => `building ${id}`), ...places.map(({ id }) => this.nameOf(id)), ...graves.map(({ id }) => `grave ${id}`)]);
    this.showBuildings(model.buildings, plan);
    for (const grave of graves) this.showGrave(grave);
    for (const place of places) this.showPerson(place);
    this.showSigns(plan);
    this.showHire(plan);
    this.showBoard(plan);
    if (model.gate) this.showGate(plan, model.gate);
    this.pickables.keepOnly((name) => present.has(name) || isRelic(name));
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

  /** Hangs the buildings' plates over their tops, once those are known. */
  hangPlates({ plan, sites }: CampStage): void {
    for (const plot of plan.plots) {
      const button = this.pickables.buttonOf(`building ${plot.id}`);
      const top = sites.topOf(plot.id);
      if (button && top !== null) this.overlay.lay(button, new Vector3(plot.x, top + PLATE_ABOVE, plot.z), 0);
    }
  }

  private showBuildings(buildings: readonly SceneBuilding[], plan: RoadPlan): void {
    for (const { id, name, status, level, maxLevel } of buildings) {
      const plot = plan.plots.find((candidate) => candidate.id === id);
      if (!plot) continue;
      const at = pointAt(plot, plan.heightAt(plot));
      const button = this.pickables.put(`building ${id}`, { target: { kind: "building", id }, className: "camp-plate", label: name, at, ring: RING.building * plot.scale, attrs: { "data-plot": id, "data-focus": `plot:${id}` } });
      button.className = `camp-plate status-${status}`;
      button.replaceChildren(plate(name, level > 0 && levelPips(level, maxLevel)));
      this.overlay.lay(button, at, 0);
    }
  }

  /** Shows somebody where they are. */
  private showPerson(place: PersonsPlace): void {
    const person = this.whoIs(place.id);
    if (!person) return;
    const { kind, id, name, role, isDead } = person;
    const as = isDead ? "body" : kind;
    const button = this.pickables.put(this.nameOf(id), { target: { kind, id }, className: "camp-figure-button", label: isDead ? `The body of ${name}, ${role}` : `${name}, ${role}`, at: place.ground, ring: RING.person, attrs: { [`data-${as}`]: id, "data-focus": `${as}:${id}` } });
    button.replaceChildren(plate(name, kind === "villager" && el("span", { className: "plate-trade" }, role)));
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
    const { name, role } = fighter.figure;
    const button = this.pickables.put(`grave ${id}`, { target: { kind: "fighter", id }, className: "camp-figure-button", label: `The grave of ${name}, ${role}`, at: ground, ring: RING.grave, attrs: { "data-grave": id, "data-focus": `fighter:${id}` }, outline: (stage) => stage.outlines.ofGrave(id) });
    button.replaceChildren(plate(name));
    this.overlay.lay(button, ground.add(new Vector3(0, 0, -GRAVE.before)), GRAVE.tall, GRAVE.wide);
  }

  /** The way to the cemetery, and back to the camp from there: each from the picture's edge while what it leads to is off that side. */
  private showSigns(plan: RoadPlan): void {
    this.overlay.point(this.signs.cemetery, pointAt(CEMETERY_GATE, groundUnderfoot(plan, CEMETERY_GATE)), "left");
    this.overlay.point(this.signs.camp, Vector3.Zero(), "right");
  }

  private showHire(plan: RoadPlan): void {
    const { hire } = this.look.gathering;
    const at = pointAt(hire, groundUnderfoot(plan, hire));
    const button = this.pickables.put("hire", { target: { kind: "hire" }, className: "camp-hire", label: "Hire a fighter", at, ring: RING.hire, attrs: { "data-focus": "hire" } });
    button.replaceChildren(plate("Hire"), el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"));
    this.overlay.lay(button, at, 0);
  }

  /** The board the missions are nailed to opens them. Whoever stands before it sees the camp under and over its planks, so those alone are the board to them. */
  private showBoard(plan: RoadPlan): void {
    const board = missionBoardOf(this.look.gathering);
    if (!board) return;
    const target: CampTarget = { kind: "missions" };
    const at = pointAt(board, groundUnderfoot(plan, board));
    const planks = planksOf(board, at.y);
    const outline = (stage: CampStage) => (stage.isVisited(target) ? planks : stage.outlines.of(target));
    const button = this.pickables.put("missions", { target, className: "camp-figure-button board", label: "Mission board", at, ring: RING.board, attrs: { "data-focus": "board" }, outline });
    button.replaceChildren(plate("Missions"));
    this.overlay.lay(button, at, BOARD.high, BOARD.wide / BOARD.high);
  }

  /** The gate opens the map of what lies behind it. */
  private showGate(plan: RoadPlan, { name, leadsTo }: NonNullable<CampSceneModel["gate"]>): void {
    const at = pointAt(plan.gate, plan.heightAt(plan.gate));
    const button = this.pickables.put("hell", { target: { kind: "hell" }, className: "camp-plate", label: name, at, ring: RING.board, attrs: { "data-focus": "hell" } });
    button.replaceChildren(plate(leadsTo));
    this.overlay.lay(button, at.add(new Vector3(0, GATE_PLATE, 0)), 0);
  }
}
