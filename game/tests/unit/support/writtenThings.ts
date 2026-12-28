import type { Hanging, LoosePart, ModelPart, Sheet, Standing, ThingEngine, ThingModel } from "../../../src/presentation/engine/thingEngine";
import type { Matrix } from "../../../src/presentation/space/matrix";
import type { Vector3 } from "../../../src/presentation/space/vector3";

/** Something that was stood there: under which name, where each of it is, and whether it is to be seen. */
export interface Stood {
  readonly name: string;
  readonly places: readonly Matrix[];
  isSeen: boolean;
}

/** A 3D engine that draws nothing: it writes down what stands and hangs there. */
export class WrittenThings implements ThingEngine {
  readonly standing = new Set<Stood>();
  readonly hanging = new Map<string, Sheet>();
  /** The parts whose corners may be moved, in the order in which that was asked for. */
  readonly loose: LoosePart[] = [];
  private readonly models: Readonly<Record<string, readonly ModelPart[]>>;

  /** `models`: what each is made of, by its address. */
  constructor(models: Readonly<Record<string, readonly ModelPart[]>> = {}) {
    this.models = models;
  }

  modelOf(url: string): Promise<ThingModel> {
    const parts = this.models[url];
    if (!parts) return Promise.reject(new Error("no such model"));
    return Promise.resolve({ parts, stand: (name, at) => this.stand(parts, name, [at]), standAll: (name, places) => this.stand(parts, name, places) });
  }

  hang(name: string, sheet: Sheet): Hanging {
    this.hanging.set(name, sheet);
    return { show: () => undefined, remove: () => this.hanging.delete(name) };
  }

  firstMet(): Vector3 | null {
    return null;
  }

  private stand(parts: readonly ModelPart[], name: string, places: readonly Matrix[]): Standing {
    const stood: Stood = { name, places, isSeen: true };
    this.standing.add(stood);
    return {
      show: (isSeen) => {
        stood.isSeen = isSeen;
      },
      loosen: (part) => this.loosen(parts[part] as ModelPart),
      remove: () => this.standing.delete(stood),
    };
  }

  private loosen({ corners }: ModelPart): LoosePart {
    const [made, now] = [Float32Array.from(corners), Float32Array.from(corners)];
    const part: LoosePart = { numbers: [{ kind: "places", wide: 3, made, now }], show: () => undefined, settle: () => now.set(made) };
    this.loose.push(part);
    return part;
  }
}
