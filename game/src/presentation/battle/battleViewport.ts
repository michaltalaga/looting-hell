import type { FighterShown } from "../../application/view/battle/battlePicture";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { EngineCanvas, EngineCanvasMaker } from "../engine/engineCanvas";
import type { Spot } from "../space/spot";
import { Changes } from "../ui/changes";
import type { CameraMove, KeyPress } from "../ui/heldKeys";
import { HeldKeys } from "../ui/heldKeys";
import type { Child, Piece } from "../ui/piece";
import { box, line, live, strong } from "../ui/pieces";
import type { Place } from "../ui/place";
import type { View, ViewMaker } from "../ui/view";
import { inSteps } from "../ui/wheelSteps";
import { BoardHand } from "./boardHand";
import type { PlacedSign } from "./boardSigns";
import { BoardSigns } from "./boardSigns";
import type { BoardStage } from "./boardStage";
import type { Picture } from "./clearPart";
import { clearPart } from "./clearPart";
import type { FrameRateReading } from "./frameRate";
import { FrameRateMeter } from "./frameRate";
import { LaidTags } from "../ui/laidTags";
import { LitFighter } from "./litFighter";
import type { BoxInput } from "./pickBox";
import { PickBox } from "./pickBox";
import { TAG_ORDER } from "./tagOrder";
import "./battleView.css";

/** How fast held keys move the camera: its aim in metres a second, its turn in radians a second, its zoom in steps a second (see BoardStage.zoom). */
const PAN_SPEED = 14;
const TURN_SPEED = 1.6;
const ZOOM_SPEED = 1.2;

/** What the player does on the board, beyond moving the camera; where it takes boxes, one is drawn with Shift held. */
export interface BoardInput extends Partial<BoxInput> {
  /** A press that didn't drag, at these pixels of the picture, with Shift held or not. */
  click(x: number, y: number, add: boolean): void;
  /** A press of the right button that didn't drag, anywhere on the board. */
  letGo?(): void;
  /** A key the camera doesn't use was pressed on the board, or any with Ctrl; true when it was used, so that nothing else is done with it. */
  key(press: KeyPress): boolean;
  /** The wheel asks for a step up, or down, with Ctrl held; without this, it goes nearer as it does with no key held. */
  climb?(way: 1 | -1): void;
  /** Keys that do something for as long as they are down, which the screen asks about (see `isHeld`). */
  readonly holdable: readonly string[];
}

/** What tags over fighters say, and who stands out among them. */
export interface FighterTags {
  /** What a tag shows, in words that change whenever it is to be made anew. */
  readonly shown: (fighter: FighterShown) => string;
  readonly label: (fighter: FighterShown) => readonly Child[];
  /** The colour the tag of one whose move it is stands out in; null for anybody else. */
  readonly active: (fighter: FighterShown) => string | null;
  /** Whoever the mouse is on: nobody's tag hides theirs. */
  readonly isPointedAt: (fighter: FighterShown) => boolean;
}

/** Makes the stage that draws the board, on the viewport's canvas. */
export type StageFactory<Stage extends BoardStage> = (canvas: EngineCanvas) => Stage;

/** What a board is seen in and drawn by. */
export interface BoardDrawnWith {
  readonly seenIn: ViewMaker;
  readonly drawOn: EngineCanvasMaker;
}

/** What a viewport differs in from another's. */
export interface ViewportAbout {
  readonly tip?: string;
  /** Whether it hears keys only while the keyboard is at it, as where the player fills in fields beside it; else they work after a click on a panel too. */
  readonly keysOnlyThere?: boolean;
}

/**
 * The 3D board of a battle screen: the view it is seen in, the stage drawn there, a camera moved by the mouse and
 * held keys, what is laid over the board, and the frame rate. A screen lays these out among its panels.
 */
export class BattleViewport<Stage extends BoardStage> {
  /** What draws on the view. */
  private readonly drawing: EngineCanvas;
  private readonly view: View;
  private shown: Stage;
  private readonly meter = new FrameRateMeter();
  private reading: FrameRateReading | null = null;
  private readonly read = new Changes();
  /** How many pictures a second there are, for a screen that tells the player. */
  readonly frameRate: Piece = live(this.read.listen, () => {
    const { reading } = this;
    return box({ name: "frame-rate", marks: { testid: "frame-rate" }, tip: "Frame rate" }, reading && strong({}, `${Math.round(reading.perSecond)} FPS`), reading && line({}, `${reading.frameMs.toFixed(1)} ms`));
  });
  private readonly keys = new HeldKeys();
  private readonly hand: BoardHand;
  private readonly lit: LitFighter;
  private readonly names: LaidTags;
  private readonly marks: LaidTags;
  private readonly signs: BoardSigns;
  private readonly stopListening: readonly Unsubscribe[];
  private input: BoardInput | null = null;

  constructor({ seenIn, drawOn }: BoardDrawnWith, makeStage: StageFactory<Stage>, { tip, keysOnlyThere = false }: ViewportAbout = {}) {
    const view = this.view = seenIn({ name: "battle-view", marks: { testid: "battlefield" }, tip, takesKeys: true, press: ({ x, y }, { shift }) => this.input?.click(x, y, shift), pressOther: () => this.input?.letGo?.() });
    this.drawing = drawOn(view.canvas);
    this.shown = makeStage(this.drawing);
    this.hand = new BoardHand(view, () => this.shown);
    this.lit = new LitFighter(view.layer);
    const boxing = new PickBox(view, () => this.input);
    this.marks = new LaidTags(view.layer);
    this.names = new LaidTags(view.layer);
    this.signs = new BoardSigns(view.layer);
    this.stopListening = [
      view.listen(() => this.drawing.resize()),
      view.steer(this.hand, { boxing, rising: { begins: () => this.input?.climb !== undefined, rise: inSteps((way) => this.input?.climb?.(way)) } }),
      view.hearKeys(this.keys, { holdable: () => this.input?.holdable ?? [], pressed: (press) => this.input?.key(press) ?? false, onlyThere: keysOnlyThere }),
    ];
  }

  /** The board with what is laid over it, for a screen to say where it stands. */
  get piece(): Piece {
    return this.view.piece;
  }

  get stage(): Stage {
    return this.shown;
  }

  /** Draws the board on another stage from now on; the one before is taken down. */
  restage(makeStage: StageFactory<Stage>): void {
    this.shown.dispose();
    this.shown = makeStage(this.drawing);
  }

  /** The picture's size on the screen, in pixels. */
  get width(): number {
    return this.view.size.width;
  }

  get height(): number {
    return this.view.size.height;
  }

  /** The board's picture with what stands in these places over it, measured as it is asked for. */
  pictureUnder(panels: readonly Place[]): Picture {
    const { view, width, height } = this;
    const over = () => {
      const { left, top } = view.box;
      return panels.flatMap(({ box: panel }) => (panel ? [{ left: panel.left - left, top: panel.top - top, right: panel.right - left, bottom: panel.bottom - top }] : []));
    };
    return { width, height, over, clear: () => clearPart({ left: 0, top: 0, right: width, bottom: height }, over()) };
  }

  /** Passes what the player does on the board to this input from now on; to nobody with null. */
  attach(input: BoardInput | null): void {
    this.input = input;
  }

  /** Gives the board the keyboard. */
  focus(): void {
    this.view.focus();
  }

  /** Has the look of the board and of the mouse over it go by something that holds or doesn't, such as that a click would do something. */
  mark(name: string, holds: boolean): void {
    this.view.mark(name, holds);
  }

  /** What the player points at without pressing anything, in the picture's pixels; null while they point at nothing on it. */
  get pointedAt(): Spot | null {
    return this.view.pointedAt;
  }

  /** Whether this key, the camera's or one of the input's holdable ones, is down now. */
  isHeld(code: string): boolean {
    return this.keys.isHeld(code);
  }

  /** Calls `frame` before every picture from now on, with the seconds since the last one. */
  run(frame: (seconds: number) => void): void {
    // The view was made before the screen laid it out: without its true size, the first frame would choose the camera's view for a small default one.
    this.drawing.resize();
    this.drawing.onFrame(frame);
  }

  /** A frame's upkeep before the battle moves on: the frame rate is counted and the camera follows held keys and the wheel. */
  tick(seconds: number): void {
    const reading = this.meter.tick(seconds);
    if (reading) {
      this.reading = reading;
      this.read.tell();
    }
    const move = this.keys.takeMove();
    if (move) this.moveCamera(move, seconds);
    this.hand.tick(seconds);
  }

  /** Puts a tag over the head of each of these fighters. */
  placeTags(fighters: readonly FighterShown[], { shown, label, active, isPointedAt }: FighterTags): void {
    this.placeOver(this.names, fighters, (fighter) => {
      const colour = active(fighter);
      return {
        order: isPointedAt(fighter) ? TAG_ORDER.pointed : colour === null ? TAG_ORDER.names : TAG_ORDER.active,
        shown: `${shown(fighter)} ${colour}`,
        piece: () => line({ name: `fighter-tag ${colour === null ? "" : "active"}`, marks: { testid: "fighter-tag", fighter: fighter.id }, ...(colour !== null && { colours: { side: colour } }) }, ...label(fighter)),
      };
    });
  }

  /** Points at each of these fighters from over their head, with no word of who they are. */
  placeMarks(fighters: readonly FighterShown[]): void {
    this.placeOver(this.marks, fighters, ({ id }) => ({ order: TAG_ORDER.marks, shown: "", piece: () => line({ name: "fighter-mark", marks: { testid: "fighter-mark", fighter: id }, unread: true }) }));
  }

  /** Says each of these over its spot of the board; those that point there do so from the edge of what these panels leave clear while the spot is out of sight. */
  placeSigns(signs: readonly PlacedSign[], panels: readonly Place[]): void {
    this.signs.show(signs, this.stage, this.pictureUnder(panels));
  }

  /** Whose sign is at this spot of the picture, by its id; null for none. It stands clear of whoever crowds round what it is over, so a click on it is one on that. */
  signAt(x: number, y: number): string | null {
    const { left, top } = this.view.box;
    return this.signs.at(x + left, y + top);
  }

  /** Lights up this fighter in this colour, as they are drawn now, and nobody else; nobody for null. */
  lightUp(fighterId: string | null, colour = ""): void {
    this.lit.show(fighterId === null ? [] : this.stage.spotsOver(fighterId, this.width, this.height), colour);
  }

  dispose(): void {
    for (const stop of this.stopListening) stop();
    this.drawing.dispose(() => this.stage.dispose());
    this.view.remove();
  }

  private placeOver(tags: LaidTags, fighters: readonly FighterShown[], tagOf: (fighter: FighterShown) => { readonly order: number; readonly shown: string; readonly piece: () => Piece }): void {
    const spots = this.stage.screenSpots(fighters, this.width, this.height);
    tags.show(fighters.flatMap((fighter, index) => {
      const { order, shown, piece } = tagOf(fighter);
      const spot = spots[index];
      return spot ? [{ id: fighter.id, at: { spot, order: order + index }, shown, piece }] : [];
    }));
  }

  private moveCamera({ right, forward, turn, zoom }: CameraMove, seconds: number): void {
    this.stage.pan(right * PAN_SPEED * seconds, forward * PAN_SPEED * seconds);
    this.stage.turn(turn * TURN_SPEED * seconds);
    this.stage.zoom(zoom * ZOOM_SPEED * seconds);
  }
}
