import { Color3, Material, MaterialPluginBase, PBRMaterial, PointLight, ShaderLanguage } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, BaseTexture, MaterialDefines, Scene, SubMesh, UniformBuffer } from "@babylonjs/core";
import type { LiquidKind } from "../../../../domain/model/battlefield";
import { MAX_LIGHTS, takeLights } from "../lightCap";
import type { LiquidLook } from "./liquidLooks";
import { LIQUID_LOOKS } from "./liquidLooks";
import { LIQUID_FRAGMENT, LIQUID_UNIFORMS, LIQUID_VERTEX, MOST_FIRES } from "./liquidShader";
import { LIE, RUN } from "./liquidSheet";
import { liquidWaves } from "./liquidWaves";

/** The clock starts again after so many seconds, before it grows too coarse for a shader. */
const CLOCK_TURN = 3600;
/** A frame never moves a liquid on by more than this, in seconds, however long it took. */
const LONGEST_STEP = 0.1;
const MS_PER_SECOND = 1000;

/** What all the liquids of a scene share: their clock, and the picture of their waves. */
interface LiquidScene {
  readonly waves: BaseTexture;
  readonly time: number;
}

/** The liquids of a scene in smooth 3D: water, blood and pitch that run, froth along their shores and mirror the fires near them. */
export class LiquidMaterials {
  private readonly scene: Scene;
  private readonly made = new Map<LiquidKind, PBRMaterial>();
  private shared: { waves: BaseTexture; time: number } | null = null;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  /** The material of a liquid, for a mesh made from a `LiquidSheet`. */
  of(kind: LiquidKind): Material {
    let material = this.made.get(kind);
    if (!material) {
      material = new PBRMaterial(`liquid ${kind}`, this.scene);
      material.metallic = 0;
      material.roughness = LIQUID_LOOKS[kind].rough;
      takeLights(material, MAX_LIGHTS);
      material.backFaceCulling = false;
      material.transparencyMode = Material.MATERIAL_ALPHABLEND;
      // Its shader alone says how much it hides: gloss would make the wet bank, which has none left, solid black against the light.
      material.useSpecularOverAlpha = false;
      material.useRadianceOverAlpha = false;
      new LiquidPlugin(material, LIQUID_LOOKS[kind], this.running());
      this.made.set(kind, material);
    }
    return material;
  }

  /** The waves and the clock, started when the first liquid is asked for. */
  private running(): LiquidScene {
    if (this.shared) return this.shared;
    const shared = { waves: liquidWaves(this.scene), time: 0 };
    this.shared = shared;
    this.scene.onBeforeRenderObservable.add(() => {
      shared.time = (shared.time + Math.min(this.scene.getEngine().getDeltaTime() / MS_PER_SECOND, LONGEST_STEP)) % CLOCK_TURN;
    });
    return shared;
  }
}

const LIQUID = "Liquid";

/** Makes a PBR material a liquid: its colour, how much it hides, its waves and what it mirrors; the board's lights, shadows and fog fall on it as on everything else. */
class LiquidPlugin extends MaterialPluginBase {
  private readonly look: Readonly<Record<"deep" | "shallow" | "froth" | "scum", Color3>> & LiquidLookNumbers;
  private readonly shared: LiquidScene;
  private readonly fires = new Float32Array(MOST_FIRES * 4);
  private readonly flames = new Float32Array(MOST_FIRES * 4);

  constructor(material: PBRMaterial, look: LiquidLook, shared: LiquidScene) {
    super(material, LIQUID, 200, { LIQUID: false });
    const colour = (hex: string) => Color3.FromHexString(hex).toLinearSpace();
    this.look = { ...look, deep: colour(look.deep), shallow: colour(look.shallow), froth: colour(look.froth), scum: colour(look.scum) };
    this.shared = shared;
    this._enable(true);
  }

  override getClassName(): string {
    return "LiquidPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["LIQUID"] = true;
  }

  override isReadyForSubMesh(): boolean {
    return this.shared.waves.isReady();
  }

  override getAttributes(attributes: string[], _scene: Scene, _mesh: AbstractMesh): void {
    attributes.push(LIE, RUN);
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("liquidWaves");
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string; arraySize?: number }[]; fragment: string } {
    return { ubo: LIQUID_UNIFORMS, fragment: LIQUID_UNIFORMS.map(({ name, type, arraySize }) => `uniform ${type} ${name}${arraySize ? `[${arraySize}]` : ""};`).join("\n") };
  }

  override getCustomCode(shader: string): Record<string, string> {
    return shader === "vertex" ? LIQUID_VERTEX : LIQUID_FRAGMENT;
  }

  override bindForSubMesh(values: UniformBuffer, scene: Scene, _engine: AbstractEngine, subMesh: SubMesh): void {
    const { deep, shallow, froth, scum, murk, frothy, scummy, speed, choppy, rough, mirrorsGlow } = this.look;
    values.updateFloat4("liquidMoves", this.shared.time, speed, choppy, rough);
    values.updateFloat4("liquidHolds", murk, frothy, scummy, this.mirror(scene));
    values.updateFloat4("liquidDeep", deep.r, deep.g, deep.b, mirrorsGlow);
    values.updateFloat4("liquidShallow", shallow.r, shallow.g, shallow.b, 1);
    values.updateFloat4("liquidFroth", froth.r, froth.g, froth.b, 1);
    values.updateFloat4("liquidScum", scum.r, scum.g, scum.b, 1);
    values.updateFloat4("liquidHaze", scene.fogColor.r, scene.fogColor.g, scene.fogColor.b, 1);
    values.updateFloatArray("liquidFires", this.fires);
    values.updateFloatArray("liquidFlames", this.flames);
    subMesh.effect?.setTexture("liquidWaves", this.shared.waves);
  }

  /** Takes in the scene's fires as they burn now, and says how many there are. */
  private mirror(scene: Scene): number {
    const burning = scene.lights.filter((light): light is PointLight => light instanceof PointLight && light.isEnabled()).slice(0, MOST_FIRES);
    burning.forEach(({ position, range, diffuse }, index) => {
      this.fires.set([position.x, position.y, position.z, range], index * 4);
      this.flames.set([diffuse.r, diffuse.g, diffuse.b, 1], index * 4);
    });
    return burning.length;
  }
}

type LiquidLookNumbers = Pick<LiquidLook, "murk" | "frothy" | "scummy" | "speed" | "choppy" | "rough" | "mirrorsGlow">;
