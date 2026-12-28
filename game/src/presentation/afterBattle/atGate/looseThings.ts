import type { FigureEngine } from "../../engine/figureEngine";
import { LooseThing } from "../../figures/looseThing";
import type { Matrix } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";

/** Where a thing is at a time, in seconds; null while it isn't there to be seen. */
export type Course = (now: number) => Matrix | null;

/** Things that go their own ways: thrown, lying about, or given from one to another. */
export class LooseThings {
  private readonly engine: Pick<FigureEngine, "heldOf">;
  private readonly things = new Map<string, LooseThing>();
  private waiting = 0;

  constructor(engine: Pick<FigureEngine, "heldOf">) {
    this.engine = engine;
  }

  get loading(): boolean {
    return this.waiting > 0;
  }

  /** Has the models of these ready before any of them is seen. */
  makeReady(models: readonly string[]): void {
    for (const url of new Set(models)) {
      this.waiting += 1;
      void this.engine.heldOf(url).then((model) => {
        this.things.set(url, new LooseThing(model));
      }).catch((error: unknown) => console.warn(`${url} couldn't be shown`, error)).finally(() => {
        this.waiting -= 1;
      });
    }
  }

  /** The corners of a thing as it is made; none while its model isn't there. */
  cornersOf(model: string): readonly Vector3[] {
    return this.things.get(model)?.corners ?? [];
  }

  /** Puts all of these into the picture as they are at a time. */
  draw(goes: readonly { readonly model: string; readonly course: Course }[], now: number): void {
    for (const { model, course } of goes) {
      const place = course(now);
      if (place) this.things.get(model)?.addIn(place);
    }
  }
}
