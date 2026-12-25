import type { DomainEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import type { GameSound, SoundTheme } from "../../domain/model/sound";
import type { SessionEvent } from "../campaignSession";
import type { SoundPlayer } from "./soundPlayer";

/** What each thing that happens in a campaign sounds like; most happen quietly. */
const HEARD: Readonly<Partial<Record<DomainEvent["type"], GameSound>>> = {
  fundsGained: "coins",
  fundsSpent: "coins",
  improvementRaised: "hammering",
  improvementFinished: "anvil",
  fighterDied: "bell",
  missionChosen: "parchment",
};
/** Seconds between two sounds of one step, such as paying for a building and the hammers starting on it. */
const APART = 0.45;

/** What is heard between fights: the camp's music and surroundings, with hammers where a building goes up, and what happens there. */
export class CampSounds {
  private readonly player: SoundPlayer;
  private readonly theme: SoundTheme;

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
    // Paying ten fighters is one jingle of coins, not ten.
    const sounds = new Set(event.step.events.flatMap(({ type }) => HEARD[type] ?? []));
    for (const [index, sound] of [...sounds].entries()) this.player.play(sound, { after: index * APART });
    if (event.step.events.some(({ type }) => type.startsWith("improvement") || type === "wentBack")) this.surround(event.state);
  }

  private surround({ home }: CampaignState): void {
    const { camp, buildingSite } = this.theme;
    const building = Object.keys(home.building ?? {}).length > 0;
    this.player.surround(building ? { ...camp, strays: [...camp.strays, ...buildingSite] } : camp);
  }
}
