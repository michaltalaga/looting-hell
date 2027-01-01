import type { MissionCardModel } from "../../../application/view/missionCardModel";
import type { SheetStrip } from "../../board/missionBoardView";
import type { Speech } from "../../speech/speech";
import type { Canvas, Piece } from "../../ui/piece";
import type { View, ViewMaker } from "../../ui/view";
import type { CampCanvas, CampCanvasMaker } from "../campEngine";
import type { CampListener } from "../campMoments";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, Prompter, SheetMaker, ChalkMaker } from "../campScene";
import { buildingOf } from "../campScene";
import type { FramePace } from "../framePace";
import type { CampLook } from "../road/campLook";
import type { Room } from "../road/missionBoard";
import { asRoadsideBuilding } from "../road/gathering";
import type { RoadPlan } from "../road/roadPlan";
import { layRoad, siteOf } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import { CampStage } from "../stage/campStage";
import type { GravePlace } from "../stage/cemetery";
import { BoardVisit } from "./boardVisit";
import { CampButtons } from "./campButtons";
import { Curtain } from "./curtain";
import { Following } from "./following";
import type { Place } from "./following";
import { GateVisit } from "./gateVisit";
import { GoodsTags } from "./goodsTags";
import { KeptDrawn } from "./keptDrawn";
import { Overlay } from "./overlay";
import { Pickables } from "./pickables";
import { partOf } from "./pictureParts";
import { SmallThingButtons } from "./smallThingButtons";
import { Steering } from "./steering";

/** What the camp, and every view before the gate, is drawn with. */
export interface CampDrawnWith {
  /** Makes the view that it is seen in. */
  readonly seenIn: ViewMaker;
  readonly drawOn: CampCanvasMaker;
  /** Whether the player would rather see nothing move that needn't. */
  readonly still: () => boolean;
  /** How far everything moves on between two frames. */
  readonly pace: FramePace;
}

/** What the camp is drawn with besides. */
export interface RoadCampDrawnWith extends CampDrawnWith {
  /** Chalks the strokes on the board that counts missions without a death. */
  readonly chalk: ChalkMaker;
}

const MS = 1000;

/**
 * The camp in 3D: the band gathered in front, and beyond the bridge the road climbing past the buildings to the gate
 * of Hell. The player drags the ground along to move, goes up to what they point at with the wheel, looks round with the
 * right button, and picks whatever stands there by buttons laid over the picture, so the camp also works with a keyboard
 * and a screen reader.
 */
export function roadCampScene(drawnWith: RoadCampDrawnWith): CampSceneMaker {
  return (...asked) => new RoadCampScene(drawnWith, ...asked);
}

/** Puts the view together: the stage that the camp stands on, frame by frame, and round it what each has a job of its own, the buttons over it, the player's steering and the walk to the missions' board. */
class RoadCampScene implements CampScene {
  readonly piece: Piece;
  /** Has the viewer walk up to the missions. */
  readonly board: BoardVisit;
  readonly prompter: Prompter = {
    thingsToDo: (id) => this.stage?.thingsToDo(id) ?? [],
    ask: (id, what) => {
      const { stage, model } = this;
      if (!stage || !model || !stage.ask(id, what)) return false;
      this.show(model);
      this.following.goAlong(stage, id);
      return true;
    },
  };
  readonly speech: Pick<Speech, "say"> = { say: (...talk) => this.stage?.speech.say(...talk) };
  private readonly look: CampLook;
  private readonly view: View;
  private readonly canvas: CampCanvas;
  private readonly overlay: Overlay;
  private readonly curtain: Curtain;
  private readonly pickables: Pickables;
  private readonly buttons: CampButtons;
  private readonly smallThings: SmallThingButtons;
  private readonly goodsTags: GoodsTags;
  private readonly steering: Steering;
  private readonly gateVisit = new GateVisit();
  private readonly following = new Following();
  private readonly missions: KeptDrawn<readonly MissionCardModel[], SheetStrip>;
  /** How many missions nobody has died on; null where nobody counts them. */
  private readonly tally: KeptDrawn<number | null, Canvas>;
  /** `site`: in which of its places on the road the camp is, null for one that has only one. */
  private readonly makeStage: (plan: RoadPlan, site: number | null) => CampStage;
  private readonly still: () => boolean;
  private readonly pace: FramePace;
  private readonly hear: CampListener;
  private stage: CampStage | null = null;
  private stageKey = "";
  private graves: readonly GravePlace[] = [];
  private model: CampSceneModel | null = null;
  /** Whether the player has seen the camp since they last came to it: only then does anybody walk. */
  private isLookedAt = false;
  /** Whether everything that can be picked is lit up, as the player asks for it with a key held. */
  private isAllLit = false;
  /** Whether anything has moved since the buttons were laid over it. */
  private stale = true;
  private last = performance.now();

  constructor({ seenIn, drawOn, still, pace, chalk }: RoadCampDrawnWith, { look }: CampSetting, pick: (target: CampTarget | null) => void, sheets: SheetMaker, whereabouts: Whereabouts, hear: CampListener, room: () => Room) {
    this.look = look;
    this.still = still;
    this.pace = pace;
    this.hear = hear;
    // Whatever can be picked lies over the picture, so a click on the picture itself is one beside all of it.
    const view = this.view = seenIn({
      name: "camp-scene road",
      marks: { testid: "camp-scene", scene: "camp", state: "loading" },
      press: () => {
        this.seenEnough();
        pick(null);
      },
    });
    this.piece = view.piece;
    this.canvas = drawOn(view.canvas);
    this.curtain = new Curtain(view, "Setting up camp…");
    const moved = () => {
      this.stale = true;
    };
    this.makeStage = (plan, site) => {
      whereabouts.standsIn(site);
      return new CampStage((place) => this.canvas.camp(place), plan, look, whereabouts, {
        changed: moved,
        rested: () => {
          if (this.model) this.show(this.model);
        },
        hear,
        clear: () => partOf(view, room()),
        still,
      });
    };
    const stage = () => this.stage;
    this.overlay = new Overlay(view.layer);
    this.pickables = new Pickables(this.overlay, {
      pick: (target) => {
        pick(target);
        const building = buildingOf(target);
        if (building !== null) this.visit(building);
      },
      selected: () => this.model?.selected ?? null,
      isVisited: (target) => this.stage?.isVisited(target) ?? false,
      ring: (picked) => this.stage?.ring(picked),
      // Whoever is pointed at may hold themselves otherwise than when they were covered last.
      pointedElsewhere: moved,
    });
    this.smallThings = new SmallThingButtons(this.overlay, this.pickables);
    this.goodsTags = new GoodsTags(this.overlay);
    this.buttons = new CampButtons(look, this.overlay, this.pickables, {
      toCemetery: () => {
        this.leaveOff();
        this.stage?.camera.seeGraves();
      },
      toCamp: () => {
        this.leaveOff();
        this.stage?.camera.goTo(this.stage.camera.home);
      },
    });
    const isWanted = () => !this.canvas.isGone;
    this.missions = new KeptDrawn({ name: "The missions' sheets", draw: sheets, hang: (strip) => this.stage?.boards.sheets?.nail(strip), isWanted });
    this.tally = new KeptDrawn({ name: "The tally in chalk", draw: async (count) => (count === null ? null : chalk(count)), hang: (picture) => this.stage?.boards.tally?.write(picture), isWanted });
    this.board = new BoardVisit({
      view,
      stage,
      missions: () => this.model?.missions.length ?? 0,
      isSeen: () => !this.curtain.isClosed,
      setsOff: () => this.leaveOff(),
      steersOver: (laid) => this.steering.steerOver(laid),
    });
    this.steering = new Steering({
      view,
      stage,
      pointed: () => this.pickables.pointed,
      isUpClose: () => this.board.isReading,
      steered: () => {
        this.following.leaveOff();
        this.board.steeredAway();
      },
      keyed: () => this.seenEnough(),
      hear,
    });
    view.listen(() => this.fit());
    this.setShown(true);
  }

  show(model: CampSceneModel): void {
    this.model = model;
    const before = this.everybody;
    const stage = this.stageFor(model);
    stage.build(model.buildings);
    stage.settle(model, this.isLookedAt && !this.still());
    if (!this.isLookedAt) this.gateVisit.begin(stage);
    this.graves = stage.bury();
    this.buttons.show(model, stage, this.graves);
    if (stage.boards.sheets) this.missions.show(this.stageKey, model.missions);
    if (stage.boards.tally) this.tally.show(this.stageKey, model.tally?.count ?? null);
    this.pickables.mark();
    if (model.selected === null) stage.onlooker.leave();
    this.following.changed(stage, model.selected, { before, now: this.everybody });
    this.stale = true;
    this.sayState();
  }

  setShown(shown: boolean): void {
    if (!shown) {
      this.canvas.onFrame(null);
      this.isLookedAt = false;
      this.board.rest();
      return;
    }
    this.steering.letGoOfKeys();
    this.last = performance.now();
    this.stale = true;
    this.canvas.onFrame(() => this.draw());
  }

  dispose(): void {
    this.steering.dispose();
    this.overlay.clear();
    this.view.remove();
    this.canvas.dispose();
  }

  /** Where everybody is and belongs at this moment, the dead in their graves. */
  private get everybody(): readonly Place[] {
    return [...(this.stage?.places ?? []), ...this.graves.map(({ id, ground }) => ({ id, ground, belongs: ground }))];
  }

  /** The stage of the camp, the same as long as its buildings and its place are: raising one leaves the rest where they were. */
  private stageFor({ buildings, place }: CampSceneModel): CampStage {
    const site = place && siteOf(place);
    const key = [site, place?.hasCemetery && place.leftAtGate, ...buildings.map(({ id }) => id)].join();
    if (this.stage && key === this.stageKey) return this.stage;
    this.stageKey = key;
    return this.stage = this.makeStage(layRoad(buildings.map(({ id }) => asRoadsideBuilding(id, this.look.lifeAt(id))), place), site);
  }

  private draw(): void {
    const now = performance.now();
    const passed = (now - this.last) / MS;
    this.last = now;
    const stage = this.stage;
    if (!stage) return;
    this.lightAll(this.steering.asksForMore);
    for (const seconds of this.pace(passed)) this.moveOn(stage, seconds);
    const wasClosed = this.curtain.isClosed;
    this.curtain.draw({ loading: this.loading, isReady: () => stage.isReady(), draw: () => stage.draw() }, passed);
    if (wasClosed && !this.curtain.isClosed) this.hear({ type: "opened" });
    // Where things are on the screen is known only once they have been drawn.
    if (!this.curtain.isClosed && this.stale) this.layButtons(stage);
    this.isLookedAt = !this.curtain.isClosed;
    this.board.laySheets(stage);
    this.sayState();
  }

  private lightAll(isLit: boolean): void {
    if (this.isAllLit === isLit) return;
    this.isAllLit = isLit;
    this.overlay.lightAll(isLit);
    // Everybody may hold themselves otherwise than when they were covered last.
    this.stale = true;
  }

  private moveOn(stage: CampStage, seconds: number): void {
    this.board.lead(stage);
    this.steering.goByKeys(seconds);
    const before = stage.speech.spoken;
    if (stage.update(seconds, this.canvas.aspect, !this.curtain.isClosed) || stage.speech.spoken.length + before.length > 0) this.stale = true;
    this.gateVisit.update(stage);
    if (this.goodsTags.isOutdated(stage)) this.stale = true;
    const { walkers } = stage;
    this.buttons.goWith(walkers);
    if (walkers.length === 0) return;
    this.following.goWith(stage, walkers);
    this.pickables.ring();
    this.stale = true;
  }

  /** The plates go over their buildings' tops, and what covers things over them, once those are known. */
  private layButtons(stage: CampStage): void {
    // Whoever isn't drawn yet can't be covered before they are.
    this.stale = stage.band.loading;
    this.buttons.hangPlates(stage);
    this.smallThings.show(stage);
    this.goodsTags.lay(stage);
    this.pickables.cover(stage);
    this.overlay.say(stage.speech.spoken, { headOf: (id) => stage.band.crownOf(id), nameOver: (id) => this.buttons.nameOver(id) });
    const { width, height } = this.view.size;
    this.overlay.arrange(stage.camera.eye, width, height);
  }

  private fit(): void {
    // Put away, it has no size, and keeps the one it had.
    if (this.view.size.width === 0) return;
    this.canvas.resize();
    this.stale = true;
  }

  /** The player has seen enough of how the band is met at the gate; says whether they were looking on there. */
  private seenEnough(): boolean {
    return this.stage !== null && this.gateVisit.leave(this.stage);
  }

  /** Has the viewer come up to a building, now that its card is laid out beside it. */
  private visit(id: string): void {
    this.leaveOff();
    this.stage?.onlooker.visit(id);
  }

  /** The player goes elsewhere: the viewer neither goes with anybody any more nor up to anything. */
  private leaveOff(): void {
    this.following.leaveOff();
    this.steering.forgetGoal();
  }

  private get loading(): boolean {
    return this.missions.loading || this.tally.loading || (this.stage?.loading ?? true);
  }

  /** `building`: all of the camp is there, and the player watches something of it go up or come down. */
  private sayState(): void {
    this.view.sayState(this.curtain.isClosed || this.loading ? "loading" : this.stage?.sites.busy ? "building" : "ready");
  }
}
