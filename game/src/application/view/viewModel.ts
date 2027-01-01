import type { AftermathScreenModel } from "./aftermathModel";
import type { FighterFactsModel, StatModel } from "./fighterFactsModel";
import type { FigureModel } from "./figureModel";
import type { HaulModel } from "./haulModel";
import type { Intent } from "./intent";
import type { MapScreenModel } from "./mapScreenModel";
import type { CampPlaceModel, WaitingModel } from "./campGrowthModel";
import type { FindModel } from "./findModel";
import type { MissionCardModel, MissionOfferModel } from "./missionCardModel";
import type { NoticeModel } from "./noticeModel";
import type { RelicModel } from "./relicModel";
import type { StatisticsModel } from "./statisticsViewModel";
import type { StowedModel } from "./stowedModel";
import type { TallyModel } from "./tallyModel";

export type { AftermathScreenModel, BattleOutcome, FallenModel, Fate, FillModel, GrowthModel, VeteranModel } from "./aftermathModel";

/** Plain, display-ready data. Views draw it and send intents back; they decide nothing. */
export type Tone = "plain" | "muted" | "gold" | "ember" | "green";

export interface BadgeModel {
  readonly text: string;
  readonly tone: Tone;
}

/** Something the player may do: a button, and what it asks for; between fights unless told otherwise. */
export interface ActionModel<I = Intent> {
  readonly label: string;
  readonly intent: I;
  readonly enabled: boolean;
  /** Why it is disabled, when it is. */
  readonly reason: string | null;
}

/** A fighter as any line-up of the band shows them: who they are, how far they have come and what is wrong with them. */
export interface LinedUpFighterModel {
  readonly fighterId: string;
  /** The fighter type, by id, that they are drawn as: their own, but for one in whose bed one of the enemy lies by mistake, whose kind it is then. */
  readonly recruitId: string;
  /** The injuries they carry for good, by id, which show on their figure. */
  readonly lastingInjuries: readonly string[];
  readonly name: string;
  /** The fighter as a small painted figure, in their type's look. */
  readonly figure: FigureModel;
  /** Whether they are hurt, and miss battles until they mend. */
  readonly recovering: boolean;
  /** How far they have come, such as "Level 2". */
  readonly level: string;
  /** How many times they have risen a level. */
  readonly advances: number;
  /** What is wrong with them: what they are recovering from first, then what stays with them. */
  readonly wounds: readonly string[];
}

/** Something to choose by hand, to test the game, such as a wound for a fighter or a relic for the band; nothing comes of a choice until it is saved. */
export interface ChoiceModel {
  readonly id: string;
  readonly label: string;
  /** Whether it is so now. */
  readonly isOn: boolean;
  /** Of those that share one, only one can be so at a time. Null for one that goes with any other. */
  readonly slot: string | null;
  /** What comes of having it otherwise than it is now, once saved. */
  readonly outcome: string;
  readonly enabled: boolean;
  /** Why it can't be chosen; null where it can. */
  readonly reason: string | null;
}

export interface RosterRowModel extends LinedUpFighterModel {
  /** Their own fighter type, by id, whatever they are drawn as. */
  readonly typeId: string;
  /** What they are paid, in camp and on a mission; empty where that is beside the point, as in a battle. */
  readonly wage: string;
  /** Whether they wait for wages the band couldn't pay. */
  readonly owed: boolean;
  readonly detail: string;
  /** How far they have come: their level and their experience. */
  readonly progress: readonly StatModel[];
  readonly badge: BadgeModel | null;
  readonly action: ActionModel | null;
  /** Every status, to be given or taken away by hand; none for a player not allowed to. */
  readonly statuses: readonly ChoiceModel[];
  /** Whether they are dead, and no more of the band. */
  readonly dead: boolean;
  /** What is written on their grave besides their name; null where nothing is, as nobody is buried there. */
  readonly epitaph: string | null;
  /** What they bring into a battle; null for the dead. */
  readonly facts: FighterFactsModel | null;
}

/** An ability, and what it does. */
export interface AbilityModel {
  readonly name: string;
  readonly rule: string;
  /** When somebody comes to have it who doesn't yet, such as "From level 2"; null: they have it. */
  readonly from: string | null;
}

export type ImprovementStatus = "unbuilt" | "built" | "complete" | "locked" | "dormant" | "building";

/** Pulling an improvement down, for what is left of it. */
export interface TearDownModel {
  readonly action: ActionModel;
  /** What else goes with it, such as the work of a building that needs it; null when nothing does. */
  readonly warning: string | null;
}

export interface ImprovementCardModel {
  readonly improvementId: string;
  readonly name: string;
  readonly kindName: string;
  readonly status: ImprovementStatus;
  readonly level: number;
  readonly maxLevel: number;
  /** How far it has come on its way up to its level, from 0 to 1: all of it unless it is being built. What was only just ordered is begun already. */
  readonly raised: number;
  readonly levelLabel: string;
  /** The relics that lie in it, in the order they came in. */
  readonly relics: readonly RelicModel[];
  readonly summary: string;
  /** Whoever waits for it to be built, and what they need first; null once it is, and where nobody does. */
  readonly waiting: WaitingModel | null;
  /** The way to where what it is to be built with can be had; null where nothing is missing but gold. */
  readonly toThing: ActionModel | null;
  /** Who turned up in the camp for it, by their id among those who live there, whether or not it is built by now; null where nobody had to. */
  readonly comer: string | null;
  readonly next: string | null;
  readonly upkeepLabel: string;
  readonly action: ActionModel | null;
  /** Null for one that isn't built. */
  readonly tearDown: TearDownModel | null;
  /** What whoever makes the game may do to it besides; none for a player not allowed to. */
  readonly tools: readonly ActionModel[];
}

export interface LedgerRowModel {
  readonly label: string;
  readonly amount: string;
  readonly tone: Tone;
}

export interface LedgerModel {
  readonly heading: string;
  readonly rows: readonly LedgerRowModel[];
  readonly totalLabel: string;
  readonly total: string;
  readonly note: string;
}

/** What the band has to spend, shown over every screen; opened, it tells where it came from and went. */
export interface FundsModel {
  readonly amount: string;
  /** What it is counted in, such as "gold", for whoever can't see its icon. */
  readonly currency: string;
  /** What it changes by each turn by itself, whoever is sent on a mission and whatever that brings left out. */
  readonly perTurn: LedgerRowModel;
  /** Null right after a battle, whose gains and wages are entered only on the way home. */
  readonly ledger: LedgerModel | null;
  readonly stash: readonly { readonly name: string; readonly amount: string }[];
}

/** Somebody to hire: as they are lined up with the others, and all there is to tell of them before they are hired. */
export interface HireModel {
  /** Tells them from the others to hire: for now each is any fighter of a type, whose id it is. */
  readonly id: string;
  /** What hiring them costs. */
  readonly price: string;
  /** As on the cards of the band, with hiring them as what can be done. Whoever has no name of their own yet goes by their type's. */
  readonly fighter: RosterRowModel & { readonly action: ActionModel };
}

/** A relic brought home from a battle: which kind of loot it is, and the villager who carries it home and puts it where it is kept, by id. */
export interface RelicHome {
  readonly lootId: string;
  readonly bearerId: string;
}

/** The band's last battle, and who went, by their ids; null, and nobody, for a band that has yet to fight. */
export interface LastBattle {
  readonly id: string | null;
  readonly team: readonly string[];
  /** The relic it was fought for and won; null where there was none, or nobody came for it. */
  readonly relic: RelicHome | null;
  /** What it brought, which they come home with; null for a band that has yet to fight. */
  readonly haul: HaulModel | null;
}

export interface CampScreenModel {
  readonly kind: "camp";
  /** The warband's type, by id: its camp is drawn from the art made for it. */
  readonly warbandType: string;
  readonly homeName: string;
  readonly tagline: string;
  /** How many are in the band, of how many it may keep. */
  readonly bandLabel: string;
  readonly roster: readonly RosterRowModel[];
  /** Those of the band who died, in that order. */
  readonly dead: readonly RosterRowModel[];
  readonly lastBattle: LastBattle;
  readonly hires: readonly HireModel[];
  /** Those there is any word of in the camp yet. */
  readonly improvements: readonly ImprovementCardModel[];
  /** Where the camp stands by now, if it moves as it grows; null for one that stands in one place from its first day. */
  readonly place: CampPlaceModel | null;
  /** The missions on offer, as they hang in the camp; none before anybody is there who wants something done. */
  readonly missions: readonly MissionCardModel[];
  /** The way to the missions; null while there are none. */
  readonly toMissions: ActionModel | null;
  /** The way to the map of hell; null where the theme has none. */
  readonly toMap: ActionModel | null;
  /** What that way leads through. */
  readonly gateName: string;
  /** Whether villagers can be told on their cards what to do next, for whoever wants to see it. */
  readonly promptsVillagers: boolean;
  /** For how many missions nobody has died, where a board in the camp says so; null while there is none. */
  readonly tally: TallyModel | null;
  /** The drolleries to be seen now, by id. */
  readonly drolleries: readonly string[];
  /** What hangs at the gate of Hell for all to read. */
  readonly notices: readonly NoticeModel[];
  /** What some villagers, by their ids, have to say of what goes on in the camp now, before all else. */
  readonly talkOfTheCamp: Readonly<Record<string, readonly string[]>>;
  /** What the camp's stray may bring now. */
  readonly finds: readonly FindModel[];
  /** What those who had missions done were brought and keep in the camp, in the order it came, and what lies ready there to build with. */
  readonly stowed: readonly StowedModel[];
}

/** The board of missions, read in the camp: every mission on offer, and the way back. */
export interface BoardScreenModel {
  readonly kind: "board";
  /** The camp round the board. */
  readonly camp: CampScreenModel;
  readonly heading: string;
  readonly missions: readonly MissionOfferModel[];
  /** What is said in their place where there are none. */
  readonly none: string;
  readonly back: ActionModel;
}

/** A fighter in the line-up a team is picked from. */
export interface MusterChoiceModel extends LinedUpFighterModel {
  /** What sending them adds to the bill, such as "+4 gold", or that it adds nothing. */
  readonly wage: string;
  readonly checked: boolean;
  readonly enabled: boolean;
  /** Why they stay behind, such as "Misses 2 missions", or null for somebody who may go. */
  readonly note: string | null;
  /** Their numbers in the battle, with what the home adds to them, whether they are sent or not. */
  readonly stats: readonly StatModel[];
  /** What they would carry into it. */
  readonly gear: readonly string[];
  readonly intent: Intent;
}

export interface RosterTableRowModel {
  readonly fighterId: string;
  readonly name: string;
  readonly values: readonly { readonly text: string; readonly boosted: boolean }[];
  readonly gear: readonly { readonly name: string; readonly fromHome: string | null }[];
}

export interface AbilityCardModel extends AbilityModel {
  readonly source: string;
}

/** What a mission will cost with the fighters chosen, against what it pays. */
export interface MissionCostModel {
  readonly lines: readonly { readonly label: string; readonly amount: string }[];
  readonly totalLabel: string;
  readonly total: string;
  readonly keptLabel: string;
  /** What is left of the prize once everyone is paid, from the least it may pay to the most. */
  readonly kept: string;
  /** Green when any prize covers the bill, ember when none does. */
  readonly keptTone: Tone;
}

export interface MusterScreenModel {
  readonly kind: "muster";
  /** What kind of warband it is, by id: what its fighters are drawn as. */
  readonly warbandType: string;
  readonly heading: string;
  /** The mission they go on, or null in a game saved before missions with none on offer. */
  readonly mission: MissionCardModel | null;
  readonly costs: MissionCostModel;
  /** What the player is to do first, while nobody is picked yet; null once somebody is. */
  readonly ask: string | null;
  readonly choices: readonly MusterChoiceModel[];
  readonly applied: readonly string[];
  readonly statHeaders: readonly string[];
  readonly rows: readonly RosterTableRowModel[];
  readonly abilities: readonly AbilityCardModel[];
  /** Fights a quick simulated battle. */
  readonly fight: ActionModel;
  /** Leads the fighters into a turn-based battle on the board. */
  readonly fightOnBoard: ActionModel;
  /** Home, past the board of missions. */
  readonly toCamp: ActionModel;
  /** The drolleries to be seen now, by id. */
  readonly drolleries: readonly string[];
}

/** The fight a campaign opens with, which begins by itself: what it is called and why things are there as they are, until it does. */
export interface OpeningScreenModel {
  readonly kind: "opening";
  readonly place: string;
  readonly premise: string | null;
}

export type ScreenModel = CampScreenModel | BoardScreenModel | MapScreenModel | MusterScreenModel | OpeningScreenModel | AftermathScreenModel;

/** Tools for testing the game, such as adding gold, offered only to a player allowed to debug. */
export interface DebugModel {
  readonly heading: string;
  readonly actions: readonly ActionModel[];
  /** What the band has behind it, to be changed; null where there is nothing of the kind. */
  readonly milestones: MilestonesModel | null;
}

/** What a band may have behind it, such as relics won and missions done, each kind under its heading: all chosen first, then saved together. */
export interface MilestonesModel {
  /** What is said until something is chosen. */
  readonly howTo: string;
  readonly groups: readonly ChoiceGroupModel[];
}

/** Things to choose that belong together. */
export interface ChoiceGroupModel {
  readonly heading: string;
  readonly choices: readonly ChoiceModel[];
}

/** An earlier moment of the campaign, or of a battle, to go back to. */
export interface PastMomentModel<I = Intent> {
  /** Its number among the campaign's or the battle's steps. */
  readonly step: number;
  readonly label: string;
  /** When it was, in milliseconds since 1970; the view writes it in the player's own time. Not told of a battle's. */
  readonly at?: number;
  /** What came of it, where there is anything to say. */
  readonly outcome?: string;
  readonly actions: readonly ActionModel<I>[];
}

/** The way back to earlier moments of the campaign, for trying things out. */
export interface HistoryModel {
  readonly heading: string;
  /** Saves this moment, under the name offered or another. */
  readonly keep: { readonly label: string; readonly name: string };
  /** The moments saved under a name, the latest first. */
  readonly kept: readonly PastMomentModel[];
  /** How things stood before each battle, the latest first, back to the beginning. */
  readonly battles: readonly PastMomentModel[];
  readonly earlierLabel: string;
  /** Everything that happened, the latest first. */
  readonly earlier: readonly PastMomentModel[];
}

export interface StrategicViewModel {
  readonly screen: ScreenModel;
  readonly funds: FundsModel;
  readonly notice: string | null;
  readonly busy: boolean;
  /** The warband whose UI kit the screens wear, by its type's id; a piece it has no kit for keeps the game's own look. */
  readonly uiKit: string;
  /** Debug mode's tools, or null for a player not allowed them. */
  readonly debug: DebugModel | null;
  /** The way back to earlier moments, or null where it isn't offered. */
  readonly history: HistoryModel | null;
  /** The statistics, while they are open. */
  readonly statistics: StatisticsModel | null;
}
