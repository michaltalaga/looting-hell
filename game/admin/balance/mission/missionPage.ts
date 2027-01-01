import type { MissionOrder, OneMissionStudy } from "../../../balance/studies/oneMission.ts";
import type { Theme } from "../../../src/domain/model/theme.ts";
import type { WarbandType } from "../../../src/domain/model/warband.ts";
import type { OpenSections } from "../../editor/openSections.ts";
import { button, h } from "../../editor/view/dom.ts";
import type { PageLink } from "../../editor/view/pageLinks.ts";
import { pageLinks } from "../../editor/view/pageLinks.ts";
import { PlayBar } from "../playBar.ts";
import { WarbandChoice } from "../warbandChoice.ts";
import type { KeptTryOut } from "./keptTryOut.ts";
import { MissionChoice } from "./missionChoice.ts";
import type { MissionGroup } from "./missionGroups.ts";
import { missionGroups } from "./missionGroups.ts";
import { outcome, teamInWords } from "./outcome.ts";
import type { PortraitOf } from "./pictured.ts";
import { TeamChoice } from "./teamChoice.ts";
import type { TryOut } from "./tryOut.ts";
import { everybodyIn, startingTeam } from "./tryOut.ts";

/** The dice are the same every time, so that only what was changed makes a difference. */
const SEED = 1;

export interface MissionPageSetup {
  readonly title: string;
  readonly links: readonly PageLink[];
  readonly theme: Pick<Theme, "warbandTypes" | "opening" | "missions" | "hell" | "foes">;
  /** The experience that each level begins at, the first at none. */
  readonly levels: readonly number[];
  /** How many times one may have it fought, the usual first. */
  readonly times: readonly number[];
  readonly portraitOf: PortraitOf;
  readonly sections: OpenSections;
  readonly kept: KeptTryOut;
  readonly study: (order: MissionOrder, onPlayed: (done: number) => void) => Promise<OneMissionStudy>;
  /** Has whoever plays drop everything: what was under way never comes. */
  readonly stop: () => void;
}

/** What came of the last try, and of the one before it where that was the same mission. */
interface Shown {
  readonly study: OneMissionStudy;
  readonly before: OneMissionStudy | null;
}

/** The page where somebody picks a mission and who goes on it, has it fought by the hundred, and sees how it went. */
export class MissionPage {
  private readonly setup: MissionPageSetup;
  private readonly groups: ReadonlyMap<string, readonly MissionGroup[]>;
  private readonly warbands: WarbandChoice;
  private readonly missions: MissionChoice;
  private readonly team: TeamChoice;
  private readonly bar: PlayBar;
  private readonly level = h("select", { attrs: { "aria-label": "Level of all of them" }, on: { change: () => this.change({ level: Number(this.level.value) }) } });
  private readonly times = h("select", { attrs: { "aria-label": "How many times" }, on: { change: () => this.change({ times: Number(this.times.value) }) } });
  private readonly going = h("span", { className: "going" });
  private readonly choices = h("div", { className: "mission-choices" });
  private readonly result = h("div", { className: "mission-outcome" });
  private tryOut: TryOut;
  private shown: Shown | null = null;

  constructor(setup: MissionPageSetup) {
    const { theme, portraitOf, levels, times } = setup;
    this.setup = setup;
    this.groups = new Map(theme.warbandTypes.map(({ id }) => [id, missionGroups(theme, id)]));
    this.warbands = new WarbandChoice(theme.warbandTypes, ({ id }) => this.change({ warbandId: id, team: startingTeam(this.warbandOf(id)) }));
    this.missions = new MissionChoice(theme.foes, portraitOf, (missionId) => this.change({ missionId }));
    this.team = new TeamChoice(portraitOf, (team) => this.change({ team }));
    this.bar = new PlayBar({ counts: "Battles fought", start: () => void this.play(), stop: setup.stop, onChange: () => this.draw() });
    this.level.append(...levels.map((_, at) => h("option", { attrs: { value: String(at + 1) } }, `Level ${at + 1}`)));
    this.times.append(...times.map((count) => h("option", { attrs: { value: String(count) } }, `${count.toLocaleString("en")} times`)));
    this.tryOut = this.fitting(setup.kept.load());
  }

  mount(root: HTMLElement): void {
    const bar = h("header", { className: "bar" }, h("h1", {}, this.setup.title), ...pageLinks(this.setup.links));
    const controls = h("div", { className: "controls" }, this.warbands.element, this.times, ...this.bar.buttons, ...this.bar.told);
    const startAnew = button("Starting band", () => this.change({ team: startingTeam(this.warbandOf(this.tryOut.warbandId)) }));
    this.choices.replaceChildren(
      h("section", { className: "panel", attrs: { "aria-label": "Mission" } }, h("h2", {}, "Where to"), this.missions.element),
      h("section", { className: "panel", attrs: { "aria-label": "Team" } }, h("h2", {}, "Who goes", this.going), this.team.element, h("div", { className: "team-foot" }, this.level, startAnew)),
    );
    root.replaceChildren(bar, h("main", { className: "balance" }, controls, h("div", { className: "one-mission" }, this.choices, this.result)));
    this.draw();
  }

  /** Has the mission fought by the team as often as asked for. */
  play(): Promise<void> {
    const { warbandId, missionId, team, level, times } = this.tryOut;
    const order: MissionOrder = { warbandId, missionId, team: everybodyIn(team, this.warbandOf(warbandId)), experience: this.setup.levels[level - 1] ?? 0, times, seed: SEED };
    return this.bar.play("Fighting…", (tell) => this.setup.study(order, (done) => tell(`${done} of ${times}`, done / times)), (study) => {
      const last = this.shown?.study ?? null;
      this.shown = { study, before: last?.order.missionId === missionId && last.order.warbandId === warbandId ? last : null };
      return "";
    });
  }

  private change(changed: Partial<TryOut>): void {
    this.tryOut = this.fitting({ ...this.tryOut, ...changed });
    this.setup.kept.save(this.tryOut);
    this.draw();
  }

  /** What is to be tried, with the usual in place of whatever isn't said, or isn't there any more. */
  private fitting({ warbandId, missionId, team, level = 1, times }: Partial<TryOut>): TryOut {
    const { theme, levels, times: offered } = this.setup;
    const warband = theme.warbandTypes.find(({ id }) => id === warbandId) ?? theme.warbandTypes[0];
    const missions = (this.groups.get(warband?.id ?? "") ?? []).flatMap((group) => group.missions);
    const mission = missions.find(({ id }) => id === missionId) ?? missions[0];
    if (!warband || !mission) throw new Error("There is no warband, or no mission for it to go on");
    return {
      warbandId: warband.id,
      missionId: mission.id,
      team: team ?? startingTeam(warband),
      level: Math.min(level, levels.length),
      times: offered.find((count) => count === times) ?? offered[0] ?? 1,
    };
  }

  private warbandOf(warbandId: string): WarbandType {
    return this.setup.theme.warbandTypes.find(({ id }) => id === warbandId) as WarbandType;
  }

  private draw(): void {
    const { warbandId, missionId, team, level, times } = this.tryOut;
    const { isPlaying } = this.bar;
    const warband = this.warbandOf(warbandId);
    const count = everybodyIn(team, warband).length;
    this.warbands.draw(warband, !isPlaying);
    this.missions.draw(this.groups.get(warbandId) ?? [], missionId);
    this.team.draw(warband, team);
    this.level.value = String(level);
    this.times.value = String(times);
    this.times.disabled = isPlaying;
    this.going.textContent = count === 0 ? "nobody yet" : `${count} of them`;
    this.bar.draw("Fight", count > 0);
    this.choices.inert = isPlaying;
    this.result.inert = isPlaying;
    this.result.replaceChildren(...this.results());
  }

  private results(): readonly HTMLElement[] {
    if (!this.shown) return [h("p", { className: "panel nothing-yet" }, "Nothing fought yet. Pick a mission and who goes on it: the computer fights it for both sides by the game’s own rules, again and again with other dice. It changes nothing in the game.")];
    const { study, before } = this.shown;
    const { order } = study;
    const warband = this.warbandOf(order.warbandId);
    const nameOf = (typeId: string) => warband.recruits.find(({ id }) => id === typeId)?.name ?? typeId;
    const mission = this.groups.get(order.warbandId)?.flatMap(({ missions }) => missions).find(({ id }) => id === order.missionId);
    const level = this.setup.levels.indexOf(order.experience) + 1;
    return [
      h("header", { className: "what-was-tried" }, h("h2", {}, mission?.name), h("p", { className: "note" }, `${teamInWords(study, nameOf)}; level ${level}, ${order.times.toLocaleString("en")} times`)),
      ...outcome(study, before, nameOf, this.setup.sections),
    ];
  }
}
