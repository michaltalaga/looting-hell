import type { SettingStore } from "../../../domain/ports/settingStore";

/** Who of a band is dead, and who is hurt, by their ids. */
export interface Fallen {
  readonly dead: ReadonlySet<string>;
  readonly hurt: ReadonlySet<string>;
}

/** What the player saw of the band the last time they looked at the camp. */
export interface SeenBand {
  readonly fallen: Fallen;
  /** The battles it was home from by then, by their ids. */
  readonly battles: ReadonlySet<string>;
}

/** Of a band whose player has yet to see the camp. */
export const NOTHING_SEEN: SeenBand = { fallen: { dead: new Set(), hurt: new Set() }, battles: new Set() };

/** Where it is kept what the player saw of the band last; null for one who has yet to see it, as far as is known. */
export interface SeenBandMemory {
  band: SeenBand | null;
}

/** As it is written down. */
interface Written {
  readonly dead: readonly string[];
  readonly hurt: readonly string[];
  readonly battles: readonly string[];
}

/** Keeps that among settings, one for each game, so that a page loaded anew still knows it: a phone drops a page that isn't looked at for a while, and loads it again. */
export class KeptSeenBand implements SeenBandMemory {
  private readonly settings: SettingStore;
  private readonly key: string;
  /** Also here, for a browser that refuses to keep anything. */
  private now: SeenBand | null;

  constructor(settings: SettingStore, gameId: string) {
    this.settings = settings;
    this.key = `seen-band.${gameId}`;
    this.now = readBand(settings.read(this.key));
  }

  get band(): SeenBand | null {
    return this.now;
  }

  set band(band: SeenBand | null) {
    this.now = band;
    this.settings.write(this.key, band ? writtenDown(band) : "");
  }
}

function writtenDown({ fallen, battles }: SeenBand): string {
  const written: Written = { dead: [...fallen.dead], hurt: [...fallen.hurt], battles: [...battles] };
  return JSON.stringify(written);
}

/** Null for nothing written, and for what an older version of the game wrote otherwise. */
function readBand(text: string | null): SeenBand | null {
  if (!text) return null;
  try {
    const { dead, hurt, battles } = (JSON.parse(text) as Partial<Written> | null) ?? {};
    return Array.isArray(dead) && Array.isArray(hurt) && Array.isArray(battles) ? { fallen: { dead: new Set(dead), hurt: new Set(hurt) }, battles: new Set(battles) } : null;
  } catch {
    return null;
  }
}
