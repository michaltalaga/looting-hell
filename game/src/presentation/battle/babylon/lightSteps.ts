import { MaterialPluginBase } from "@babylonjs/core";
import type { Material, MaterialDefines, UniformBuffer } from "@babylonjs/core";

const PLUGIN_NAME = "LightSteps";
/** Runs after the material's own code and other plugins. */
const PRIORITY = 300;
const DEFINE = "LIGHT_STEPS";
/** Below this much light a light's share is left as it is: there is nothing to step. */
const LEAST_LIGHT = 0.0001;
/** A share lights a whole step once it is this far toward it (0.3 of a step): shadows stay, and a lamp's far glow goes dark rather than lighting everything. */
const STEP_REACHED = 0.3;

/**
 * Light that falls in flat steps, as in a cartoon: each light's share at a spot (how squarely it faces the light,
 * how far off the light is, and its shadow) is rounded to a whole step, leaning toward the step above.
 * Only for PBR materials, whose lights know those shares.
 */
export class LightStepsPlugin extends MaterialPluginBase {
  private stepCount = 0;

  constructor(material: Material) {
    super(material, PLUGIN_NAME, PRIORITY, { [DEFINE]: false });
  }

  /** Steps a material's light; the plugin is added only the first time steps are asked for, so a material never stepped stays as made. */
  static setSteps(material: Material, steps: number): void {
    const found = material.pluginManager?.getPlugin<LightStepsPlugin>(PLUGIN_NAME);
    if (found) found.steps = steps;
    else if (steps > 0) new LightStepsPlugin(material).steps = steps;
  }

  /** How many steps light falls in; 0 turns stepping off. */
  get steps(): number {
    return this.stepCount;
  }

  set steps(count: number) {
    const was = this.stepCount > 0;
    this.stepCount = count;
    if (was !== count > 0) {
      this._enable(count > 0);
      this.markAllDefinesAsDirty();
    }
  }

  override getClassName(): string {
    return "LightStepsPlugin";
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines[DEFINE] = this.stepCount > 0;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return { ubo: [{ name: "lightSteps", size: 1, type: "float" }], fragment: `#ifdef ${DEFINE}\nuniform float lightSteps;\n#endif` };
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    if (this.stepCount > 0) uniformBuffer.updateFloat("lightSteps", this.stepCount);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef ${DEFINE}\nfloat steppedShare(float share) { return floor(share * lightSteps + ${(1 - STEP_REACHED).toFixed(3)}) / lightSteps; }\n#endif`,
      // Each light's share of its full strength, rounded to a step; the light's colour and the surface stay as they were.
      "!diffuseBase\\+=info\\.diffuse\\*shadow;": [
        `#if defined(${DEFINE}) && defined(PBR)`,
        `{ float share = preInfo.NdotL * preInfo.attenuation * shadow; diffuseBase += share > ${LEAST_LIGHT} ? info.diffuse * shadow * (steppedShare(share) / share) : info.diffuse * shadow; }`,
        "#else",
        "diffuseBase+=info.diffuse*shadow;",
        "#endif",
      ].join("\n"),
    };
  }
}
