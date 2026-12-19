import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { AiJobs } from "../../../ai/aiJobs.ts";
import type { Blender } from "../../../blender/blender.ts";
import type { PictureFiles } from "../../uiKit/pictureFiles.ts";
import { pictureOf } from "../campStep.ts";
import type { CampStep } from "../campStep.ts";

/** The image-to-3D model (TRELLIS.2, MIT; its image encoder's licence allows commercial use). */
export const MESH_MODEL = "trellis-2-4b";
/** Its detail: 512 looks nearly as good as 1024 at a quarter of the time (`docs/memory.md`). */
const MESH_INPUT = { resolution: 512, seed: 1 } as const;
/** A building's footprint in the game, in metres along its longer side: the 3D camp scales it again to its plot. */
export const BUILDING_WIDTH = 6;

/** Has AI make a 3D model of the building from its cut-out picture. */
export function meshStep(ai: AiJobs, files: PictureFiles, jobKey: (input: unknown) => string): CampStep {
  return {
    id: "mesh",
    async run(work, say, scratch) {
      const folder = join(scratch, "mesh");
      await mkdir(folder, { recursive: true });
      const picture = pictureOf(work);
      const pictureFile = join(folder, "building.png");
      await files.write(pictureFile, picture);
      const tag = work.piece.kind === "ground" ? "ground" : work.piece.id;
      const [result] = await ai.run({ kind: "mesh.generate", model: MESH_MODEL, todos: [{ input: MESH_INPUT, files: [pictureFile] }], tags: ["camp", "models", tag], key: jobKey({ mesh: MESH_INPUT, picture: createHash("sha256").update(picture.pixels).digest("hex") }) }, folder, say);
      if (!result || "failed" in result) throw new Error(`The 3D model wasn't made: ${result && "failed" in result ? result.failed : "no result"}`);
      const glb = result.files.find((file) => file.endsWith(".glb"));
      if (!glb) throw new Error("The AI job made no GLB");
      return { ...work, model: glb };
    },
  };
}

/** Cleans the made model for the game in Blender: its meshes alone, standing on the ground at a building's width, not too many triangles. */
export function cleanStep(blender: Blender, scripts: string): CampStep {
  return {
    id: "clean",
    async run(work, say, scratch) {
      if (!work.model) throw new Error("There is no 3D model to clean: the mesh step comes first");
      const out = join(scratch, "building.glb");
      await blender.run(join(scripts, "clean_model.py"), [work.model, "building", String(BUILDING_WIDTH), out], say);
      return { ...work, model: out };
    },
  };
}
