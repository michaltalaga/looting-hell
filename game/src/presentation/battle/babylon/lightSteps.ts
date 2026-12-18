import { MaterialPluginBase } from "@babylonjs/core";
import type { Material, MaterialDefines, UniformBuffer } from "@babylonjs/core";

const PLUGIN_NAME = "LightSteps";
/** Runs after the material's own code and other plugins. */
const PRIORITY = 300;
const DEFINE = "LIGHT_STEPS";
/** A surface turned this little toward a light is left as it is: there is nothing to step. */
const LEAST_FACING = 0.0001;
/** A surface lights a whole step once it faces the light this far toward it (0.3 of a step). */
const STEP_REACHED = 0.3;
/** Shadows get a hard edge: a spot is lit from this much of the light reaching it, in shadow below that, with a thin blend between. */
const SHADOW_EDGE = { from: 0.35, to: 0.65 } as const;

/**
 * Light that falls in flat steps, as in a cartoon: how squarely a spot faces the sun (or moon) is rounded to a whole
 * step, leaning toward the step above, and its shadows get a hard edge. Only for PBR materials, whose lights know how
 * a spot faces them.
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
      // The line that adds a light, found with the light's number: only a light from one direction (the sun or moon) is
      // stepped, how squarely the spot faces it rounded to a step and its shadow edged hard. Lamps and the light from all
      // round stay smooth: stepped too, their bands cross a figure from every side and break it into blotches.
      "!#ifdef SHADOWCSMDEBUG(\\d+)\\s*diffuseBase\\+=info\\.diffuse\\*shadowDebug\\d+;\\s*#else\\s*diffuseBase\\+=info\\.diffuse\\*shadow;": [
        "#ifdef SHADOWCSMDEBUG$1",
        "diffuseBase+=info.diffuse*shadowDebug$1;",
        "#else",
        `#if defined(${DEFINE}) && defined(PBR) && defined(DIRLIGHT$1)`,
        `{ float facing = preInfo.NdotL; float hardShadow = smoothstep(${SHADOW_EDGE.from.toFixed(2)}, ${SHADOW_EDGE.to.toFixed(2)}, shadow); diffuseBase += facing > ${LEAST_FACING} ? info.diffuse * hardShadow * (steppedShare(facing) / facing) : info.diffuse * hardShadow; }`,
        "#else",
        "diffuseBase+=info.diffuse*shadow;",
        "#endif",
      ].join("\n"),
    };
  }
}
