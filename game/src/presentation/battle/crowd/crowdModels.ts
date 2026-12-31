import type { FigureEngine } from "../../engine/figureEngine";
import { ASIDE, BitByBit, IN_A_HURRY } from "../../figures/bitByBit";
import type { Body } from "../../figures/body";
import type { InHand } from "../../figures/heldModels";
import { HeldModels, socketAt } from "../../figures/heldModels";
import { FittedThings } from "../../figures/onBody/fittedThings";
import { Readied } from "../../figures/readied";
import type { MovesAsked } from "../../figures/moves/recordedMove";
import { atRates } from "../../figures/moves/recordedMove";
import type { Reach } from "../../figures/weaponReach";
import { reachIn } from "../../figures/weaponReach";
import type { Matrix } from "../../space/matrix";
import { spotIn } from "../../space/matrix";
import type { FighterFigure } from "../fighterFigure";
import { injuryMeshes } from "../injuredFigure";

/** Between the address of a body and that of the moves it is lent. */
const LENT = " + ";
/** The clip that a body lent other moves has its hands closed in: those leave fingers as this one has them. */
const HANDS_CLOSED = "idle";

/** What is baked of a body's model: the clips of these names, and how often each is looked at a second. */
export interface Baked {
  readonly played: ReadonlySet<string>;
  readonly rates: ReadonlyMap<string, number>;
}

/** The moves that a figure needs in a crowd. */
export const movesOf = (figure: FighterFigure, { played, rates }: Baked): MovesAsked => ({
  model: figure.body,
  lent: figure.armsFullMoves ? { model: figure.armsFullMoves, after: HANDS_CLOSED } : null,
  clips: atRates(played, rates),
  leftOut: injuryMeshes(figure),
  still: false,
});

/** The bodies of a crowd's fighters and what they hold: loaded and made ready the first time each is asked for. */
export class CrowdModels {
  readonly held: HeldModels;
  private readonly engine: FigureEngine;
  private readonly baked: Baked;
  private readonly bodies = new Readied<Body>();
  /** The bodies whose models are being read, or have been. */
  private readonly reading: Promise<unknown>[] = [];
  /** How far ahead of its spot each figure strikes, worked out at its first strike. */
  private readonly reaches = new WeakMap<FighterFigure, Reach>();
  private readonly fitted: FittedThings;
  /** Making bodies ready takes a tenth of a second or two each. */
  private readonly work = new BitByBit();

  constructor(engine: FigureEngine, baked: Baked) {
    this.engine = engine;
    this.baked = baked;
    this.held = new HeldModels(engine);
    this.fitted = new FittedThings(this.held, engine);
  }

  /** Every body baked so far. */
  get made(): readonly Body[] {
    return this.bodies.made;
  }

  /** Has a figure's body and what it holds loaded, unless they are already. */
  askFor(figure: FighterFigure): void {
    this.body(figure);
    for (const { model } of figure.held) this.held.ask(model);
  }

  /** A figure's body; null while it is on its way, or where there is none. */
  body(figure: FighterFigure): Body | null {
    const body = this.askForBody(figure);
    return body === "waiting" ? null : body;
  }

  /** The body somebody falls with: null while it is on its way, undefined where there is none to wait for. */
  bodyToFall(figure: FighterFigure | null): Body | null | undefined {
    const body = figure && this.askForBody(figure);
    return body === "waiting" ? null : body ?? undefined;
  }

  /** Whether a figure's body or anything it holds isn't ready yet. One that couldn't be read never will be, and isn't waited for. */
  lacks(figure: FighterFigure): boolean {
    const { held } = figure;
    return this.bodies.lacks(bodyName(figure)) || held.some(({ model }) => this.held.lacks(model));
  }

  /** How far ahead of its spot a figure reaches as it strikes by this clip, counting only what it holds that has loaded. */
  reach(figure: FighterFigure, body: Body, striking: string): Reach {
    const known = this.reaches.get(figure);
    if (known !== undefined) return known;
    const held = figure.held.filter(({ loaded, fitted }) => !loaded && !fitted).flatMap((part) => {
      const model = this.held.get(part.model);
      return model ? [{ bone: part.bone, corners: model.corners.map((corner) => spotIn(corner, this.held.fit(part, model))) }] : [];
    });
    const reach = reachIn(body, striking, held, figure.held.find(({ loaded }) => loaded)?.bone);
    if (!this.lacks(figure)) this.reaches.set(figure, reach);
    return reach;
  }

  /** All that a fighter has on it, as it is drawn in this row of its body's moves, leaving out what is put away or hasn't loaded. */
  inHand(figure: FighterFigure, body: Body, row: number, place: Matrix): readonly InHand[] {
    // What is laid against a body is laid there going by all that it has on it.
    const laid = figure.held.some(({ fitted }) => fitted) && !this.lacks(figure) ? this.fitted.of(figure, () => body) : [];
    return [
      ...this.held.allInHand(figure, body, row, place),
      ...laid.flatMap(({ part, model, bone, fit }) => {
        const socket = body.sockets.get(bone);
        return socket ? [{ part, model, placed: fit.multiply(socketAt(socket, row, place)) }] : [];
      }),
    ];
  }

  /** Goes on making bodies ready, a little beside a picture that moves, more `inAHurry`: those of `first` before any other. */
  goOn(inAHurry: boolean, first: readonly FighterFigure[]): void {
    this.work.goOn(inAHurry ? IN_A_HURRY : ASIDE, { first: new Set(first.map(bodyName)) });
  }

  /** Resolves once every model asked for so far has loaded (or failed to), all of them made ready at once. */
  async settled(): Promise<void> {
    await Promise.allSettled(this.reading);
    this.work.finish();
    await Promise.all([this.bodies.settled(), this.held.settled()]);
  }

  /** Leaves off what isn't ready yet. */
  drop(): void {
    this.work.drop();
  }

  private askForBody(figure: FighterFigure): Body | "waiting" | null {
    const name = bodyName(figure);
    return this.bodies.ask(name, async () => {
      const reading = this.engine.bodyOf({ ...movesOf(figure, this.baked), spare: 0 });
      this.reading.push(reading);
      return this.work.add(name, await reading);
    });
  }
}

/** What a figure's body is kept by: the same model is another body once it is lent moves. */
function bodyName({ body, armsFullMoves }: FighterFigure): string {
  return armsFullMoves ? `${body}${LENT}${armsFullMoves}` : body;
}
