import type { FigureEngine } from "../../engine/figureEngine";
import type { CampListener } from "../campMoments";
import { Goods } from "../loot/goods";
import { GoodsSeen } from "../loot/goodsSeen";
import { Clock } from "../onFoot/going/clock";
import type { Buyers } from "../onFoot/home/selling";
import type { WalkHomePaths } from "../onFoot/home/walkHome";
import { WalkHome } from "../onFoot/home/walkHome";
import type { CampBand } from "../people/campBand";
import type { CampLook } from "../road/campLook";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import type { CampFigures } from "./campFigures";
import type { Relics } from "./relics";
import type { Shovels } from "./shovels";
import { shovelFor } from "./shovels";
import type { Stowed } from "./stowed";

/** What bringing things home needs of the camp. */
interface Needs {
  readonly engine: FigureEngine;
  readonly plan: RoadPlan;
  readonly look: CampLook;
  readonly band: CampBand;
  readonly figures: CampFigures;
  readonly hear: CampListener;
  readonly buyers: Buyers;
  /** The ways of those who come home on foot. */
  readonly onFoot: (rest: Pick<WalkHomePaths, "goods" | "clock" | "buyers" | "windowOf" | "keepsAt">) => WalkHomePaths;
  /** Where relics are kept, and what they are lifted there with. */
  readonly relics: () => Relics;
  readonly shovels: () => Shovels;
  /** What those who live here were brought, where they keep it. */
  readonly stowed: () => Stowed;
}

/** Those who come home on their own feet with what a battle brought, and all of that: whoever has it on them, until it is sold, handed over, or, if it is a relic, in its window. */
export class GoodsHome {
  readonly goods: Goods;
  readonly walkHome: WalkHome;
  /** What is seen of it. */
  readonly seen: GoodsSeen;
  private readonly needs: Needs;

  constructor(needs: Needs) {
    const { engine, plan, look, band, hear, buyers, onFoot, relics, stowed } = needs;
    this.needs = needs;
    const clock = new Clock();
    const goods = this.goods = new Goods(clock, hear);
    this.seen = new GoodsSeen({ engine, band, look, goods, groundAt: (at) => groundUnderfoot(plan, at) });
    this.walkHome = new WalkHome(onFoot({ goods, clock, buyers, windowOf: (lootId) => relics().windowOf(lootId), keepsAt: (id) => stowed().placeOf(id) }));
  }

  /** They set off with it: how it is carried and thrown down is made ready before anybody sees it. */
  begin(): void {
    this.seen.makeReady();
    this.handOver();
  }

  /** All of it is where it belongs at once, and nobody is on their way with it. */
  end(): void {
    this.walkHome.end();
    this.goods.clear();
  }

  /** Everybody has what they bring home with them until they let go of it, and a relic, or what somebody here was given, is in its place from then on. */
  handOver(): void {
    const { needs: { look, figures }, goods, walkHome: { bringer, relicOut } } = this;
    const [relics, shovels] = [this.needs.relics(), this.needs.shovels()];
    const model = bringer && look.relicModel(bringer.lootId);
    figures.load(new Map([...this.seen.burdens, ...(bringer && model ? [[bringer.bearerId, { inArms: { model, isShown: true }, pack: null }] as const] : [])]));
    relics.keepOut(relicOut);
    this.needs.stowed().keepOut(goods.isPrizeOut ? goods.haul?.client?.villagerId ?? null : null);
    shovels.bear(bringer && shovelFor(relics.windowOf(bringer.lootId)) ? relics.buildingOf(bringer.lootId) : null);
  }
}
