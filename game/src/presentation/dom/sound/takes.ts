import type { SoundDefinition, SoundId } from "../../../domain/model/sound";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { rollBetween } from "../../../domain/ports/randomSource";

/** Which of a sound's takes is heard next: any but the one heard last. */
export class Takes {
  private readonly random: RandomSource;
  private readonly last = new Map<SoundId, string>();

  constructor(random: RandomSource) {
    this.random = random;
  }

  /** The file to play, or null where the sound has none. */
  next(sound: SoundId, { takes }: SoundDefinition): string | null {
    const others = takes.length > 1 ? takes.filter((take) => take !== this.last.get(sound)) : takes;
    const take = others[rollBetween(this.random, 0, others.length - 1)];
    if (take === undefined) return null;
    this.last.set(sound, take);
    return take;
  }
}
