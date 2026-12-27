import { MaterialPluginBase, Mesh, PBRMaterial, PrecisionDate, ShaderLanguage } from "@babylonjs/core";
import type { AbstractMesh, AssetContainer, MaterialDefines, Scene, UniformBuffer } from "@babylonjs/core";
import { loosenCloth, WIND } from "./looseCloth";
import { WIND_GLSL } from "./windShader";

const MS_PER_SECOND = 1000;
/** The clock starts again after so many seconds, before it grows too coarse for a shader. */
const CLOCK_TURN = 3600;

const UNIFORMS = [{ name: "windTime", size: 1, type: "float" }];

/** Moves the corners once they are in the world. Shadows, which are drawn once for what stands still, fall on the cloth where it hangs without wind: otherwise its own would flicker over it. */
const VERTEX = {
  CUSTOM_VERTEX_DEFINITIONS: WIND_GLSL,
  CUSTOM_VERTEX_UPDATE_WORLDPOS: `
    vec4 windless = worldPos;
    #ifdef NORMAL
    blow(positionUpdated, normalUpdated, ${WIND}, finalWorld[3].xz, windTime);
    vNormalW = normalize(mat3(finalWorld) * normalUpdated);
    #endif
    worldPos = finalWorld * vec4(positionUpdated, 1.0);
    vPositionW = worldPos.xyz;`,
  "!(vPositionFromLight\\d+(?:\\[i\\])?=lightMatrix\\d+(?:\\[i\\])?)\\*worldPos;": "$1*windless;",
};

/** Has the flags, banners and rags of a model just read move in the wind, if it has any. */
export function letWindBlow({ meshes }: AssetContainer): void {
  const blown = new Set(meshes.flatMap((mesh) => (mesh instanceof Mesh && loosenCloth(mesh) ? [mesh.material] : [])));
  for (const material of blown) if (material instanceof PBRMaterial) new WindPlugin(material);
}

/** Has a PBR material's loose cloth wave, on the graphics card, so that it costs a frame next to nothing. */
class WindPlugin extends MaterialPluginBase {
  constructor(material: PBRMaterial) {
    super(material, "Wind", 200, { WINDY: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "WindPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["WINDY"] = true;
  }

  override getAttributes(attributes: string[], _scene: Scene, _mesh: AbstractMesh): void {
    attributes.push(WIND);
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; vertex: string } {
    return { ubo: UNIFORMS, vertex: UNIFORMS.map(({ name, type }) => `uniform ${type} ${name};`).join("\n") };
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    return shader === "vertex" ? VERTEX : null;
  }

  override bindForSubMesh(values: UniformBuffer): void {
    values.updateFloat("windTime", (PrecisionDate.Now / MS_PER_SECOND) % CLOCK_TURN);
  }
}
