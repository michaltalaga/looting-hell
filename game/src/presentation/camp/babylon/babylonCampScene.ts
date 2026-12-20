import { ArcRotateCamera, Color3, Color4, CreateBox, CreateCylinder, CreateDisc, CreatePlane, CreateTorus, DirectionalLight, DynamicTexture, HemisphericLight, LoadAssetContainerAsync, Matrix, Mesh, PointerEventTypes, PointLight, RawTexture, Scene, StandardMaterial, Texture, TransformNode, Vector3 } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { el } from "../../dom/elements";
import { figureSvg } from "../../games/figure";
import type { CampPlan, ScenePoint } from "../campPlan";
import { PLOT_DEPTH } from "../campPlan";
import { isSameTarget } from "../campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SceneFighter } from "../campScene";

/** Makes the engine that draws on the canvas: WebGL in the browser. */
export type CampEngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;
/** Reads a model's bytes. */
export type ReadCampModel = (url: string) => Promise<ArrayBufferView>;

/** How wide the camp is from side to side, in metres, at the plan's full width. */
const CAMP_WIDTH = 40;
/** A building's footprint, in metres along its longer side. */
const BUILDING_SIZE = 6.5;
/** A fighter's height, in metres, and their figure's width over height. */
const FIGURE_HEIGHT = 1.8;
const FIGURE_ASPECT = 40 / 90;
/** The picture a figure is drawn into, in pixels: twice its viewBox, so it stays sharp. */
const FIGURE_PIXELS = 180;
/**
 * Where the camera looks from at the start, and how far it may turn, tilt and pull back. Its narrow
 * field of view, from further away, keeps buildings at the screen's sides from stretching.
 */
const CAMERA = { alpha: -Math.PI / 2, beta: 0.95, radius: 50, fov: 0.55, turn: 0.6, lowest: 0.55, highest: 1.25, nearest: 32, farthest: 80 } as const;
/** How high above a plot its name plate floats, in metres: over a stand-in's roof, or just over the bare ground; over a model's top once it has loaded. */
const PLATE_HEIGHT = { built: BUILDING_SIZE * 0.95, bare: 0.4, overModel: 0.5 } as const;
const GROUND_RADIUS = 90;
const FOG_DENSITY = 0.006;
/** The light from the sky and from the Hellmouth: bright enough for models' own colours to show. */
const LIGHT = { sky: 1.1, hell: 1.6 } as const;
const COLOURS = {
  sky: new Color4(0.42, 0.13, 0.05, 1),
  ground: new Color3(0.34, 0.22, 0.14),
  plot: new Color3(0.55, 0.42, 0.28),
  peg: new Color3(0.42, 0.3, 0.18),
  wall: new Color3(0.62, 0.48, 0.32),
  roof: new Color3(0.45, 0.16, 0.1),
  banner: new Color3(0.86, 0.6, 0.18),
  fire: new Color3(1, 0.55, 0.2),
  hell: new Color3(1, 0.62, 0.38),
} as const;
/**
 * The soft shadow under a built building, where it meets the ground: how far it reaches, as a share of the
 * building's size, how dark it is at its middle, the picture it is drawn from, and how high over the ground it lies.
 */
const GROUND_SHADOW = { reach: 0.62, darkness: 0.6, pixels: 64, lift: 0.03 } as const;
/** The fire's light flickers between these strengths, this fast. */
const FIRE_LIGHT = { low: 1.6, high: 2.4, speed: 0.012, range: 22 } as const;
const STAKES = 6;
/** How far a stand-in's roof reaches past its walls, front and back. */
const ROOF_OVERHANG = 1.15;
const DEGREES_PER_TURN = 360;
/** How often a camp put away checks whether Babylon has finished its work in flight, and how long it waits at most, in ms. */
const SETTLE = { every: 50, atMost: 10_000 } as const;

/**
 * The camp as a small 3D scene, the same plan as the painted one: each built building as its 3D model
 * (a plain house where none is made yet) on its plot, empty plots pegged out, and the band as painted
 * figures standing round the fire. The camera turns a little round the camp. Name plates and the
 * band's figures are buttons laid over the canvas where they stand, so the camp is played the same
 * way as the painted one.
 */
export function babylonCampScene(makeEngine: CampEngineFactory, readModel: ReadCampModel): CampSceneMaker {
  return (setting, pick) => new BabylonCampScene(setting, pick, makeEngine, readModel);
}

interface Placed {
  readonly key: string;
  readonly node: TransformNode;
  readonly button: HTMLButtonElement;
  readonly anchor: Vector3;
}

class BabylonCampScene implements CampScene {
  readonly element: HTMLElement;
  private readonly setting: CampSetting;
  private readonly pick: (target: CampTarget) => void;
  private readonly readModel: ReadCampModel;
  private readonly canvas: HTMLCanvasElement;
  private readonly overlay: HTMLElement;
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;
  private readonly materials: Map<string, StandardMaterial> = new Map();
  private readonly buildings = new Map<string, Placed>();
  private readonly fighters = new Map<string, Placed>();
  private hire: Placed | null = null;
  private readonly resize = new ResizeObserver(() => this.engine.resize());
  private disposed = false;
  /** Models still loading: the scene says it is ready once none are. */
  private loading = 0;

  constructor(setting: CampSetting, pick: (target: CampTarget) => void, makeEngine: CampEngineFactory, readModel: ReadCampModel) {
    this.setting = setting;
    this.pick = pick;
    this.readModel = readModel;
    this.canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true", "touch-action": "none" } });
    this.overlay = el("div", { className: "camp-overlay" });
    this.element = el("div", { className: "camp-scene three", attrs: { "data-testid": "camp-scene", "data-scene": "3d", "data-state": "loading", style: `--scene-aspect: ${setting.plan.aspect}` } }, this.canvas, this.overlay);
    this.engine = makeEngine(this.canvas);
    this.scene = new Scene(this.engine);
    this.scene.clearColor = COLOURS.sky;
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = FOG_DENSITY;
    this.scene.fogColor = new Color3(COLOURS.sky.r, COLOURS.sky.g, COLOURS.sky.b);
    this.camera = this.camp();
    this.engine.runRenderLoop(() => this.scene.render());
    this.scene.onAfterRenderObservable.add(() => this.placeButtons());
    this.scene.onPointerObservable.add((pointer) => {
      const target = targetOf(pointer.pickInfo?.pickedMesh?.metadata);
      if (target) this.pick(target);
    }, PointerEventTypes.POINTERTAP);
    this.resize.observe(this.element);
  }

  show(model: CampSceneModel): void {
    for (const building of model.buildings) this.showBuilding(building, model.selected);
    this.showBand(model);
    this.sayState();
  }

  dispose(): void {
    this.disposed = true;
    this.resize.disconnect();
    this.engine.stopRenderLoop();
    this.element.remove();
    this.disposeWhenSettled(0);
  }

  /**
   * Babylon finishes loading models and compiling their shaders after the call that started them, and then
   * draws with the engine (a PBR material's lighting table, for one): the engine goes only once that work has
   * ended, or its callbacks would draw with an engine already gone.
   */
  private disposeWhenSettled(waited: number): void {
    const busy = this.loading > 0 || !this.engine.areAllEffectsReady();
    if (busy && waited < SETTLE.atMost) {
      setTimeout(() => this.disposeWhenSettled(waited + SETTLE.every), SETTLE.every);
      return;
    }
    this.scene.dispose();
    this.engine.dispose();
  }

  /** The ground, the light, the fire and the camera that looks at them. */
  private camp(): ArcRotateCamera {
    const { plan } = this.setting;
    const fire = this.worldAt(plan.fire);
    const camera = new ArcRotateCamera("camp-camera", CAMERA.alpha, CAMERA.beta, CAMERA.radius, fire, this.scene);
    camera.lowerAlphaLimit = CAMERA.alpha - CAMERA.turn;
    camera.upperAlphaLimit = CAMERA.alpha + CAMERA.turn;
    camera.lowerBetaLimit = CAMERA.lowest;
    camera.upperBetaLimit = CAMERA.highest;
    camera.lowerRadiusLimit = CAMERA.nearest;
    camera.upperRadiusLimit = CAMERA.farthest;
    camera.panningSensibility = 0;
    camera.fov = CAMERA.fov;
    camera.attachControl(this.canvas, true);
    const sky = new HemisphericLight("camp-sky", new Vector3(0, 1, -0.3), this.scene);
    sky.diffuse = new Color3(1, 0.82, 0.66);
    sky.groundColor = new Color3(0.3, 0.16, 0.1);
    sky.intensity = LIGHT.sky;
    const hellfire = new DirectionalLight("camp-hellfire", new Vector3(0.2, -0.6, -1), this.scene);
    hellfire.diffuse = COLOURS.hell;
    hellfire.intensity = LIGHT.hell;
    const ground = CreateDisc("camp-ground", { radius: GROUND_RADIUS, tessellation: 64 }, this.scene);
    ground.rotation.x = Math.PI / 2;
    ground.material = this.material("ground", COLOURS.ground);
    ground.isPickable = false;
    this.fire(fire);
    return camera;
  }

  private fire(at: Vector3): void {
    const light = new PointLight("camp-fire-light", at.add(new Vector3(0, 1.5, 0)), this.scene);
    light.diffuse = COLOURS.fire;
    light.range = FIRE_LIGHT.range;
    this.scene.onBeforeRenderObservable.add(() => {
      const wave = (Math.sin(performance.now() * FIRE_LIGHT.speed) + Math.sin(performance.now() * FIRE_LIGHT.speed * 2.3)) / 4 + 0.5;
      light.intensity = FIRE_LIGHT.low + (FIRE_LIGHT.high - FIRE_LIGHT.low) * wave;
    });
    for (let index = 0; index < STAKES; index += 1) {
      const stone = CreateBox(`camp-fire-stone-${index}`, { size: 0.45 }, this.scene);
      const angle = (index / STAKES) * Math.PI * 2;
      stone.position = at.add(new Vector3(Math.cos(angle) * 0.9, 0.15, Math.sin(angle) * 0.9));
      stone.rotation.y = angle;
      stone.material = this.material("peg", COLOURS.peg);
    }
    const flame = CreateCylinder("camp-fire-flame", { diameterTop: 0, diameterBottom: 1.1, height: 1.6, tessellation: 7 }, this.scene);
    flame.position = at.add(new Vector3(0, 0.8, 0));
    const glow = this.material("fire", COLOURS.fire);
    glow.emissiveColor = COLOURS.fire;
    glow.disableLighting = true;
    flame.material = glow;
    flame.isPickable = false;
    this.scene.onBeforeRenderObservable.add(() => {
      flame.scaling.y = 0.85 + 0.25 * Math.abs(Math.sin(performance.now() * FIRE_LIGHT.speed * 1.7));
      flame.rotation.y += ((FIRE_LIGHT.speed * 10) / DEGREES_PER_TURN) * Math.PI;
    });
  }

  private showBuilding(building: SceneBuilding, selected: CampTarget | null): void {
    const plot = this.setting.plan.plots.find((candidate) => candidate.id === building.id);
    if (!plot) return;
    const target: CampTarget = { kind: "building", id: building.id };
    const model = this.setting.art.models.get(building.id);
    const key = `${building.level > 0 ? "built" : "plot"}:${building.level}:${model ?? ""}`;
    const placed = this.buildings.get(building.id);
    if (placed?.key !== key) {
      placed?.node.dispose();
      placed?.button.remove();
      const node = new TransformNode(`camp-building-${building.id}`, this.scene);
      node.position = this.worldAt(plot);
      const fire = this.worldAt(this.setting.plan.fire);
      node.rotation.y = Math.atan2(fire.x - node.position.x, fire.z - node.position.z);
      node.metadata = { target };
      const anchor = node.position.add(new Vector3(0, building.level > 0 ? PLATE_HEIGHT.built : PLATE_HEIGHT.bare, 0));
      if (building.level > 0) this.groundShadow(node);
      if (building.level === 0) this.emptyPlot(node);
      else if (model) this.startLoading(node, model, building.level, anchor);
      else this.standIn(node, building.level);
      const button = el("button", { className: `camp-plate status-${building.status}`, attrs: { type: "button", "data-plot": building.id, "aria-label": building.name, "data-focus": `plot:${building.id}` }, onClick: () => this.pick(target) }, el("span", { className: "plate" }, building.name));
      this.overlay.append(button);
      this.buildings.set(building.id, { key, node, button, anchor });
    }
    const button = this.buildings.get(building.id)?.button;
    button?.classList.toggle("selected", isSameTarget(target, selected));
    button?.setAttribute("aria-pressed", String(isSameTarget(target, selected)));
  }

  /** A soft shadow where a building meets the ground, so one made with no ground of its own still stands on the camp's. */
  private groundShadow(node: TransformNode): void {
    const shadow = CreateDisc("camp-shadow", { radius: BUILDING_SIZE * GROUND_SHADOW.reach, tessellation: 32 }, this.scene);
    shadow.rotation.x = Math.PI / 2;
    shadow.position.y = GROUND_SHADOW.lift;
    shadow.parent = node;
    shadow.material = this.shadowMaterial();
  }

  private shadowMaterial(): StandardMaterial {
    const found = this.materials.get("shadow");
    if (found) return found;
    const material = this.material("shadow", Color3.Black());
    material.disableLighting = true;
    material.opacityTexture = softSpot(this.scene);
    return material;
  }

  private emptyPlot(node: TransformNode): void {
    const ring = CreateTorus("camp-plot", { diameter: BUILDING_SIZE, thickness: 0.12, tessellation: 40 }, this.scene);
    ring.parent = node;
    ring.material = this.material("plot", COLOURS.plot);
    for (let index = 0; index < 4; index += 1) {
      const peg = CreateCylinder("camp-peg", { diameter: 0.15, height: 0.9 }, this.scene);
      const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
      peg.position = new Vector3(Math.cos(angle) * (BUILDING_SIZE / 2), 0.45, Math.sin(angle) * (BUILDING_SIZE / 2));
      peg.parent = node;
      peg.material = this.material("peg", COLOURS.peg);
    }
    this.pickable(node);
  }

  /** A plain house, for a building whose model isn't made yet: a banner on its roof for each level. */
  private standIn(node: TransformNode, level: number): void {
    const wallHeight = BUILDING_SIZE * 0.45;
    const walls = CreateBox("camp-walls", { width: BUILDING_SIZE * 0.8, depth: BUILDING_SIZE * 0.6, height: wallHeight }, this.scene);
    walls.position.y = wallHeight / 2;
    walls.parent = node;
    walls.material = this.material("wall", COLOURS.wall);
    // A gable roof: a long box turned on its edge, its lower half inside the walls.
    const roofSide = BUILDING_SIZE * 0.6 * ROOF_OVERHANG * Math.SQRT1_2;
    const roof = CreateBox("camp-roof", { width: BUILDING_SIZE * 0.86, height: roofSide, depth: roofSide }, this.scene);
    roof.rotation.x = Math.PI / 4;
    roof.position.y = wallHeight;
    roof.parent = node;
    roof.material = this.material("roof", COLOURS.roof);
    for (let index = 0; index < level; index += 1) {
      const banner = CreateBox("camp-banner", { width: 0.5, height: 1.2, depth: 0.05 }, this.scene);
      banner.position = new Vector3((index - (level - 1) / 2) * 0.9, wallHeight + roofSide * Math.SQRT1_2 + 0.6, 0);
      banner.parent = node;
      banner.material = this.material("banner", COLOURS.banner);
    }
    this.pickable(node);
  }

  private startLoading(node: TransformNode, url: string, level: number, anchor: Vector3): void {
    this.loading += 1;
    void this.loadModel(node, url, level, anchor).finally(() => {
      this.loading -= 1;
      this.sayState();
    });
  }

  /** Whether every model the scene shows has loaded, as a test or the performance check waits for. */
  private sayState(): void {
    if (!this.disposed) this.element.dataset["state"] = this.loading > 0 ? "loading" : "ready";
  }

  /** Loads a building's model onto its plot, as wide as a building, and moves its plate to just over its top. */
  private async loadModel(node: TransformNode, url: string, level: number, anchor: Vector3): Promise<void> {
    try {
      const container = await LoadAssetContainerAsync(await this.readModel(url), this.scene, { pluginExtension: ".glb" });
      if (this.disposed || node.isDisposed()) return;
      const made = container.instantiateModelsToScene((name) => name, false);
      const root = new TransformNode("camp-model", this.scene);
      for (const top of made.rootNodes) top.parent = root;
      const { min, max } = root.getHierarchyBoundingVectors(true);
      const size = Math.max(max.x - min.x, max.z - min.z) || 1;
      root.scaling.setAll(BUILDING_SIZE / size);
      root.position.y = (-min.y * BUILDING_SIZE) / size;
      root.parent = node;
      anchor.y = node.position.y + ((max.y - min.y) * BUILDING_SIZE) / size + PLATE_HEIGHT.overModel;
      this.pickable(node);
    } catch (error) {
      console.warn(`The building ${url} couldn't be drawn`, error);
      if (!node.isDisposed()) this.standIn(node, level);
    }
  }

  /** Every mesh of a thing picks it when clicked. */
  private pickable(node: TransformNode): void {
    for (const mesh of node.getChildMeshes()) mesh.metadata = node.metadata;
  }

  private showBand(model: CampSceneModel): void {
    const places = this.setting.bandPlaces(model.band.length + Math.min(model.freePlaces, 1));
    const present = new Set(model.band.map((fighter) => fighter.id));
    for (const [id, placed] of this.fighters) {
      if (present.has(id)) continue;
      placed.node.dispose();
      placed.button.remove();
      this.fighters.delete(id);
    }
    model.band.forEach((fighter, index) => this.showFighter(fighter, places[index], model.selected));
    const hirePlace = model.freePlaces > 0 ? places[model.band.length] : undefined;
    this.showHire(hirePlace, model.selected);
  }

  private showFighter(fighter: SceneFighter, place: ScenePoint | undefined, selected: CampTarget | null): void {
    if (!place) return;
    const target: CampTarget = { kind: "fighter", id: fighter.id };
    const key = `${JSON.stringify(fighter.figure)}:${fighter.recovering}:${place.x}:${place.y}`;
    if (this.fighters.get(fighter.id)?.key !== key) {
      const old = this.fighters.get(fighter.id);
      old?.node.dispose();
      old?.button.remove();
      const node = new TransformNode(`camp-fighter-${fighter.id}`, this.scene);
      node.position = this.worldAt(place);
      const card = CreatePlane("camp-figure", { width: FIGURE_HEIGHT * FIGURE_ASPECT, height: FIGURE_HEIGHT }, this.scene);
      card.position.y = FIGURE_HEIGHT / 2;
      card.billboardMode = Mesh.BILLBOARDMODE_Y;
      card.metadata = { target };
      card.material = this.figureMaterial(fighter);
      card.parent = node;
      const button = el("button", { className: "camp-figure-button", attrs: { type: "button", "data-fighter": fighter.id, "aria-label": `${fighter.figure.name}, ${fighter.figure.role}`, "data-focus": `fighter:${fighter.id}` }, onClick: () => this.pick(target) });
      this.overlay.append(button);
      this.fighters.set(fighter.id, { key, node, button, anchor: node.position.clone() });
    }
    const button = this.fighters.get(fighter.id)?.button;
    button?.classList.toggle("selected", isSameTarget(target, selected));
    button?.setAttribute("aria-pressed", String(isSameTarget(target, selected)));
  }

  private showHire(place: ScenePoint | undefined, selected: CampTarget | null): void {
    const key = place ? `${place.x}:${place.y}` : "";
    if (this.hire?.key !== key) {
      this.hire?.node.dispose();
      this.hire?.button.remove();
      this.hire = null;
      if (place) {
        const node = new TransformNode("camp-hire", this.scene);
        node.position = this.worldAt(place);
        const ring = CreateTorus("camp-hire-ring", { diameter: 0.9, thickness: 0.06, tessellation: 24 }, this.scene);
        ring.parent = node;
        ring.material = this.material("banner", COLOURS.banner);
        ring.isPickable = false;
        const button = el("button", { className: "camp-hire", attrs: { type: "button", "aria-label": "Hire a fighter", "data-focus": "hire" }, onClick: () => this.pick({ kind: "hire" }) }, el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"));
        this.overlay.append(button);
        this.hire = { key, node, button, anchor: node.position.clone() };
      }
    }
    this.hire?.button.classList.toggle("selected", isSameTarget({ kind: "hire" }, selected));
  }

  /** The fighter's painted figure on a card: the figure's picture is drawn onto the card's texture once it has loaded. */
  private figureMaterial(fighter: SceneFighter): StandardMaterial {
    const svg = figureSvg(fighter.figure, FIGURE_PIXELS);
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const width = Math.round(FIGURE_PIXELS * FIGURE_ASPECT);
    const texture = new DynamicTexture(`camp-figure-${fighter.id}`, { width, height: FIGURE_PIXELS }, this.scene, false, Texture.BILINEAR_SAMPLINGMODE);
    texture.hasAlpha = true;
    const picture = new Image();
    picture.onload = () => {
      if (this.disposed) return;
      texture.getContext().drawImage(picture, 0, 0, width, FIGURE_PIXELS);
      texture.update();
    };
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.outerHTML)}`;
    const material = new StandardMaterial(`camp-figure-${fighter.id}`, this.scene);
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.emissiveColor = new Color3(0.45, 0.4, 0.35);
    material.specularColor = Color3.Black();
    material.backFaceCulling = false;
    material.alpha = fighter.recovering ? 0.6 : 1;
    return material;
  }

  private material(name: string, colour: Color3): StandardMaterial {
    const found = this.materials.get(name);
    if (found) return found;
    const material = new StandardMaterial(`camp-${name}`, this.scene);
    material.diffuseColor = colour;
    material.specularColor = Color3.Black();
    this.materials.set(name, material);
    return material;
  }

  /** A point of the plan on the ground: across from the fire as the plan has it, and back as far as its slant shows. */
  private worldAt(point: ScenePoint): Vector3 {
    const { plan } = this.setting;
    return new Vector3((point.x - plan.fire.x) * CAMP_WIDTH, 0, depthOf(plan, point) * CAMP_WIDTH);
  }

  /** Lays the buttons over the canvas where each thing stands, as the camera now sees it. */
  private placeButtons(): void {
    const width = this.engine.getRenderWidth();
    const height = this.engine.getRenderHeight();
    if (width === 0 || height === 0) return;
    const viewport = this.camera.viewport.toGlobal(width, height);
    const transform = this.scene.getTransformMatrix();
    const scale = this.canvas.clientWidth / width;
    for (const placed of [...this.buildings.values(), ...this.fighters.values(), ...(this.hire ? [this.hire] : [])]) {
      const at = Vector3.Project(placed.anchor, Matrix.IdentityReadOnly, transform, viewport);
      placed.button.style.transform = `translate(${at.x * scale}px, ${at.y * scale}px) translate(-50%, -100%)`;
    }
  }
}

/** A round spot, opaque in its middle and fading to nothing at its rim, made pixel by pixel: no canvas needed. */
function softSpot(scene: Scene): RawTexture {
  const size = GROUND_SHADOW.pixels;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const fromMiddle = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const fade = Math.max(0, 1 - fromMiddle);
      pixels[(y * size + x) * 4 + 3] = Math.round(255 * GROUND_SHADOW.darkness * fade * fade);
    }
  }
  // Made without mip levels, which Babylon would leave empty, and sampled smoothly.
  return RawTexture.CreateRGBATexture(pixels, size, size, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
}

/** What a mesh picks when clicked, from what it was marked with. */
function targetOf(metadata: unknown): CampTarget | null {
  if (typeof metadata !== "object" || metadata === null || !("target" in metadata)) return null;
  return metadata.target as CampTarget;
}

/** How far back from the fire a point of the plan is, in camp widths: the plan's picture is seen at a slant, which flattens depth by the plot's depth share. */
function depthOf(plan: CampPlan, point: ScenePoint): number {
  return (plan.fire.y - point.y) / plan.aspect / PLOT_DEPTH;
}
