import type { Mesh } from "@babylonjs/core";
import { PBRMaterial } from "@babylonjs/core";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { CampDress } from "../../camp/babylon/campDrawing";
import { LooseThing } from "../../camp/babylon/looseThing";
import type { Matrix } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";

/** Where a thing is at a time, in seconds; null while it isn't there to be seen. */
export type Course = (now: number) => Matrix | null;

/** How much of the light on it such a thing gives back, in anybody's arms too: silver and gilt right under the light over the loot would glare white. */
const GIVES_BACK = 0.4;

/** Things that go their own ways: thrown, lying about, or given from one to another. */
export class LooseThings {
  private readonly library: ModelLibrary;
  private readonly dress: Pick<CampDress, "fighters">;
  private readonly things = new Map<string, LooseThing>();
  private waiting = 0;

  constructor(library: ModelLibrary, dress: Pick<CampDress, "fighters">) {
    this.library = library;
    this.dress = dress;
  }

  get meshes(): readonly Mesh[] {
    return [...this.things.values()].flatMap(({ meshes }) => meshes);
  }

  get loading(): boolean {
    return this.waiting > 0;
  }

  /** Has the models of these ready before any of them is seen. */
  makeReady(models: readonly string[]): void {
    for (const url of new Set(models)) {
      this.waiting += 1;
      void this.library.get(url).then((container) => {
        this.things.set(url, new LooseThing(container, (mesh) => this.lit(mesh)));
      }).catch((error: unknown) => console.warn(`${url} couldn't be shown`, error)).finally(() => {
        this.waiting -= 1;
      });
    }
  }

  /** The corners of a thing as it is made; none while its model isn't there. */
  cornersOf(model: string): readonly Vector3[] {
    return this.things.get(model)?.corners ?? [];
  }

  /** Shows all of these as they are at a time. */
  show(goes: readonly { readonly model: string; readonly course: Course }[], now: number): void {
    for (const thing of this.things.values()) thing.begin();
    for (const { model, course } of goes) {
      const place = course(now);
      if (place) this.things.get(model)?.addIn(place);
    }
    for (const thing of this.things.values()) thing.finish();
  }

  private lit(mesh: Mesh): void {
    this.dress.fighters.held(mesh);
    if (mesh.material instanceof PBRMaterial) mesh.material.directIntensity = GIVES_BACK;
  }
}
