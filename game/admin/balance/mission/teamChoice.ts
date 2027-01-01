import type { RecruitType, WarbandType } from "../../../src/domain/model/warband.ts";
import { button, h } from "../../editor/view/dom.ts";
import type { PortraitOf } from "./pictured.ts";
import { pictured } from "./pictured.ts";
import type { TryOut } from "./tryOut.ts";
import { mostOf, teamWith } from "./tryOut.ts";

/** One type of fighter, and how many of them go. */
interface Row {
  readonly recruit: RecruitType;
  readonly element: HTMLElement;
  readonly count: HTMLElement;
  readonly fewer: HTMLButtonElement;
  readonly more: HTMLButtonElement;
}

/** Who of a warband goes: every type of its fighters, with how many of them. */
export class TeamChoice {
  readonly element = h("div", { className: "team-rows" });
  private readonly portraitOf: PortraitOf;
  private readonly onChange: (team: TryOut["team"]) => void;
  private warband: WarbandType | null = null;
  private team: TryOut["team"] = {};
  private rows: readonly Row[] = [];

  constructor(portraitOf: PortraitOf, onChange: (team: TryOut["team"]) => void) {
    this.portraitOf = portraitOf;
    this.onChange = onChange;
  }

  /** Shows how many go. The same warband's buttons stay, so that one can be pressed again and again. */
  draw(warband: WarbandType, team: TryOut["team"]): void {
    this.team = team;
    if (warband !== this.warband) {
      this.warband = warband;
      this.rows = warband.recruits.map((recruit) => this.row(recruit));
      this.element.replaceChildren(...this.rows.map(({ element }) => element));
    }
    for (const { recruit, element, count, fewer, more } of this.rows) {
      const going = team[recruit.id] ?? 0;
      count.textContent = String(going);
      element.classList.toggle("stays", going === 0);
      fewer.disabled = going === 0;
      more.disabled = going >= mostOf(recruit);
    }
  }

  private row(recruit: RecruitType): Row {
    const { name, hireable } = recruit;
    const step = (sign: string, label: string, by: number) => button(sign, () => this.onChange(teamWith(this.team, recruit, by)), { attrs: { "aria-label": label } });
    const [fewer, more] = [step("−", `One ${name} fewer`, -1), step("+", `One ${name} more`, 1)];
    const count = h("output", { attrs: { "aria-label": `${name} going` } });
    const element = h("div", { className: "team-row", tip: hireable ? "" : "There is only one of them." }, pictured(recruit, this.portraitOf), h("span", { className: "name" }, name), fewer, count, more);
    return { recruit, element, count, fewer, more };
  }
}
