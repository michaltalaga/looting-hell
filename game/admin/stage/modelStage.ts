import { AnimationGroup, ArcRotateCamera, Color3, Color4, DirectionalLight, HemisphericLight, LoadAssetContainerAsync, Matrix, MeshBuilder, PBRMaterial, Quaternion, Scene, ShadowGenerator, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, AssetContainer, InstantiatedEntries, Material, Node, TransformNode } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import type { Figure, ModelLoader } from "./figure.ts";

/** The least room a figure in a row is given, in metres: a fighter's, so a warband stands evenly. */
const SPACING = 0.95;
/** Metres left between a wide figure, such as a house, and the next. */
const GAP = 0.4;
/** How much room the camera leaves round what it shows. */
const FRAMING_MARGIN = 1.25;
/** The camera's angle from straight overhead, in radians. */
const CAMERA_TILT = 1.2;
/** The camera faces the figures: glTF models face +Z, so it stands on that side. */
const CAMERA_TURN = Math.PI / 2;
/** Size of the shadow map, in pixels. */
const SHADOW_MAP_SIZE = 1024;
const GROUND_SIZE = 40;
/** How far above a figure's head its label sits, in metres. */
const LABEL_RISE = 0.12;
/** The pose a figure takes when shown, where its model has it. */
const FIRST_POSE = "idle";
/**
 * A model that shares its clips with others holds none of its own: its skeleton's glTF extras name the
 * file they are in, from the model's own folder. The clips move bones of the same names.
 */
const CLIPS_EXTRA = "clips";
/** Stands in for the page's address when finding a shared clips file from a model's: only the path is kept. */
const MODEL_ADDRESS = "http://models.invalid";

/** A figure on the stage: what was made of its models, its clips where it shares them, and where its label goes. */
interface Shown {
  readonly entries: InstantiatedEntries[];
  readonly clips: AnimationGroup[];
  readonly materials: Material[];
  readonly label: string | undefined;
  readonly top: Vector3;
}

/** Where a figure's label is on the screen, in pixels from the canvas's top left. */
export interface LabelSpot {
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

/**
 * A 3D stage that shows figures standing in a row on the ground, lit, with shadows, framed by a
 * camera that can be turned: the editor's preview of what the game will assemble at runtime.
 */
export class ModelStage {
  readonly scene: Scene;
  readonly camera: ArcRotateCamera;
  private readonly engine: AbstractEngine;
  private readonly load: ModelLoader;
  private readonly shadows: ShadowGenerator;
  private readonly containers = new Map<string, Promise<AssetContainer>>();
  private shown: Shown[] = [];
  private poseName = FIRST_POSE;
  /** Counts calls to show, so a slower one that was overtaken drops what it built. */
  private generation = 0;

  constructor(engine: AbstractEngine, load: ModelLoader) {
    this.engine = engine;
    this.load = load;
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.09, 0.07, 0.06, 1);
    this.camera = new ArcRotateCamera("camera", CAMERA_TURN, CAMERA_TILT, 4, new Vector3(0, 0.9, 0), this.scene);
    this.camera.minZ = 0.05;
    this.camera.lowerRadiusLimit = 0.3;
    this.camera.wheelDeltaPercentage = 0.01;
    const sky = new HemisphericLight("sky", new Vector3(0, 1, 0), this.scene);
    sky.intensity = 0.65;
    sky.groundColor = new Color3(0.25, 0.2, 0.18);
    const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.7), this.scene);
    sun.position = new Vector3(5, 10, -7);
    sun.intensity = 2.2;
    this.shadows = new ShadowGenerator(SHADOW_MAP_SIZE, sun);
    this.shadows.useBlurExponentialShadowMap = true;
    const ground = MeshBuilder.CreateGround("ground", { width: GROUND_SIZE, height: GROUND_SIZE }, this.scene);
    const groundMaterial = new StandardMaterial("ground", this.scene);
    groundMaterial.diffuseColor = new Color3(0.3, 0.26, 0.23);
    groundMaterial.specularColor = Color3.Black();
    ground.material = groundMaterial;
    ground.receiveShadows = true;
  }

  /** Shows these figures in place of those shown before. Says which models couldn't be read. */
  async show(figures: readonly Figure[]): Promise<readonly string[]> {
    const generation = ++this.generation;
    const problems: string[] = [];
    const built: Shown[] = [];
    for (const figure of figures) {
      const shown = await this.build(figure, problems);
      if (shown) built.push(shown);
    }
    standInRow(built);
    if (generation !== this.generation) {
      built.forEach(dispose);
      return problems;
    }
    this.shown.forEach(dispose);
    this.shown = built.map((shown) => ({ ...shown, top: this.topOf(shown) }));
    for (const shown of this.shown) for (const mesh of meshesOf(shown)) this.shadows.addShadowCaster(mesh);
    // Materials decide whether they read the shadow map when they compile, so they must look again now there are casters.
    this.scene.markAllMaterialsAsDirty(1);
    this.pose(this.poseName);
    this.frame();
    return problems;
  }

  /** The names of the poses the figures shown can take: their models' animations, or the clips they share. */
  poses(): readonly string[] {
    return [...new Set(this.shown.flatMap(animationsOf).map((group) => group.name))];
  }

  /** Every figure that has this pose takes it, looping. */
  pose(name: string): void {
    this.poseName = name;
    for (const group of this.shown.flatMap(animationsOf)) {
      if (group.name === name) group.start(true);
      else group.stop();
    }
  }

  /** Where each label goes on a canvas of this size, as the camera sees the figures now. */
  labelSpots(width: number, height: number): readonly LabelSpot[] {
    const transform = this.scene.getTransformMatrix();
    const viewport = this.camera.viewport.toGlobal(width, height);
    return this.shown.flatMap((shown) => {
      if (!shown.label) return [];
      const spot = Vector3.Project(shown.top, Matrix.Identity(), transform, viewport);
      return [{ label: shown.label, x: spot.x, y: spot.y }];
    });
  }

  render(): void {
    this.scene.render();
  }

  dispose(): void {
    this.generation += 1;
    this.shown.forEach(dispose);
    this.shown = [];
    this.scene.dispose();
  }

  private async build(figure: Figure, problems: string[]): Promise<Shown | null> {
    const body = await this.instantiate(figure.model, problems);
    if (!body) return null;
    const materials: Material[] = [];
    for (const mesh of meshesOf({ entries: [body] })) {
      const name = baseName(mesh.name);
      mesh.setEnabled(!figure.show || figure.show.includes(name));
      mesh.receiveShadows = true;
      const tint = figure.tints?.[name];
      if (tint && mesh.material) materials.push(mesh.material = tinted(mesh.material, tint));
    }
    const entries = [body];
    for (const attachment of figure.attached ?? []) {
      const bone = body.skeletons[0]?.bones.find((candidate) => candidate.name === attachment.bone)?.getTransformNode();
      if (!bone) {
        problems.push(`${figure.model} has no bone ${attachment.bone}`);
        continue;
      }
      const part = await this.instantiate(attachment.model, problems);
      const holder = part?.rootNodes[0] as TransformNode | undefined;
      if (!part || !holder) continue;
      // The part's root turns glTF's axes into the stage's; the bone already does that for the body.
      holder.parent = bone;
      const [x, y, z] = attachment.offset ?? [0, 0, 0];
      const [turnX, turnY, turnZ] = (attachment.turn ?? [0, 0, 0]).map((degrees) => (degrees * Math.PI) / 180);
      holder.position = new Vector3(x, y, z);
      holder.rotationQuaternion = Quaternion.FromEulerAngles(turnX ?? 0, turnY ?? 0, turnZ ?? 0);
      holder.scaling = Vector3.One();
      entries.push(part);
    }
    return { entries, clips: await this.sharedClips(figure.model, body, problems), materials, label: figure.label, top: Vector3.Zero() };
  }

  /** The clips a model shares with others, read once, made to move this copy's bones. None where it names none. */
  private async sharedClips(model: string, body: InstantiatedEntries, problems: string[]): Promise<AnimationGroup[]> {
    const named = (await this.container(model)).transformNodes.map(clipsNamedBy).find((name) => name !== undefined);
    if (!named) return [];
    const url = besideModel(model, named);
    let clips: AssetContainer;
    try {
      clips = await this.container(url);
    } catch (error) {
      problems.push(`${url}, the clips ${model} names, couldn't be read: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
    const bones = new Map<string, Node>(body.rootNodes.flatMap((root) => [root, ...root.getDescendants(false)]).map((node) => [node.name, node]));
    return clips.animationGroups.map((group) => {
      const copy = new AnimationGroup(group.name, this.scene);
      for (const { animation, target } of group.targetedAnimations) {
        const bone = bones.get((target as Node).name);
        if (bone) copy.addTargetedAnimation(animation, bone);
      }
      return copy;
    });
  }

  private async instantiate(url: string, problems: string[]): Promise<InstantiatedEntries | null> {
    try {
      return (await this.container(url)).instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    } catch (error) {
      problems.push(`${url} couldn't be read: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /** Each model's file is read once; every figure that shows it gets its own copy. */
  private container(url: string): Promise<AssetContainer> {
    let container = this.containers.get(url);
    if (!container) {
      container = this.load(url).then((bytes) => LoadAssetContainerAsync(bytes, this.scene, { pluginExtension: ".glb" }));
      container.catch(() => this.containers.delete(url));
      this.containers.set(url, container);
    }
    return container;
  }

  private topOf(shown: Shown): Vector3 {
    const root = shown.entries[0]?.rootNodes[0];
    if (!root) return Vector3.Zero();
    const { min, max } = root.getHierarchyBoundingVectors(true);
    return new Vector3((min.x + max.x) / 2, max.y + LABEL_RISE, (min.z + max.z) / 2);
  }

  /** Turns the camera back to the front of what is shown, far enough back to see all of it, as after the user moved it about. */
  resetView(): void {
    this.camera.alpha = CAMERA_TURN;
    this.camera.beta = CAMERA_TILT;
    this.frame();
  }

  /** Points the camera at everything shown, far enough back to see all of it. */
  private frame(): void {
    const roots = this.shown.flatMap((shown) => shown.entries[0]?.rootNodes ?? []);
    if (roots.length === 0) return;
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const root of roots) {
      const bounds = root.getHierarchyBoundingVectors(true);
      min.minimizeInPlace(bounds.min);
      max.maximizeInPlace(bounds.max);
    }
    const size = max.subtract(min);
    this.camera.target = min.add(max).scale(0.5);
    const aspect = this.engine.getAspectRatio(this.camera) || 1;
    const across = Math.max(size.y, size.x / aspect, size.z);
    this.camera.radius = (across / 2 / Math.tan(this.camera.fov / 2)) * FRAMING_MARGIN;
  }
}

/**
 * Stands the figures side by side, centred on the origin, each given room for its width. Seen from the
 * front, +X is on the left, so the first figure stands furthest along it.
 */
function standInRow(figures: readonly Shown[]): void {
  const roots = figures.map((shown) => shown.entries[0]?.rootNodes[0] as TransformNode | undefined);
  const spans = roots.map((root) => {
    if (!root) return { centre: 0, width: 0 };
    const { min, max } = root.getHierarchyBoundingVectors(true);
    return { centre: (min.x + max.x) / 2, width: max.x - min.x };
  });
  const rooms = spans.map((span) => Math.max(SPACING, span.width + GAP));
  let edge = rooms.reduce((sum, room) => sum + room, 0) / 2;
  roots.forEach((root, index) => {
    const room = rooms[index] ?? 0;
    if (root) root.position.x = edge - room / 2 - (spans[index]?.centre ?? 0);
    edge -= room;
  });
}

/** Every mesh with something to draw, once each: parts held at bones are inside their body's root too. */
function meshesOf(shown: { readonly entries: readonly InstantiatedEntries[] }): AbstractMesh[] {
  return [...new Set(shown.entries.flatMap((entries) => entries.rootNodes.flatMap((root) => root.getChildMeshes(false))))].filter((mesh) => mesh.getTotalVertices() > 0);
}

/** A mesh's name as the model gave it: glTF splits a mesh of several materials into primitives. */
function baseName(name: string): string {
  return name.replace(/_primitive\d+$/, "");
}

function tinted(material: Material, hex: string): Material {
  const copy = material.clone(`${material.name} ${hex}`) ?? material;
  if (copy instanceof PBRMaterial) copy.albedoColor = Color3.FromHexString(hex);
  return copy;
}

/** The file of clips a node names in its glTF extras, if it names one. */
function clipsNamedBy(node: TransformNode): string | undefined {
  const named: unknown = (node.metadata as { gltf?: { extras?: Record<string, unknown> } } | null)?.gltf?.extras?.[CLIPS_EXTRA];
  return typeof named === "string" && named !== "" ? named : undefined;
}

/** Where a file a model names, from the model's own folder, is. */
function besideModel(model: string, relative: string): string {
  const found = new URL(relative, new URL(model, MODEL_ADDRESS));
  return found.origin === MODEL_ADDRESS ? found.pathname : found.href;
}

/** A figure's animations: its models' own and the clips it shares. */
function animationsOf(shown: Shown): AnimationGroup[] {
  return [...shown.entries.flatMap((entries) => entries.animationGroups), ...shown.clips];
}

/** The clips first, then the parts, then the body they hang from. */
function dispose(shown: Shown): void {
  for (const clip of shown.clips) clip.dispose();
  for (const entries of [...shown.entries].reverse()) entries.dispose();
  for (const material of shown.materials) material.dispose();
}
