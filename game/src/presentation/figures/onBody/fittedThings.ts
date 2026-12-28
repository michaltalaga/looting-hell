import type { FighterFigure, HeldPart } from "../../battle/fighterFigure";
import { SOCKET_BACK, SOCKET_HAND } from "../../battle/fighterFigure";
import type { FigureEngine } from "../../engine/figureEngine";
import { Matrix, spotIn } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import type { Body } from "../body";
import { ARMS_FULL, CLIPS } from "../clips";
import type { HeldModel } from "../heldModel";
import { fitMatrix } from "../heldModel";
import type { HeldModels } from "../heldModels";
import { burdenOn } from "./burden";
import { huggedBy } from "./hugged";
import { slungOn } from "./slung";
import { standingIn } from "./standing";
import { LEATHER } from "./strap";

const HALF_TURN = Matrix.Scaling(-1, 1, -1);

/** Something laid against a body: what is drawn, and where that is in the axes of the bone it goes with. */
export interface LaidOn {
  readonly part: HeldPart;
  readonly model: HeldModel;
  readonly bone: string;
  readonly fit: Matrix;
}

/** A figure's body with this clip among its moves; null where it has no such move, or not yet. */
export type BodyDoing = (clip: string) => Body | null;

/** What figures have on them that no hand holds as it is made for: on the back, slung across it, or in both arms. Each is laid against the body and its clothes, by the size of both. */
export class FittedThings {
  private readonly held: HeldModels;
  private readonly engine: Pick<FigureEngine, "made">;
  private readonly known: Readonly<Record<"onBack" | "inArms", WeakMap<FighterFigure, readonly LaidOn[]>>> = { onBack: new WeakMap(), inArms: new WeakMap() };

  constructor(held: HeldModels, engine: Pick<FigureEngine, "made">) {
    this.held = held;
    this.engine = engine;
  }

  /** All that is laid against a figure, but for what goes by a move that isn't at hand yet; to be asked for only when everything it holds has loaded. */
  of(figure: FighterFigure, doing: BodyDoing): readonly LaidOn[] {
    return [
      ...once(this.known.onBack, figure, doing(CLIPS.idle), (body) => this.onBack(figure, body)),
      ...once(this.known.inArms, figure, doing(ARMS_FULL.idle), (body) => this.inArms(figure, body)),
    ];
  }

  /** From the back outwards: what always hangs there, such as a quiver, then a pack, then what is strapped on, then weapons over it. */
  private onBack({ held, show }: FighterFigure, body: Body): readonly LaidOn[] {
    const onBody = standingIn(body, show, CLIPS.idle);
    const bone = onBody?.bone(SOCKET_BACK);
    if (!onBody || !bone) return [];
    const laid: LaidOn[] = [];
    const hung = held.filter((part) => part.bone === SOCKET_BACK && !part.fitted && !part.loaded).flatMap((part) => this.cornersOf(part, (model) => this.held.fit(part, model)));
    const beside = () => [...hung, ...laid.flatMap(({ model, fit }) => cornersAt(model, fit))].map((corner) => spotIn(corner, bone));
    const lay = (part: HeldPart, model: HeldModel, fit: Matrix) => laid.push({ part, model, bone: SOCKET_BACK, fit });
    for (const how of ["worn", "strapped"] as const) {
      for (const { part, model } of this.fitted(held, how)) {
        const burden = burdenOn(onBody, model, how, beside());
        if (!burden) continue;
        lay(part, model, burden.fit);
        lay(part, { pieces: [this.engine.made("straps", burden.straps, LEATHER)], corners: [], length: 0, string: null }, burden.fit);
      }
    }
    for (const [index, { part, model }] of this.fitted(held, "slung").entries()) {
      const asLarge = fitMatrix({ ...part, fit: null }, model.length);
      const fit = slungOn(onBody, cornersAt(model, asLarge), beside(), index);
      if (fit) lay(part, model, asLarge.multiply(fit));
    }
    return laid;
  }

  private inArms({ held, show }: FighterFigure, body: Body): readonly LaidOn[] {
    const onBody = standingIn(body, show, ARMS_FULL.idle);
    return this.fitted(held, "hugged").flatMap(({ part, model }) => {
      const turn = part.turned ? HALF_TURN : Matrix.Identity();
      const fit = onBody && huggedBy(onBody, cornersAt(model, turn));
      return fit ? [{ part, model, bone: SOCKET_HAND, fit: turn.multiply(fit) }] : [];
    });
  }

  private fitted(held: readonly HeldPart[], how: HeldPart["fitted"]): readonly { readonly part: HeldPart; readonly model: HeldModel }[] {
    return held.filter(({ fitted }) => fitted === how).flatMap((part) => {
      const model = this.held.get(part.model);
      return model ? [{ part, model }] : [];
    });
  }

  private cornersOf(part: HeldPart, fit: (model: HeldModel) => Matrix): readonly Vector3[] {
    const model = this.held.get(part.model);
    return model ? cornersAt(model, fit(model)) : [];
  }
}

/** What is laid against a figure, worked out the first time its body is at hand for it. */
function once(known: WeakMap<FighterFigure, readonly LaidOn[]>, figure: FighterFigure, body: Body | null, workOut: (body: Body) => readonly LaidOn[]): readonly LaidOn[] {
  const laid = known.get(figure) ?? (body && workOut(body));
  if (laid) known.set(figure, laid);
  return laid ?? [];
}

const cornersAt = ({ corners }: HeldModel, fit: Matrix): readonly Vector3[] => corners.map((corner) => spotIn(corner, fit));
