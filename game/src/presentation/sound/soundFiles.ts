/** Fetches a sound's file, by its address. */
export type FetchSound = (address: string) => Promise<ArrayBuffer>;

/** The sounds ready to play, each fetched and unpacked once, when first asked for. */
export class SoundFiles {
  private readonly context: Pick<BaseAudioContext, "decodeAudioData">;
  private readonly fetchSound: FetchSound;
  private readonly files = new Map<string, Promise<AudioBuffer>>();

  constructor(context: Pick<BaseAudioContext, "decodeAudioData">, fetchSound: FetchSound) {
    this.context = context;
    this.fetchSound = fetchSound;
  }

  get(address: string): Promise<AudioBuffer> {
    const kept = this.files.get(address);
    if (kept) return kept;
    const file = this.fetchSound(address).then((bytes) => this.context.decodeAudioData(bytes));
    this.files.set(address, file);
    // One that couldn't be fetched, as without a network, is tried again the next time.
    file.catch(() => this.files.delete(address));
    return file;
  }
}
