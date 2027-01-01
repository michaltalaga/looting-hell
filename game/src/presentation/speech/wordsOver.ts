import type { Spot } from "../space/spot";
import { LaidTags } from "../ui/laidTags";
import type { Layer } from "../ui/layer";
import type { Taking } from "../ui/oneOverAnother";
import { oneOverAnother } from "../ui/oneOverAnother";
import type { PieceOf } from "../ui/piece";
import { line, status } from "../ui/pieces";
import type { Spoken } from "./speech";
import "./words.css";

/** Where the top of somebody's head is seen in a picture, and whether a plate with their name hangs over it now, which their words stand clear of. */
export interface HeadSeen {
  readonly spot: Spot;
  readonly isNamed: boolean;
}

/** Words lie over all else that is laid over a picture: they are gone in a moment. */
const ON_TOP = 2500;

/** What people in a picture say, written over their heads: in the camp, before the gate of Hell and on a battlefield alike. */
export class WordsOver {
  private readonly tags: LaidTags;

  constructor(layer: Pick<Layer, "lay">) {
    this.tags = new LaidTags(layer);
  }

  /** Has these words there and no others, each over the head of whoever says it, for as long as that is in a picture of this size, and clear of what is said beside it. `headOf`: null for somebody who isn't seen. `plates`: what else hangs in the picture to be read, which the words go up over. */
  show(spoken: readonly Spoken[], headOf: (id: string) => HeadSeen | null, picture: { readonly width: number; readonly height: number }, plates: readonly Taking[] = []): void {
    this.tags.show(
      spoken.flatMap((said) => {
        const head = headOf(said.by);
        if (!head || !isIn(picture, head.spot)) return [];
        return [{ id: said.key, at: { spot: head.spot, within: picture, order: ON_TOP }, shown: `${head.isNamed} ${said.isEnding}`, piece: () => wordsOf(said, head) }];
      }),
      // What was said last stands right over its speaker.
      (all) => (all.length + plates.length > 1 ? oneOverAnother([...all, ...plates]).slice(0, all.length) : all.map(({ at }) => at)),
    );
  }
}

const isIn = ({ width, height }: { readonly width: number; readonly height: number }, { x, y }: Spot): boolean => x >= 0 && x <= width && y >= 0 && y <= height;

const wordsOf = ({ by, words, isEnding }: Spoken, { isNamed }: HeadSeen): PieceOf<"part"> => status({ name: `spoken ${isNamed ? "over-name" : ""} ${isEnding ? "ending" : ""}`, marks: { testid: "spoken", by } }, line({ name: "spoken-words" }, words));
