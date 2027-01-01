import type { CampPlaceModel, WaitingModel } from "../../application/view/campGrowthModel";
import type { FigureModel } from "../../application/view/figureModel";
import type { FindModel } from "../../application/view/findModel";
import type { MissionCardModel } from "../../application/view/missionCardModel";
import type { NoticeModel } from "../../application/view/noticeModel";
import type { RelicModel } from "../../application/view/relicModel";
import type { StowedModel } from "../../application/view/stowedModel";
import type { TallyModel } from "../../application/view/tallyModel";
import type { ImprovementStatus, LastBattle } from "../../application/view/viewModel";
import type { LaidBoard, SheetStrip } from "../board/missionBoardView";
import type { Speech } from "../speech/speech";
import type { Canvas, Piece, PictureRoom, Turntable } from "../ui/piece";
import type { Place } from "../ui/place";
import type { CampListener } from "./campMoments";
import type { CampLook, Likeness } from "./road/campLook";
import type { Doing } from "./road/gathering";
import type { Room } from "./road/missionBoard";
import type { Whereabouts } from "./road/whereabouts";

/** What the player can pick in the camp, a fighter alive or dead and a villager among it: the missions and the gate of hell are ways out of it, and everything else shows its card beside the scene. A relic goes by its loot's id, and is picked where it lies, in a building; so is what the stray has brought, by his den. */
export type CampTarget =
  | { readonly kind: "building"; readonly id: string }
  | { readonly kind: "relic"; readonly id: string; readonly building: string }
  | { readonly kind: "fighter"; readonly id: string }
  | { readonly kind: "villager"; readonly id: string }
  | { readonly kind: "find"; readonly id: string }
  | { readonly kind: "hire" }
  | { readonly kind: "notice"; readonly id: string }
  | { readonly kind: "missions" }
  | { readonly kind: "tally" }
  | { readonly kind: "hell" };

/** A building as the scene shows it: built or not, and how far. */
export interface SceneBuilding {
  readonly id: string;
  readonly name: string;
  readonly kindName: string;
  readonly status: ImprovementStatus;
  readonly level: number;
  readonly maxLevel: number;
  /** How far it has come on its way up to its level, from 0 to 1: all of it unless it is being built. */
  readonly raised: number;
  /** Its level in words, such as "Not built" or "Level 1 of 3". */
  readonly levelLabel: string;
  /** The relics that lie in it, in the order they came in. */
  readonly relics: readonly RelicModel[];
  /** Whoever waits for it to be begun, and who turned up in the camp for it, by their id, whether or not it is built by now; null where nobody did. */
  readonly waiting: WaitingModel | null;
  readonly comer: string | null;
}

/** A fighter of the band, as a scene shows them. */
export interface SceneFighter {
  readonly id: string;
  readonly recruitId: string;
  readonly lastingInjuries: readonly string[];
  readonly figure: FigureModel;
  /** Whether they are hurt and miss battles. */
  readonly recovering: boolean;
  /** Whether they wait for wages the band couldn't pay. */
  readonly owed: boolean;
  readonly level: string;
  /** How many times they have risen a level. */
  readonly advances: number;
  /** What is wrong with them; nothing for somebody unhurt. */
  readonly wounds: readonly string[];
  /** What is written on the grave of one of the dead besides their name, if anything. */
  readonly epitaph?: string | null;
}

/** What the scene shows now: its buildings, its band, the missions on offer, and what the player picked. */
export interface CampSceneModel {
  /** Where a camp that moves down the road is by now; null for one that has always stood by the stream. */
  readonly place: CampPlaceModel | null;
  readonly buildings: readonly SceneBuilding[];
  readonly band: readonly SceneFighter[];
  /** Those of the band who died, in that order: each has a grave. */
  readonly dead: readonly SceneFighter[];
  readonly lastBattle: LastBattle;
  /** A sheet for each hangs on the board, where it is seen standing. */
  readonly missions: readonly MissionCardModel[];
  /** What is chalked on the board that counts missions without a death; null while there is none. */
  readonly tally: TallyModel | null;
  /** The drolleries to be seen now, by id. */
  readonly drolleries: readonly string[];
  /** What hangs at the gate behind the camp to be read, each where the camp has a place for it. */
  readonly notices: readonly Pick<NoticeModel, "id" | "heading">[];
  /** What the camp's stray may bring now. */
  readonly finds: readonly FindModel[];
  /** What those who live here were brought out of Hell and keep, in the order it came. */
  readonly stowed: readonly StowedModel[];
  /** What that gate is called and where it leads; null where it just stands there. */
  readonly gate: { readonly name: string; readonly leadsTo: string } | null;
  readonly selected: CampTarget | null;
}

/** Pictures of the camp's people, of what they fight with and of what they bring home, each taken the first time it is asked for; null where one can't be, or isn't wanted any more by the time its turn comes. */
export interface CampPictures {
  /** A fighter, or a villager, head to toe, with what they carry and the injuries they have for good; a wounded one is down on a knee. */
  fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureRoom): Promise<string | null>;
  /** The same fighter to be turned round, looking just as in their picture; null for one with no figure. */
  turntable(look: CampLook, fighter: Likeness, wounded: boolean): Promise<Turntable | null>;
  /** A relic from the band's loot, alone and as large as fits; null for loot with no model, such as coin. */
  relic(look: CampLook, lootId: string, room: PictureRoom): Promise<string | null>;
  /** A weapon, alone and as large as fits; null for one with no model. */
  weapon(look: CampLook, equipmentId: string, room: PictureRoom): Promise<string | null>;
}

/** What a scene is drawn from: what the warband's camp is made of, and pictures of it. */
export interface CampSetting {
  readonly look: CampLook;
  readonly pictures: CampPictures;
}

/** The missions' sheets as a board in a scene shows them, or null where they can't be drawn. */
export type SheetMaker = (missions: readonly MissionCardModel[]) => Promise<SheetStrip | null>;

/** Chalks so many strokes on a picture of nothing else, for a board that stands in a scene; null where they can't be drawn. */
export type ChalkMaker = (count: number) => Canvas | null;

/** The missions laid over a scene, to be read once the viewer is before the board standing in it. */
export interface SheetsOver extends Pick<LaidBoard, "follow"> {
  /** Where they are laid: the player steers the viewer over them as over the scene. */
  readonly over: Place;
  /** The part of the view they are read in. */
  room(): Room;
  /** Told that the player has steered the viewer away from the board. */
  leave(): void;
}

/** The mission board standing in a scene, which the viewer can be brought up to. */
export interface StandingBoard {
  /**
   * Brings the viewer up to the board until it is right behind the sheets laid over the scene, and keeps it there
   * however those change. They walk there, with those sheets following its own, or stand there at once. Resolves once
   * they are there, with the camp drawn round them when they didn't walk. The camp round the board can be picked from
   * and steered in meanwhile, as at a building.
   */
  comeUp(sheets: SheetsOver, atOnce: boolean): Promise<void>;
  /** Lets the viewer walk back to where they were, or go on from the board to where the player has steered them, the sheets following again, or has them there at once; resolves once those are of no more use. */
  goBack(atOnce: boolean): Promise<void>;
}

/** Has the villagers of a scene do what they do there when it is asked for, rather than when its turn comes, for whoever wants to look at it. */
export interface Prompter {
  /** What a villager can be asked to do, each thing once; nothing of somebody whose work stays for good, as whoever digs the graves. */
  thingsToDo(villagerId: string): readonly Doing[];
  /** Has them go and do one of those things at once, or everything, one thing after another, and the viewer go with them. Says whether they are free to. */
  ask(villagerId: string, what: Doing | "everything"): boolean;
}

/**
 * The camp as the player looks at it, in 3D or as what stands in for it where no 3D is drawn: a provider, chosen at
 * the composition root. It is made once and then told what changed. Whatever the player picks is reported, and the
 * camp's screen shows its card.
 */
export interface CampScene {
  readonly piece: Piece;
  show(model: CampSceneModel): void;
  /** Whether the player looks at it now: while they are on another screen, it rests. */
  setShown(shown: boolean): void;
  /** The mission board, where it is seen standing. */
  readonly board?: StandingBoard;
  /** Where villagers are seen about their work. */
  readonly prompter?: Prompter;
  /** Has people who are seen there say something, written over their heads. */
  readonly speech?: Pick<Speech, "say">;
  dispose(): void;
}

/** Makes a camp scene, which reports what the player picks, or null once they click where there is nothing to pick. One the player walks about in starts at their `whereabouts` and keeps them; one that shows things happen tells of them, and shows them in the `room` that nothing is laid over. */
export type CampSceneMaker = (setting: CampSetting, pick: (target: CampTarget | null) => void, sheets: SheetMaker, whereabouts: Whereabouts, hear: CampListener, room: () => Room) => CampScene;

/** The building something that is picked is, or lies in; null for whatever is in none. */
export function buildingOf(target: CampTarget): string | null {
  if (target.kind === "relic") return target.building;
  return target.kind === "building" ? target.id : null;
}

/** What the player is back at once they put away what they picked: the building a relic lies in, or nothing. */
export const behind = (target: CampTarget): CampTarget | null => (target.kind === "relic" ? { kind: "building", id: target.building } : null);

/** The same target, whatever object holds it. */
export function isSameTarget(a: CampTarget | null, b: CampTarget | null): boolean {
  if (a === null || b === null) return a === b;
  return a.kind === b.kind && ("id" in a ? a.id : null) === ("id" in b ? b.id : null);
}
