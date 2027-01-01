import type { RelicHome } from "../../../application/view/viewModel";
import type { CampSceneModel } from "../campScene";
import type { Goods } from "../loot/goods";
import { haulOf } from "../loot/haulOf";
import type { Loads } from "../loot/loads";
import { loadsOf } from "../loot/loads";
import type { Find, Haul } from "../loot/loot";
import { backSince, fallenBefore, fallenSince, isStillBrought, seenNow } from "../onFoot/fallen";
import type { Goings } from "../onFoot/goings";
import type { Arriving } from "../onFoot/home/gate/gateStop";
import { GATE_STOPS } from "../onFoot/home/gate/stops";
import type { Buyers } from "../onFoot/home/selling";
import type { Brought, Hands } from "../onFoot/home/trips";
import { handsFor } from "../onFoot/home/trips";
import type { WalkHome } from "../onFoot/home/walkHome";
import type { Homecoming } from "../onFoot/homecoming";
import type { BandArrangement, Placement } from "../road/arrangeBand";
import { leastMissed } from "../road/arrangeBand";
import type { CampLook } from "../road/campLook";
import type { RoadPlan } from "../road/roadPlan";
import type { SeenBand } from "../road/seenBand";
import type { Whereabouts } from "../road/whereabouts";
import type { CampFigures } from "./campFigures";
import type { Newcomers } from "./newcomers";

/** What a band brings to its camp but for a relic, and who has which of it on them. */
interface Cargo {
  readonly haul: Haul | null;
  readonly loads: Loads;
}

/** Who comes home from a battle, by their ids, whoever of them `fell`, what they bring, and who can carry the fallen. */
interface ComingHome extends Omit<Hands, "areReady"> {
  readonly team: readonly string[];
  readonly fell: readonly Brought[];
  readonly relic: RelicHome | null;
  readonly cargo: Cargo;
}
const NOTHING: Cargo = { haul: null, loads: { of: new Map(), brings: null, lying: [] } };
const NOBODY: ComingHome = { team: [], fell: [], relic: null, cargo: NOTHING, inHell: [], inCamp: [] };

/** The band as it is now and where everybody belongs. */
interface Settled {
  readonly model: CampSceneModel;
  readonly band: BandArrangement;
  /** Whether the player looks on in the camp itself, where nobody comes from a battle. */
  readonly isInCamp: boolean;
}

/** What it takes to tell who comes home, and to have them do so. */
interface Needs {
  readonly plan: RoadPlan;
  readonly look: Pick<CampLook, "villager" | "lendAHand" | "relicModel" | "lifeAt">;
  readonly figures: CampFigures;
  readonly goings: Goings;
  readonly homecoming: Homecoming;
  readonly walkHome: WalkHome;
  readonly goods: Goods;
  /** Those who turned up while the band was away. */
  readonly newcomers: Pick<Newcomers, "come">;
  readonly buyers: Buyers;
  /** Whether what something is built with can be taken to where that is to be built, by its id. */
  readonly hasPlaceFor: (building: string) => boolean;
  /** What there may be to stop for at the gate is told by these. */
  readonly bearers: Arriving["bearers"];
  readonly hasDrollery: Arriving["hasDrollery"];
  readonly speech: Arriving["speech"];
  readonly hear: Arriving["hear"];
  readonly whereabouts: Whereabouts;
  readonly still: () => boolean;
}

/** Who has come home from a battle since the player saw the camp last, on their own feet or carried, and by whom: some of the band, villagers, or others from elsewhere where those are too few. */
export class Returns {
  private readonly needs: Needs;
  /** Those from elsewhere who have come to lend a hand, by their ids. */
  private others: readonly string[] = [];
  /** How the band is now, to be remembered once the player sees it; null while there is nothing new to remember. */
  private bandNow: SeenBand | null = null;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** Calls those from elsewhere whose hands are needed, besides those who `were` here already and have yet to leave; says who is here now. */
  callOthers(settled: Settled, residents: readonly Placement[], were: readonly string[]): readonly string[] {
    return this.others = this.othersFor(this.comingHome(settled, residents), residents, were);
  }

  /** Those from elsewhere who are here now. */
  get lendingAHand(): readonly string[] {
    return this.others;
  }

  /**
   * Has everybody who went to a battle since the player saw the camp last come home from it: those on their feet walk, with
   * what they carried out, whoever wanted a relic they won brings that, and whoever fell is carried. Whoever is hurt or healed in the camp itself goes to their bed, or away from it, on their own feet.
   */
  bringHome(settled: Settled, villagers: readonly Placement[]): void {
    const { plan, goings, goods, homecoming, walkHome, newcomers, whereabouts, bearers, hasDrollery, speech, hear } = this.needs;
    const { model, band, isInCamp } = settled;
    homecoming.keepOnly((brought) => isStillBrought(brought, model, { ...band, graveyard: plan.graveyard }), (id) => this.canCarry(id, model));
    const { team, fell, relic, cargo, ...hands } = this.comingHome(settled, villagers);
    this.bandNow = seenNow(model, whereabouts.seen.band);
    homecoming.bring(fell, { ...hands, areReady: !isInCamp });
    const walk = team.filter((id) => !fell.some((brought) => brought.id === id) && !homecoming.isBusy(id));
    if (team.length === 0) return;
    const walkers = band.fighters.filter(({ id }) => walk.includes(id)).map(({ id }) => id);
    goods.begin(cargo.haul, cargo.loads);
    walkHome.begin({ walkers, relic, mourns: fell.some((brought) => "grave" in brought), stops: GATE_STOPS.flatMap((stopFor) => stopFor({ plan, goings, goods, walkers, bearers, hasDrollery, speech, hear }) ?? []) });
    newcomers.come(model.buildings);
  }

  /** The player sees the camp: nobody who is here now comes home from anywhere again. */
  areSeen(): void {
    if (!this.bandNow) return;
    this.needs.whereabouts.seen.band = this.bandNow;
    this.bandNow = null;
  }

  /**
   * Who comes home from a battle since the player saw the camp last, whoever of them fell, and who can carry those: some
   * who went, and in the camp first the rest of the band, then villagers, who expect them at the gate of Hell.
   */
  private comingHome({ model, band, isInCamp }: Settled, villagers: readonly Placement[]): ComingHome {
    const { plan, homecoming, whereabouts: { seen: { band: before } }, look, still } = this.needs;
    if (!before || still()) return NOBODY;
    const team = isInCamp ? [] : backSince(before, model);
    const won = team.length > 0 ? model.lastBattle.relic : null;
    const relic = won && look.relicModel(won.lootId) !== null && villagers.some(({ id }) => id === won.bearerId) && this.needs.figures.hasCampMoves(won.bearerId) ? won : null;
    const fell = fallenSince(isInCamp ? before.fallen : fallenBefore(team, model), model, { ...band, graveyard: plan.graveyard }, isInCamp).filter((brought) => !homecoming.isCarried(brought.id));
    const cargo = team.length > 0 ? this.cargoOf(model, team.map((id) => ({ id, fell: fell.some((brought) => brought.id === id) })), relic ? [] : villagers) : NOTHING;
    const { haul, loads } = cargo;
    const staysThere = team.length > 0 ? this.neededThere(model, haul) : new Set<string>();
    const isBringing = (id: string) => id === relic?.bearerId || id === loads.brings || loads.of.has(id) || id === haul?.client?.villagerId || this.isBringing(id);
    const fighters = leastMissed(band.fighters);
    const handsOf = (people: readonly Placement[]) => people.map(({ id }) => id).filter((id) => this.canCarry(id, model) && !homecoming.isBusy(id) && !isBringing(id) && !staysThere.has(id));
    return {
      team,
      relic,
      cargo,
      fell,
      inHell: handsOf(fighters.filter(({ id }) => team.includes(id))),
      inCamp: handsOf([...fighters.filter(({ id }) => !team.includes(id)), ...villagers]),
    };
  }

  /** Those in the camp who have something else to do as a band comes home from a battle than to carry, by their ids: whoever buys what it brings, and whoever has only just turned up. */
  private neededThere({ buildings }: CampSceneModel, haul: Haul | null): ReadonlySet<string> {
    const { look, buyers } = this.needs;
    const isSold = haul?.finds.some(({ takenTo }) => takenTo === null) ?? false;
    const buying = isSold ? buyers().flatMap(({ id }) => look.lifeAt(id).keepers ?? []) : [];
    return new Set([...buying.map(({ villager }) => villager), ...buildings.flatMap(({ waiting }) => (waiting?.isNew ? [waiting.villagerId] : []))]);
  }

  /** What this team brings home, and which of them have it on them; `waiting`: those who live here, any of whom may have had the mission done and wait for them. */
  private cargoOf({ lastBattle }: CampSceneModel, team: readonly { readonly id: string; readonly fell: boolean }[], waiting: readonly Placement[]): Cargo {
    if (!lastBattle.haul) return NOTHING;
    const { figures, buyers, hasPlaceFor } = this.needs;
    const { finds, client: wanted } = haulOf(lastBattle.haul);
    const isHere = team.some(({ fell }) => !fell) && waiting.some(({ id }) => id === wanted?.villagerId && figures.hasCampMoves(id));
    const client = isHere ? wanted : null;
    // Where nobody buys, what they carried out has been sold on the way: it isn't seen. Nor is what has been built with already.
    const isSeen = ({ takenTo }: Find) => (takenTo === null ? buyers().length > 0 : hasPlaceFor(takenTo));
    const haul: Haul = { finds: finds.filter(isSeen), client };
    return { haul, loads: loadsOf(haul.finds, team.map((each) => ({ ...each, hasMoves: figures.hasCampMoves(each.id) })), client?.takes ?? null) };
  }

  /** Whether somebody still has something of the last battle on them, or waits for it. */
  private isBringing(id: string): boolean {
    const { walkHome, goods } = this.needs;
    return walkHome.bringer?.bearerId === id || goods.loadOf(id) !== null || goods.isLaden(id) || goods.client?.villagerId === id;
  }

  private canCarry(id: string, { band }: CampSceneModel): boolean {
    const { figures, look } = this.needs;
    return figures.hasCampMoves(id) && (look.villager(id)?.lendsAHand ?? band.some((fighter) => fighter.id === id && !fighter.recovering));
  }

  /** Who has to come from elsewhere, as there are too few hands in the band and the camp to carry all who fell at once. */
  private othersFor({ fell, inHell, inCamp }: ComingHome, residents: readonly Placement[], were: readonly string[]): readonly string[] {
    const { homecoming, goings, figures, look } = this.needs;
    const live = new Set(residents.map(({ id }) => id));
    const stay = were.filter((id) => !live.has(id) && (homecoming.isBusy(id) || !goings.isInPlace(id)));
    const free = stay.filter((id) => !homecoming.isBusy(id));
    const missing = Math.max(0, handsFor(fell.length) - inHell.length - inCamp.length - free.length);
    const atHome = look.lendAHand.filter((id) => !live.has(id) && !stay.includes(id) && figures.hasCampMoves(id));
    return [...stay, ...atHome.slice(0, missing)];
  }
}
