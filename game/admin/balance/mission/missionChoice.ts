import type { FoeType } from "../../../src/domain/model/foe.ts";
import type { MissionDefinition } from "../../../src/domain/model/mission.ts";
import { guardKinds } from "../../../src/domain/model/mission.ts";
import { h } from "../../editor/view/dom.ts";
import type { MissionGroup } from "./missionGroups.ts";
import type { PortraitOf } from "./pictured.ts";
import { pictured } from "./pictured.ts";

/** The missions to choose from, each with who guards it, in a list that scrolls by itself. */
export class MissionChoice {
  readonly element = h("div", { className: "mission-groups" });
  private readonly foes: ReadonlyMap<string, FoeType>;
  private readonly portraitOf: PortraitOf;
  private readonly onChoose: (missionId: string) => void;
  private groups: readonly MissionGroup[] = [];
  private lines: ReadonlyMap<string, HTMLElement> = new Map();

  constructor(foes: readonly FoeType[], portraitOf: PortraitOf, onChoose: (missionId: string) => void) {
    this.foes = new Map(foes.map((foe) => [foe.id, foe]));
    this.portraitOf = portraitOf;
    this.onChoose = onChoose;
  }

  /** Shows these missions, and which of them is chosen. The same ones aren't drawn anew, so that the list stays where it was scrolled to. */
  draw(groups: readonly MissionGroup[], chosenId: string): void {
    const isNew = groups !== this.groups;
    if (isNew) {
      this.groups = groups;
      this.lines = new Map(groups.flatMap(({ missions }) => missions.map((mission) => [mission.id, this.line(mission)])));
      this.element.replaceChildren(...groups.map(({ name, missions }) => h("section", { attrs: { "aria-label": name } }, h("h3", {}, name), ...missions.map(({ id }) => this.lines.get(id)))));
    }
    for (const [id, line] of this.lines) line.setAttribute("aria-pressed", String(id === chosenId));
    if (isNew) this.lines.get(chosenId)?.scrollIntoView?.({ block: "nearest" });
  }

  private line({ id, name, description, guards }: MissionDefinition): HTMLElement {
    const kinds = guardKinds(guards).flatMap(({ foe, count }) => {
      const kind = this.foes.get(foe);
      return kind ? [{ kind, count }] : [];
    });
    return h(
      "button",
      { className: "mission-line", attrs: { type: "button" }, tip: description, on: { click: () => this.onChoose(id) } },
      h("span", { className: "name" }, name),
      h("span", { className: "guards", attrs: { role: "img", "aria-label": `Guards: ${kinds.map(({ kind, count }) => `${count} × ${kind.name}`).join(", ")}` } }, ...kinds.map(({ kind, count }) => h("span", { className: "guard" }, pictured(kind, this.portraitOf), String(count)))),
    );
  }
}
