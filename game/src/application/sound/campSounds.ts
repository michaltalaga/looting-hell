import type { DomainEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import { swappedIn } from "../../domain/model/warband";
import type { GameSound, SoundTheme } from "../../domain/model/sound";
import type { SessionEvent } from "../campaignSession";
import type { SoundPlayer } from "../view/soundPlayer";

/** What each thing that happens in a campaign sounds like; most happen quietly, or are heard as they are seen, as a building going up is. */
const HEARD: Readonly<Partial<Record<DomainEvent["type"], GameSound>>> = {
  fundsGained: "coins",
  fundsSpent: "coins",
  missionChosen: "parchment",
  wayOpened: "parchment",
};
/** What changes what is heard at camp all the time, besides whatever befalls a building. */
const ABOUT_THE_CAMP: ReadonlySet<DomainEvent["type"]> = new Set(["phaseChanged", "fighterSwapped", "fighterFetched", "wentBack"]);
/** Seconds between two sounds of one step, such as choosing a mission and being paid for it. */
const APART = 0.45;

/** What is heard between fights: the camp's music and surroundings, with hammers where a building goes up, and what happens there. */
export class CampSounds {
  private readonly player: SoundPlayer;
  private readonly theme: SoundTheme;
  /** What a battle brought to the camp, heard once the player is back there: heard as it ends, it would tell too soon. */
  private readonly news = new Set<GameSound>();

  constructor(player: SoundPlayer, theme: SoundTheme) {
    this.player = player;
    this.theme = theme;
  }

  /** The player is at camp, for the first time or back from a battle. */
  enter(campaign: CampaignState): void {
    this.player.prepare([...new Set(Object.values(HEARD))]);
    this.player.music(this.theme.music.camp);
    this.surround(campaign);
  }

  hear(event: SessionEvent): void {
    if (event.type === "commandRefused") this.player.play("refusal");
    if (event.type !== "stateChanged") return;
    const { state, step: { events } } = event;
    if (events.some(({ type }) => type === "wentBack")) this.news.clear();
    // Paying ten fighters is one jingle of coins, not ten.
    for (const sound of events.flatMap(({ type }) => HEARD[type] ?? [])) this.news.add(sound);
    if (state.phase !== "aftermath") this.tellNews();
    if (events.some(({ type }) => type.startsWith("improvement") || ABOUT_THE_CAMP.has(type))) this.surround(state);
  }

  private tellNews(): void {
    for (const [index, sound] of [...this.news].entries()) this.player.play(sound, { after: index * APART });
    this.news.clear();
  }

  private surround({ phase, home, warband }: CampaignState): void {
    const { camp, buildingSite, wrongPatient } = this.theme;
    const isBuilding = Object.keys(home.building ?? {}).length > 0;
    // On the screen after a battle it would tell too soon who was brought home.
    const snores = phase !== "aftermath" && swappedIn(warband) !== undefined;
    this.player.surround({ ...camp, strays: [...camp.strays, ...(isBuilding ? buildingSite : []), ...(snores ? wrongPatient : [])] });
  }
}
