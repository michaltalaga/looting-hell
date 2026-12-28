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
import { TriedPrices } from "./prices.ts";
import type { HowLong } from "./settings.ts";
import { verdictTiles } from "./verdicts.ts";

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
  private readonly status = h("p", { className: "run-status", attrs: { role: "status" } });
  private readonly progress = h("progress", { attrs: { max: "1", "aria-label": "Campaigns played" } });
  private readonly choices = h("div", { className: "warbands", attrs: { role: "group", "aria-label": "Warband" } });
  private readonly run = button("Play campaigns", () => void this.play(), { className: "primary" });
  private readonly halt = button("Stop", () => this.stop());
  private readonly putBack = button("Back to the real prices", () => this.forget());
  private readonly length = h("select", { attrs: { "aria-label": "How many campaigns" } });
  private readonly prices = new Map<string, TriedPrices>();
  private readonly found = new Map<string, Found>();
  private warband: WarbandType;
  /** Counts the runs, so that one stopped meanwhile is told from the one under way; null while nobody plays. */
  private running: number | null = null;
  private runs = 0;

  constructor(setup: BalanceSetup) {
    const [first] = setup.warbands;
    if (!first) throw new Error("There is no warband to play with");
    this.setup = setup;
    this.warband = first;
    this.length.append(...setup.howLong.map(({ id, label }) => h("option", { attrs: { value: id } }, label)));
  }

  mount(root: HTMLElement): void {
    const bar = h("header", { className: "bar" }, h("h1", {}, this.setup.title), ...pageLinks(this.setup.links));
    const controls = h("div", { className: "controls" }, this.choices, this.length, this.run, this.halt, this.putBack, this.progress, this.status);
    root.replaceChildren(bar, h("main", { className: "balance" }, controls, this.content));
    this.draw();
  }

  /** Plays campaigns with the prices tried, and first with the real ones where that wasn't done yet, to set them beside. */
  async play(): Promise<void> {
    const { warband } = this;
    const running = (this.runs += 1);
    this.running = running;
    const changes = this.triedOf(warband).changes();
    const howLong = this.setup.howLong.find(({ id }) => id === this.length.value) as HowLong;
    const { order } = howLong;
    const before = this.found.get(warband.id);
    const orderWith = (tried: StudyOrder["changes"]): StudyOrder => ({ ...order, warbandId: warband.id, changes: tried, styleIds: [USUAL.id], without: [], seed: SEED });
    this.tell("Playing…", 0);
    this.draw();
    try {
      const both = changes.length > 0;
      const asItIs = both && before?.howLong === howLong ? before.asItIs : await this.setup.study(orderWith([]), (done, all) => this.running === running && this.tell(both ? "With the real prices…" : "Playing…", done / all));
      const tried = both ? await this.setup.study(orderWith(changes), (done, all) => this.running === running && this.tell("With yours…", done / all)) : null;
      if (this.running !== running) return;
      this.found.set(warband.id, { howLong, asItIs, tried });
      this.finish(`${order.campaigns} campaigns of ${order.missions} missions each`);
    } catch (error) {
      if (this.running === running) this.finish(`It broke down: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private stop(): void {
    this.setup.stop();
    this.finish("Stopped");
  }

  private finish(said: string): void {
    this.running = null;
    this.tell(said, 1);
    this.draw();
  }

  private tell(said: string, share: number): void {
    this.status.textContent = said;
    this.progress.value = share;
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
    const { warband, setup } = this;
    const isPlaying = this.running !== null;
    const tried = this.triedOf(warband);
    this.choices.replaceChildren(...setup.warbands.map((one) => {
      const choose = button(one.name, () => this.choose(one), { attrs: { "aria-pressed": String(one === warband) } });
      choose.disabled = isPlaying;
      return choose;
    }));
    this.run.hidden = isPlaying;
    this.halt.hidden = !isPlaying;
    this.progress.hidden = !isPlaying;
    this.length.disabled = isPlaying;
    this.putBack.hidden = isPlaying || tried.changes().length === 0;
    this.run.textContent = tried.changes().length > 0 ? "Try these prices" : "Play campaigns";
    this.content.replaceChildren(...this.panels());
    this.content.inert = isPlaying;
  }

  private choose(warband: WarbandType): void {
    this.warband = warband;
    this.tell("", 0);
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
