import { readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { AiJobs, AiRequest, AiResult } from "../../../admin/ai/aiJobs.ts";
import type { Blender } from "../../../admin/blender/blender.ts";
import type { Json } from "../../../admin/editor/json.ts";

interface BlenderRun {
  readonly script: string;
  readonly args: readonly string[];
  /** What the file it was given first held then, as it may be gone afterwards. */
  readonly spec: Json;
}

/** What a script writes, by its name, where that is more than the file its last argument names. */
type Writes = Readonly<Record<string, (out: string) => Promise<void>>>;

/** Blender that runs nothing: it notes what it is asked for, and writes a file where the script would. */
export class FakeBlender implements Blender {
  readonly runs: BlenderRun[] = [];
  failing = false;
  private readonly writes: Writes;

  constructor(writes: Writes = {}) {
    this.writes = writes;
  }

  async run(script: string, args: readonly string[], say: (line: string) => void): Promise<void> {
    const spec = args[0]?.endsWith(".json") ? (JSON.parse(await readFile(args[0], "utf8")) as Json) : null;
    this.runs.push({ script, args, spec });
    say("ran");
    if (this.failing) throw new Error("Blender failed");
    const [name, out] = [basename(script), args.at(-1)];
    if (out) await (this.writes[name] ?? ((file) => writeFile(file, name)))(out);
  }

  /** The names of the scripts it was asked for, in order. */
  get ran(): string[] {
    return this.runs.map(({ script }) => basename(script));
  }

  /** What the script was last given to work from. */
  specOf(name: string): Json {
    return this.runs.findLast(({ script }) => basename(script) === name)?.spec ?? null;
  }
}

/** AI that notes what it is asked and makes a file for each thing to do, a model or a picture, but for those told to fail. */
export class FakeAi implements AiJobs {
  readonly asked: AiRequest[] = [];
  /** Why it can't do what stands at these places in a request. */
  failing = new Map<number, string>();

  run(request: AiRequest, folder: string): Promise<readonly AiResult[]> {
    this.asked.push(request);
    return Promise.all(request.todos.map(async (_todo, index): Promise<AiResult> => {
      const failed = this.failing.get(index);
      if (failed) return { failed };
      const file = join(folder, `${index + 1}-1.${request.kind.startsWith("mesh.") ? "glb" : "png"}`);
      await writeFile(file, `${request.kind} ${request.key}`);
      return { files: [file], output: null, seed: index };
    }));
  }
}
