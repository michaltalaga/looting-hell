import { BoundingInfo, Scene } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, ArcRotateCamera } from "@babylonjs/core";
import type { Figure, ModelLoader, Move } from "./figure.ts";
import { FigureBuilder } from "./figureBuilder.ts";
import { meshesOf } from "./modelParts.ts";
import { ModelShelf } from "./modelShelf.ts";
import { MovesPlayed } from "./movesPlayed.ts";
import { dispose, standInRow, suit, topOf, unveil } from "./shownFigure.ts";
import type { Shown } from "./shownFigure.ts";
import { StageCamera } from "./stageCamera.ts";
import type { CameraSight } from "./stageCamera.ts";
import type { StageLook, StageLookFactory } from "./stageLook.ts";

/** Where a figure's label is on the screen, in pixels from the canvas's top left. */
export interface LabelSpot {
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

/** How a stage is looked at, and the move its figures were asked for. */
export interface StageSight extends CameraSight {
  readonly move: string;
}

/**
 * A 3D stage that shows figures standing in a row on the ground, in the look given, framed by a
 * camera that can be turned: the editor's preview of what the game will assemble at runtime.
 */
export class ModelStage {
  readonly scene: Scene;
  private readonly look: StageLook;
  private readonly view: StageCamera;
  private readonly builder: FigureBuilder;
  private readonly played = new MovesPlayed();
  private shown: readonly Shown[] = [];
  /** Counts calls to show, so a slower one that was overtaken drops what it built. */
  private generation = 0;

  constructor(engine: AbstractEngine, load: ModelLoader, look: StageLookFactory) {
    this.scene = new Scene(engine);
    this.view = new StageCamera(engine, this.scene, () => this.render());
    this.look = look(this.scene, this.camera);
    this.builder = new FigureBuilder(new ModelShelf(load, this.scene), this.look, this.scene);
    this.scene.onBeforeAnimationsObservable.add(() => this.played.update(engine.getDeltaTime() / 1000));
    this.scene.onAfterAnimationsObservable.add(() => this.shown.forEach(suit));
  }

  get camera(): ArcRotateCamera {
    return this.view.camera;
  }

  /** How it is looked at now; null before it showed anything. */
  get sight(): StageSight | null {
    const { sight } = this.view;
    return sight && { ...sight, move: this.played.asked };
  }

  /** Looks at what is shown next as another stage did, such as one that shows the same in another look. */
  lookAs(sight: StageSight): void {
    this.view.lookAs(sight);
    this.played.asked = sight.move;
  }

  /** Shows these figures in place of those shown before. Says which models couldn't be read. */
  async show(figures: readonly Figure[]): Promise<readonly string[]> {
    const generation = ++this.generation;
    const problems: string[] = [];
    const built: Shown[] = [];
    for (const figure of figures) {
      const shown = await this.builder.build(figure, problems);
      if (shown) built.push(shown);
    }
    standInRow(built);
    if (generation !== this.generation) {
      built.forEach(dispose);
      return problems;
    }
    const before = this.shown;
    this.shown = built.map((shown) => ({ ...shown, top: topOf(shown) }));
    this.played.take(this.shown);
    before.forEach(dispose);
    for (const shown of this.shown) unveil(shown, true);
    this.look.show({ meshes: this.shown.flatMap(({ entries }) => meshesOf(entries)), surfaces: this.shown.flatMap(({ surfaces }) => surfaces), bodies: this.shown.flatMap(({ entries, lostEyes }) => entries.flatMap(({ skeletons }) => skeletons.map((skeleton) => ({ skeleton, lostEyes })))) });
    this.played.play(this.played.asked);
    this.view.lookAt(this.shown, figures);
    return problems;
  }

  /** How many triangles the figures shown are drawn with, all together. */
  triangles(): number {
    return this.shown.flatMap(({ entries }) => meshesOf(entries)).filter((mesh) => mesh.isEnabled()).reduce((sum, mesh) => sum + (mesh.getTotalIndices() || mesh.getTotalVertices()) / 3, 0);
  }

  /** The moves the figures shown can make. */
  moves(): readonly Move[] {
    return this.played.all();
  }

  /** The move they make now, if there is any. */
  playing(): string | undefined {
    return this.played.playing();
  }

  /** Every figure makes this move, over and over, or its first where it can't. */
  play(id: string): void {
    this.played.play(id);
  }

  /** Where each label goes on a canvas of this size, as the camera sees the figures now. */
  labelSpots(width: number, height: number): readonly LabelSpot[] {
    return this.shown.flatMap(({ label, top }) => {
      if (!label) return [];
      const { x, y } = this.look.spotOf(top, width, height);
      return [{ label, x, y }];
    });
  }

  /** What is drawn at this spot of the canvas, in page pixels from its top left: the part of a figure in front there, as the figure names it. */
  partAt(x: number, y: number): string | null {
    const parts = new Map(this.shown.flatMap((shown) => [...shown.parts]));
    const hit = asPosed([...parts.keys()], () => this.scene.pick(x, y, (mesh) => parts.has(mesh) && mesh.isEnabled()));
    return (hit.pickedMesh && parts.get(hit.pickedMesh)?.(hit.faceId)) ?? null;
  }

  /** Turns the camera back to the front of what is shown, as after the user moved it about. */
  resetView(): void {
    this.view.reset();
  }

  /** Waits until all that is shown can be drawn: a model's shaders and pictures are made ready after it is there. */
  async ready(): Promise<void> {
    await this.scene.whenReadyAsync();
  }

  render(): void {
    this.look.draw();
  }

  dispose(): void {
    this.generation += 1;
    this.played.take([]);
    this.shown.forEach(dispose);
    this.shown = [];
    this.look.dispose();
    this.scene.dispose();
  }
}

/** Looks something up while each mesh is taken to be where its bones have it now, as it is drawn, rather than where it was modelled. */
function asPosed<Found>(meshes: readonly AbstractMesh[], look: () => Found): Found {
  const boxes = meshes.map((mesh) => mesh.getBoundingInfo());
  const asModelled = boxes.map(({ minimum, maximum }) => new BoundingInfo(minimum.clone(), maximum.clone()));
  for (const mesh of meshes) mesh.refreshBoundingInfo({ applySkeleton: true, applyMorph: true });
  const found = look();
  // The camera is set by the boxes as modelled, whatever move was being made.
  meshes.forEach((mesh, index) => mesh.setBoundingInfo(asModelled[index] as BoundingInfo));
  return found;
}
