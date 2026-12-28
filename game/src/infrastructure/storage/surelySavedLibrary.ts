import type { CampaignStep } from "../../domain/chronicle";
import type { CampaignState } from "../../domain/model/campaign";
import type { GameLibrary, SavedGame } from "../../domain/ports/gameLibrary";
import { GamePlayedElsewhere } from "../../domain/ports/gameLibrary";
import type { SettingStore } from "../../domain/ports/settingStore";

/** The setting a save is written down in until it is known to have gone through. */
const ON_ITS_WAY = "save-on-its-way";

/** What a library is asked to save. */
interface Save {
  readonly id: string;
  readonly state: CampaignState;
  readonly steps: readonly CampaignStep[];
}

/**
 * Loses no save to a page that is left before it hears that the save went through: each is written down in the page's
 * tab until then. The tab's next page, such as the same one loaded anew, first sends again what still stands there, as
 * anything it asks for might overtake a save on its way. A library that gets the same save twice changes nothing.
 */
export class SurelySavedLibrary implements GameLibrary {
  private readonly library: GameLibrary;
  private readonly tab: SettingStore;
  private caughtUp: Promise<void> | null = null;

  constructor(library: GameLibrary, tab: SettingStore) {
    this.library = library;
    this.tab = tab;
  }

  async list(): Promise<readonly SavedGame[]> {
    await this.catchUp();
    return this.library.list();
  }

  async create(state: CampaignState): Promise<string> {
    await this.catchUp();
    return this.library.create(state);
  }

  async load(id: string): Promise<CampaignState | null> {
    await this.catchUp();
    return this.library.load(id);
  }

  /** Sends at once, waiting for nothing, as the page may be on its way out. */
  async save(id: string, state: CampaignState, steps: readonly CampaignStep[]): Promise<void> {
    const written = JSON.stringify({ id, state, steps } satisfies Save);
    this.tab.write(ON_ITS_WAY, written);
    try {
      await this.library.save(id, state, steps);
    } catch (error) {
      if (error instanceof GamePlayedElsewhere) this.forget(written);
      throw error;
    }
    this.forget(written);
  }

  async steps(id: string): Promise<readonly CampaignStep[]> {
    await this.catchUp();
    return this.library.steps(id);
  }

  async remove(id: string): Promise<void> {
    await this.catchUp();
    return this.library.remove(id);
  }

  /** Once for each page, before the first thing it asks for. */
  private catchUp(): Promise<void> {
    return this.caughtUp ??= this.sendAgain();
  }

  /** What doesn't go through this time either stays written down for the next page: this one is told by whatever it asks for that the library can't be reached. */
  private async sendAgain(): Promise<void> {
    const written = this.tab.read(ON_ITS_WAY);
    if (!written) return;
    try {
      const { id, state, steps } = JSON.parse(written) as Save;
      await this.save(id, state, steps);
    } catch { /* Told above. */ }
  }

  /** Unless a later save has been written down in its place. */
  private forget(written: string): void {
    if (this.tab.read(ON_ITS_WAY) === written) this.tab.write(ON_ITS_WAY, "");
  }
}
