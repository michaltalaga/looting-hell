import { USUAL } from "../../balance/player/styles.ts";
import type { BandStudy, OnStudied, StudyOrder } from "../../balance/studies/studyBand.ts";
import type { WarbandType } from "../../src/domain/model/warband.ts";
import type { OpenSections } from "../editor/openSections.ts";
import { button, h } from "../editor/view/dom.ts";
import type { PageLink } from "../editor/view/pageLinks.ts";
import { pageLinks } from "../editor/view/pageLinks.ts";
import { tabbed } from "../editor/view/tabs.ts";
import { goldFlows, homecomingTable, missionTable } from "./details.ts";
import { fighterRows, FOR_A_MISSION, TO_HIRE } from "./fighterRows.ts";
import { goldChart } from "./goldChart.ts";
import type { Tell } from "./playBar.ts";
import { PlayBar } from "./playBar.ts";
import { TriedPrices } from "./prices.ts";
import type { HowLong } from "./settings.ts";
import { verdictTiles } from "./verdicts.ts";
import { WarbandChoice } from "./warbandChoice.ts";

/** The dice are the same every time, so that only what was changed makes a difference. */
const SEED = 1;

export interface BalanceSetup {
  readonly title: string;
  readonly links: readonly PageLink[];
  readonly warbands: readonly WarbandType[];
  readonly sections: OpenSections;
  /** How long one may choose to look, the usual first. */
  readonly howLong: readonly HowLong[];
  /** Finds out how a warband does. Once `stop` is called, what was under way never comes. */
  readonly study: (order: StudyOrder, onStudied: OnStudied) => Promise<BandStudy>;
  readonly stop: () => void;
}

/** What was found out about a warband, looking for so long: with the prices as they are, and with those tried last. */
interface Found {
  readonly howLong: HowLong;
  readonly asItIs: BandStudy;
  readonly tried: BandStudy | null;
}

/** The page that plays campaigns and shows how the economy does: who goes broke, who gets too rich, which fighters are worth their price. */
export class BalancePage {
  private readonly setup: BalanceSetup;
  private readonly content = h("div", { className: "found" });
  private readonly choice: WarbandChoice;
  private readonly bar: PlayBar;
  private readonly putBack = button("Back to the real prices", () => this.forget());
  private readonly length = h("select", { attrs: { "aria-label": "How many campaigns" } });
  private readonly prices = new Map<string, TriedPrices>();
  private readonly found = new Map<string, Found>();
  private warband: WarbandType;

  constructor(setup: BalanceSetup) {
    const [first] = setup.warbands;
    if (!first) throw new Error("There is no warband to play with");
    this.setup = setup;
    this.warband = first;
    this.choice = new WarbandChoice(setup.warbands, (warband) => this.choose(warband));
    this.bar = new PlayBar({ counts: "Campaigns played", start: () => void this.play(), stop: setup.stop, onChange: () => this.draw() });
    this.length.append(...setup.howLong.map(({ id, label }) => h("option", { attrs: { value: id } }, label)));
  }

  mount(root: HTMLElement): void {
    const bar = h("header", { className: "bar" }, h("h1", {}, this.setup.title), ...pageLinks(this.setup.links));
    const controls = h("div", { className: "controls" }, this.choice.element, this.length, ...this.bar.buttons, this.putBack, ...this.bar.told);
    root.replaceChildren(bar, h("main", { className: "balance" }, controls, this.content));
    this.draw();
  }

  /** Plays campaigns with the prices tried, and first with the real ones where that wasn't done yet, to set them beside. */
  play(): Promise<void> {
    const { warband, setup } = this;
    const changes = this.triedOf(warband).changes();
    const howLong = setup.howLong.find(({ id }) => id === this.length.value) as HowLong;
    const { order } = howLong;
    const before = this.found.get(warband.id);
    const studyWith = (tried: StudyOrder["changes"], tell: Tell, said: string) => setup.study({ ...order, warbandId: warband.id, changes: tried, styleIds: [USUAL.id], without: [], seed: SEED }, (done, all) => tell(said, done / all));
    return this.bar.play("Playing…", async (tell): Promise<Found> => {
      const both = changes.length > 0;
      const asItIs = both && before?.howLong === howLong ? before.asItIs : await studyWith([], tell, both ? "With the real prices…" : "Playing…");
      return { howLong, asItIs, tried: both ? await studyWith(changes, tell, "With yours…") : null };
    }, (found) => {
      this.found.set(warband.id, found);
      return `${order.campaigns} campaigns of ${order.missions} missions each`;
    });
  }

  private forget(): void {
    this.triedOf(this.warband).forget();
    this.draw();
  }

  private triedOf({ id }: WarbandType): TriedPrices {
    const prices = this.prices.get(id) ?? new TriedPrices();
    this.prices.set(id, prices);
    return prices;
  }

  private draw(): void {
    const { warband } = this;
    const { isPlaying } = this.bar;
    const isTrying = this.triedOf(warband).changes().length > 0;
    this.choice.draw(warband, !isPlaying);
    this.bar.draw(isTrying ? "Try these prices" : "Play campaigns");
    this.length.disabled = isPlaying;
    this.putBack.hidden = isPlaying || !isTrying;
    this.content.replaceChildren(...this.panels());
    this.content.inert = isPlaying;
  }

  private choose(warband: WarbandType): void {
    this.warband = warband;
    this.bar.clear();
    this.draw();
  }

  private panels(): readonly HTMLElement[] {
    const { warband, setup } = this;
    const found = this.found.get(warband.id) ?? null;
    const shown = found?.tried ?? found?.asItIs ?? null;
    const [campaign, before] = [shown?.campaigns[0], found?.tried ? found.asItIs.campaigns[0] ?? null : null];
    const prices = [TO_HIRE, FOR_A_MISSION].map((kind) => ({ label: kind.name, badge: null, content: [fighterRows(kind, warband, shown?.fighters ?? null, this.triedOf(warband), () => this.draw())] }));
    const fighters = h("section", { className: "panel fighters", attrs: { "aria-label": "Fighters" } }, h("h2", {}, "What fighters cost and are worth"), tabbed("balance/prices", setup.sections, prices).element);
    if (!shown || !campaign) return [h("p", { className: "panel nothing-yet" }, "Nothing played yet. Campaigns are played on this computer by the game’s own rules, by somebody who plays sensibly. Any price can be tried otherwise first: it changes nothing in the game."), fighters];
    const why = tabbed("balance/why", setup.sections, [
      { label: "Gold", badge: null, content: [goldChart(campaign, before)] },
      { label: "Missions", badge: null, content: [missionTable(shown.missions)] },
      { label: "Where the gold goes", badge: null, content: [goldFlows(campaign.gold)] },
      { label: "In numbers", badge: null, content: [homecomingTable(campaign.homecomings)] },
    ]);
    return [verdictTiles(campaign, before), h("section", { className: "panel why", attrs: { "aria-label": "Why" } }, why.element), fighters];
  }
}
