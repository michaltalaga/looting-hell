import { Vector3 } from "@babylonjs/core";
import type { Matrix, Mesh, Scene } from "@babylonjs/core";
import type { FighterFigure, HeldPart } from "../fighterFigure";
import { injuryMeshes } from "../injuredFigure";
import type { BakedBody } from "./bakedBody";
import { bakeBody } from "./bakedBody";
import { ASIDE, BitByBit, IN_A_HURRY } from "./bitByBit";
import type { Burden } from "./burden";
import { burdenOn } from "./burden";
import type { HeldModel } from "./heldModel";
import { asCopied } from "./heldModel";
import type { InHand } from "./heldModels";
import { HeldModels, socketAt } from "./heldModels";
import type { ModelLibrary } from "./modelLibrary";
import { Readied } from "./readied";
import type { Reach } from "./weaponReach";
import { reachIn } from "./weaponReach";

/** Draws fighters' meshes with materials of its own, once each as its model loads: a body's, and what fighters hold. */
export interface FighterDress {
  body(mesh: Mesh): void;
  held(mesh: Mesh): void;
}

/** What is baked of a body's model: the clips of these names, and how often each is looked at a second. */
export interface Baked {
  readonly played: ReadonlySet<string>;
  readonly rates: ReadonlyMap<string, number>;
}

/** The bodies of a crowd's fighters and what they hold: loaded and made ready the first time each is asked for. */
export class CrowdModels {
  readonly held: HeldModels;
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly dress: FighterDress;
  private readonly baked: Baked;
  private readonly bodies = new Readied<BakedBody>();
  /** How far ahead of its spot each figure strikes, worked out at its first strike. */
  private readonly reaches = new WeakMap<FighterFigure, Reach>();
  private readonly burdens = new WeakMap<HeldPart, Burden | null>();
  /** Making bodies ready takes a tenth of a second or two each. */
  private readonly work = new BitByBit();

  constructor(scene: Scene, library: ModelLibrary, dress: FighterDress, baked: Baked) {
    this.scene = scene;
    this.library = library;
    this.dress = dress;
    this.baked = baked;
    this.held = new HeldModels(library, (mesh) => dress.held(mesh));
  }

  /** Every body baked so far. */
  get made(): readonly BakedBody[] {
    return this.bodies.made;
  }

  /** Has a figure's body and what it holds loaded, unless they are already. */
  askFor(figure: FighterFigure): void {
    this.body(figure);
    for (const { model } of figure.held) this.held.ask(model);
  }

  /** A figure's body; null while it is on its way, or where there is none. */
  body(figure: FighterFigure): BakedBody | null {
    const body = this.askForBody(figure);
    return body === "waiting" ? null : body;
  }

  /** The body somebody falls with: null while it is on its way, undefined where there is none to wait for. */
  bodyToFall(figure: FighterFigure | null): BakedBody | null | undefined {
    const body = figure && this.askForBody(figure);
    return body === "waiting" ? null : body ?? undefined;
  }

  /** Whether a figure's body or anything it holds isn't ready yet. One that couldn't be read never will be, and isn't waited for. */
  lacks({ body, held }: FighterFigure): boolean {
    return this.bodies.lacks(body) || held.some(({ model }) => this.held.lacks(model));
  }

  /** How far ahead of its spot a figure reaches as it strikes by this clip, counting only what it holds that has loaded. */
  reach(figure: FighterFigure, body: BakedBody, striking: string): Reach {
    const known = this.reaches.get(figure);
    if (known !== undefined) return known;
    const held = figure.held.filter(({ loaded, borne }) => !loaded && !borne).flatMap((part) => {
      const model = this.held.get(part.model);
      return model ? [{ bone: part.bone, corners: model.corners.map((corner) => Vector3.TransformCoordinates(corner, this.held.fit(part, model))) }] : [];
    });
    const reach = reachIn(body, striking, held, figure.held.find(({ loaded }) => loaded)?.bone);
    if (!this.lacks(figure)) this.reaches.set(figure, reach);
    return reach;
  }

  /** All that a fighter holds or has on its back, as it is drawn in this row of its body's moves, leaving out what is put away or hasn't loaded. */
  inHand(figure: FighterFigure, body: BakedBody, row: number, place: Matrix): readonly InHand[] {
    const onBack = figure.held.filter(({ borne }) => borne).flatMap((part): InHand[] => {
      const model = this.held.get(part.model);
      const socket = body.sockets.get(part.bone);
      const burden = model && socket && this.burden(part, model, figure, body);
      return burden ? [model, burden.straps].map((each) => ({ part, model: each, placed: burden.fit.multiply(socketAt(socket, row, place)) })) : [];
    });
    return [...this.held.allInHand(figure, body, row, place), ...onBack];
  }

  /** What a figure has on its back, fitted to it once all that hangs there has loaded; null until then, or where a body has no back to hang it at. */
  private burden(part: HeldPart, model: HeldModel, figure: FighterFigure, body: BakedBody): Burden | null {
    if (this.lacks(figure)) return null;
    const known = this.burdens.get(part);
    if (known !== undefined) return known;
    const beside = figure.held.filter(({ bone, borne, loaded }) => bone === part.bone && !borne && !loaded).flatMap((other) => {
      const hung = this.held.get(other.model);
      return hung?.corners.map((corner) => Vector3.TransformCoordinates(corner, this.held.fit(other, hung))) ?? [];
    });
    const burden = burdenOn(body, figure.show, model, beside, this.scene);
    for (const { mesh } of burden?.straps.meshes ?? []) {
      asCopied(mesh);
      this.dress.held(mesh);
    }
    this.burdens.set(part, burden);
    return burden;
  }

  /** Goes on making bodies ready, a little beside a picture that moves, more `inAHurry`: those of `first` before any other. */
  goOn(inAHurry: boolean, first: readonly FighterFigure[]): void {
    this.work.goOn(inAHurry ? IN_A_HURRY : ASIDE, new Set(first.map(({ body }) => body)));
  }

  /** Resolves once every model asked for so far has loaded (or failed to), all of them made ready at once. */
  async settled(): Promise<void> {
    await Promise.allSettled([...this.bodies.coming, ...this.held.coming].map((url) => this.library.get(url)));
    this.work.finish();
    await Promise.all([this.bodies.settled(), this.held.settled()]);
  }

  /** Leaves off what isn't ready yet. */
  drop(): void {
    this.work.drop();
  }

  private askForBody(figure: FighterFigure): BakedBody | "waiting" | null {
    const { body: url } = figure;
    return this.bodies.ask(url, async () => {
      const container = await this.library.get(url);
      const body = await this.work.add(url, bakeBody(url, container, this.scene, this.baked.played, { rates: this.baked.rates, leftOut: injuryMeshes(figure) }));
      for (const part of body.parts) this.dress.body(part.mesh);
      return body;
    });
  }
}
