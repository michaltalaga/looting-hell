// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Intent } from "../../../src/application/view/intent";
import { strategicViewModel } from "../../../src/application/view/strategicViewModel";
import type { StrategicViewModel } from "../../../src/application/view/viewModel";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { DomStrategicView } from "../../../src/presentation/dom/domStrategicView";
import { context, fighterNamed, mustered, newCampaign, report, run, updateFighter, withFunds, withLevels } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const matriarch = fighterNamed(camp, "Mother Geertruy");

function modelOf(state: CampaignState, status: { notice?: string; busy?: boolean } = {}): StrategicViewModel {
  return strategicViewModel(state, ctx, { notice: status.notice ?? null, busy: status.busy ?? false });
}

let root: HTMLElement;
let view: DomStrategicView;
let intents: Intent[];

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  view = new DomStrategicView(root);
  intents = [];
  view.onIntent((intent) => intents.push(intent));
});

afterEach(() => root.remove());

const testId = (id: string) => {
  const found = root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const button = (text: string) => {
  const found = [...root.querySelectorAll("button")].find((b) => b.textContent?.includes(text));
  if (!found) throw new Error(`No button "${text}"`);
  return found;
};

describe("DOM strategic view: camp", () => {
  it("draws the header, roster, buildings and ledger", () => {
    view.render(modelOf(withLevels(camp, { "gaping-jaw": 1, "cauldron-forge": 1, reliquary: 1 })));
    expect(testId("funds").textContent).toContain("120 gold");
    expect(testId("camp-screen").querySelectorAll("[data-fighter]")).toHaveLength(6);
    expect(root.querySelector('[data-improvement="gaping-jaw"] .pip-on')).not.toBeNull();
    expect(root.querySelector('[data-improvement="reliquary"] .next.warn')?.textContent).toBe("Needs Cauldron Forge, level 2.");
    expect(testId("ledger-total").textContent).toBe("120");
    expect(root.querySelector('[aria-current="step"]')?.textContent).toBe("Camp");
    expect(root.querySelector(".app")?.getAttribute("aria-busy")).toBe("false");
  });

  it("sends an intent for each click", () => {
    view.render(modelOf(camp));
    button("Hire a rioter").click();
    root.querySelector<HTMLButtonElement>('[data-improvement="gaping-jaw"] button')?.click();
    root.querySelector<HTMLButtonElement>(".step-link")?.click();
    button("To the muster").click();
    button("Start a new campaign").click();
    expect(intents).toEqual([
      { type: "hire", recruitId: "rioter" },
      { type: "raise", improvementId: "gaping-jaw" },
      { type: "goTo", phase: "muster" },
      { type: "goTo", phase: "muster" },
      { type: "newCampaign" },
    ]);
  });

  it("disables what cannot be done and says why", () => {
    view.render(modelOf(withLevels(withFunds(camp, 20), { "bell-of-alarms": 2 })));
    const brute = button("Hire a brute");
    expect(brute.disabled).toBe(true);
    expect(brute.title).toBe("Not enough gold: it costs 60 and you have 20.");
    expect(root.querySelector('[data-improvement="bell-of-alarms"]')?.textContent).toContain("Highest level");
    expect(button("Hire a rioter").hasAttribute("title")).toBe(true);
  });

  it("shows healing, badges, the stash and a capacity line", () => {
    const hurt = updateFighter(camp, matriarch.id, {
      condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 },
    });
    const stashed = { ...hurt, warband: { ...hurt.warband, stash: [{ lootId: "gilded-lead-cloak", amount: 1 }] } };
    view.render(modelOf(stashed));
    button("Heal").click();
    expect(intents).toEqual([{ type: "heal", fighterId: matriarch.id }]);
    expect(root.textContent).toContain("Gilded lead cloak");
    expect(root.querySelector(`[data-fighter="${matriarch.id}"] .badge`)?.textContent).toBe("Misses 1 battle");
    const model = modelOf(camp);
    if (model.screen.kind !== "camp") throw new Error("camp expected");
    view.render({ ...model, screen: { ...model.screen, capacityLabel: "1 of 4 tents" } });
    expect(root.textContent).toContain("1 of 4 tents");
  });
});

describe("DOM strategic view: muster", () => {
  it("lists choices and the sealed roster, and sends toggles and the fight", () => {
    const state = mustered(ctx, withLevels(camp, { "cauldron-forge": 3, "bell-of-alarms": 1 }));
    view.render(modelOf(state));
    const roster = testId("battle-roster");
    expect(roster.querySelectorAll("tbody [data-fighter]")).toHaveLength(6);
    expect(roster.querySelector(".green")?.textContent).toBe("5");
    expect(roster.textContent).toContain("Cleaver · Cauldron Forge");
    expect(root.textContent).toContain("Applied from home");
    const checkbox = root.querySelector<HTMLInputElement>(`[data-fighter="${matriarch.id}"] input`);
    expect(checkbox?.checked).toBe(true);
    checkbox?.dispatchEvent(new Event("change"));
    button("Seal the roster").click();
    button("Back to camp").click();
    expect(intents).toEqual([
      { type: "toggleMuster", fighterId: matriarch.id },
      { type: "fight" },
      { type: "goTo", phase: "camp" },
    ]);
  });

  it("marks unfit fighters and shows a busy screen", () => {
    const state = mustered(ctx, updateFighter(camp, matriarch.id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }));
    view.render(modelOf(state, { busy: true }));
    const checkbox = root.querySelector<HTMLInputElement>(`[data-fighter="${matriarch.id}"] input`);
    expect(checkbox?.disabled).toBe(true);
    expect(root.querySelector(`[data-fighter="${matriarch.id}"]`)?.textContent).toContain("Misses 1 battle");
    expect(root.querySelector(".app")?.classList.contains("busy")).toBe(true);
    expect(button("Seal the roster").disabled).toBe(true);
    expect(root.textContent).not.toContain("Applied from home");
  });
});

describe("DOM strategic view: aftermath", () => {
  it("tells the fates and goes back to camp", () => {
    const state = mustered(ctx, camp);
    const battle = report(state, {
      loot: [{ lootId: "mammons-gold", amount: 15 }],
      ownRating: 10,
      rivalRating: 80,
      abilitiesUsed: [{ abilityId: "riot", round: 1 }],
    });
    view.render(modelOf(run(state, { type: "recordBattle", report: battle }, ctx)));
    expect(testId("aftermath-screen").textContent).toContain("Victory");
    expect(testId("fates").querySelectorAll("tbody [data-fighter]")).toHaveLength(6);
    expect(testId("underdog").textContent).toContain("+35 gold");
    expect(testId("aftermath-total").textContent).toBe("50 gold");
    expect(root.textContent).toContain("Riot");
    button("Back to camp").click();
    expect(intents).toEqual([{ type: "enterCamp" }]);
  });

  it("says when nothing was carried off", () => {
    const state = mustered(ctx, camp);
    view.render(modelOf(run(state, { type: "recordBattle", report: report(state) }, ctx)));
    expect(root.textContent).toContain("Nothing was carried off.");
    expect(root.querySelector('[data-testid="underdog"]')).toBeNull();
  });
});

describe("DOM strategic view: behaviour", () => {
  it("shows a notice that can be dismissed", () => {
    view.render(modelOf(camp, { notice: "No free places." }));
    expect(root.querySelector('[role="alert"]')?.textContent).toContain("No free places.");
    button("Dismiss").click();
    expect(intents).toEqual([{ type: "dismissNotice" }]);
  });

  it("puts keyboard focus back on the same action after a redraw", () => {
    view.render(modelOf(camp));
    button("Hire a looter").focus();
    view.render(modelOf(run(camp, { type: "hire", recruitId: "rioter" }, ctx)));
    expect(document.activeElement?.textContent).toContain("Hire a looter");
    expect(root.contains(document.activeElement)).toBe(true);
  });

  it("leaves focus alone when it was elsewhere or its action is gone", () => {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    view.render(modelOf(camp));
    expect(document.activeElement).toBe(outside);
    outside.remove();
    button("Hire a looter").focus();
    view.render(modelOf(mustered(ctx, camp)));
    expect(root.contains(document.activeElement)).toBe(false);
  });

  it("stops sending intents to a listener that left", () => {
    const heard: Intent[] = [];
    const stop = view.onIntent((intent) => heard.push(intent));
    stop();
    view.render(modelOf(camp));
    button("Hire a rioter").click();
    expect(heard).toEqual([]);
    expect(intents).toHaveLength(1);
  });
});

describe("DOM strategic view: UI kit", () => {
  it("dresses its element in the kit of the warband's art theme", async () => {
    const element = document.createElement("div");
    const asked: string[] = [];
    const kits = { kitFor: (theme: string) => (asked.push(theme), Promise.resolve(new Map([["token", { scaling: "whole" as const, width: 9, height: 9, border: 0, ink: null, looks: new Map([["normal", "t.webp"]]) }]]))) };
    const themed = new DomStrategicView(element, kits);
    themed.render({ ...modelOf(camp), artTheme: "mob" });
    await Promise.resolve();
    await Promise.resolve();
    expect(asked).toEqual(["mob"]);
    expect(element.classList.contains("kit-token")).toBe(true);
  });
});
