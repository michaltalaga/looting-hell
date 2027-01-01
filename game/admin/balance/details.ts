import { percent, signed, tenths, whole } from "../../balance/report/words.ts";
import type { Gold } from "../../balance/play/job.ts";
import type { Homecoming } from "../../balance/studies/campaigns.ts";
import type { MissionStudy } from "../../balance/studies/missions.ts";
import { h } from "../editor/view/dom.ts";

/** What comes of each mission, for whoever wants to know why. */
export function missionTable(missions: readonly MissionStudy[]): HTMLElement {
  const head = ["Mission", "Fighters to win half", "9 in 10", "Picked", "Won", "Go", "Fall", "Die", "Brings"];
  const rows = missions.map(({ name, takes, chosen, went }) => [name, tenths(takes.even), tenths(takes.surely), percent(chosen), ...(went ? [percent(went.won), tenths(went.teamSize), tenths(went.fell), went.died.toFixed(2), signed(went.left)] : ["", "", "", "", ""])]);
  return numbers(head, rows, "Brings: gold left of it on average, once wages, healing and the dead are paid for.");
}

/** How the bands stand each time they come home, the chart's numbers among them. */
export function homecomingTable(homes: readonly Homecoming[]): HTMLElement {
  const head = ["Missions gone on", "Still going", "Gold, poorest tenth", "Middle", "Richest tenth", "Fighters", "Hurt"];
  return numbers(head, homes.map(({ mission, going, funds, fighters, hurt }) => [whole(mission), percent(going), whole(funds.poor), whole(funds.middle), whole(funds.rich), tenths(fighters), tenths(hurt)]));
}

/** A table of numbers, each line of it about what its first word names. */
export function numbers(head: readonly string[], rows: readonly (readonly string[])[], note = ""): HTMLElement {
  const line = ([first = "", ...others]: readonly string[]) => h("tr", {}, h("th", { attrs: { scope: "row" } }, first), ...others.map((word) => h("td", {}, word)));
  const table = h("table", { className: "numbers" }, h("thead", {}, h("tr", {}, ...head.map((word) => h("th", { attrs: { scope: "col" } }, word)))), h("tbody", {}, ...rows.map(line)));
  return h("div", { className: "scrolls" }, table, note !== "" && h("p", { className: "note" }, note));
}

/** What the usual names of gold gained and spent mean. One the campaign got later goes by its own name. */
const NAMES: Readonly<Record<string, string>> = { prize: "Prizes", loot: "Loot", underdog: "Bonus for the weaker", salvage: "Buildings sold", heal: "Healing", hire: "Hiring", upkeep: "Keep of buildings", wages: "Wages", raise: "Building" };

/** Where the gold of a mission comes from and goes to, what is spent at home before it too: gained to the right, spent to the left. */
export function goldFlows(gold: Gold): HTMLElement {
  const flows = Object.entries(gold).filter(([, amount]) => Math.abs(amount) >= 0.5).toSorted(([, one], [, other]) => other - one);
  const most = Math.max(1, ...flows.map(([, amount]) => Math.abs(amount)));
  return h(
    "div",
    { className: "flows" },
    ...flows.map(([kind, amount]) => h("div", { className: "flow" }, h("span", { className: "name" }, NAMES[kind] ?? kind), h("div", { className: "bar-place" }, h("i", { className: amount < 0 ? "spent" : "gained", attrs: { style: `width: ${((Math.abs(amount) / most) * 50).toFixed(1)}%` } })), h("span", { className: "amount" }, signed(amount)))),
    h("p", { className: "note" }, "Gold on average for each mission."),
  );
}
