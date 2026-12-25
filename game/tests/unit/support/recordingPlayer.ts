import type { SoundPlayer } from "../../../src/application/sound/soundPlayer";
import type { SoundId, Soundscape } from "../../../src/domain/model/sound";

/** A player that plays nothing and keeps what it was asked for. */
export class RecordingPlayer implements SoundPlayer {
  readonly played: { readonly sound: SoundId; readonly after: number }[] = [];
  readonly hushed: SoundId[] = [];
  readonly pieces: { readonly pieces: readonly SoundId[]; readonly times: "round" | "once" }[] = [];
  readonly places: (Soundscape | null)[] = [];
  readonly prepared = new Set<SoundId>();

  play(sound: SoundId, { after = 0 }: { readonly after?: number } = {}): void {
    this.played.push({ sound, after });
  }

  hush(sound: SoundId): void {
    this.hushed.push(sound);
  }

  music(pieces: readonly SoundId[], times: "round" | "once" = "round"): void {
    this.pieces.push({ pieces, times });
  }

  surround(place: Soundscape | null): void {
    this.places.push(place);
  }

  prepare(sounds: readonly SoundId[]): void {
    for (const sound of sounds) this.prepared.add(sound);
  }

  setVolumes(): void {}

  /** What was played since the last time it was asked, by name. */
  heard(): readonly SoundId[] {
    return this.played.splice(0).map(({ sound }) => sound);
  }
}
