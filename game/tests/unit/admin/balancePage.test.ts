// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BalancePage } from "../../../admin/balance/balancePage.ts";
import { HOW_LONG, howLong } from "../../../admin/balance/settings.ts";
import type { BandStudy, OnStudied, StudyOrder } from "../../../balance/studies/studyBand.ts";
import { studyBand } from "../../../balance/studies/studyBand.ts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { quickCrew, quickWorld } from "../balance/quickWorld.ts";

const FEW = howLong(new URLSearchParams("fights=60&campaigns=3&missions=6"));
const [MOB, COMPANY] = LOOTING_HELL.warbandTypes as [(typeof LOOTING_HELL.warbandTypes)[number], (typeof LOOTING_HELL.warbandTypes)[number]];

let root: HTMLElement;
let page: BalancePage;
const study = vi.fn<(order: StudyOrder, onStudied: OnStudied) => Promise<BandStudy>>();
const stop = vi.fn();

beforeEach(() => {
  root = document.createElement("div");
  document.body.replaceChildren(root);
  study.mockReset().mockImplementation((order, onStudied) => studyBand(quickCrew, quickWorld, order, onStudied));
  stop.mockReset();
  const open = new Map<string, boolean>();
  page = new BalancePage({ title: "Balance", links: [{ label: "Editor", href: "." }], warbands: LOOTING_HELL.warbandTypes, sections: { isOpen: (key, usually) => open.get(key) ?? usually, setOpen: (key, isOpen) => void open.set(key, isOpen) }, howLong: FEW, study, stop });
  page.mount(root);
});

const buttonOf = (label: string) => [...root.querySelectorAll("button")].find((one) => one.textContent === label && !one.hidden);
const press = (label: string) => buttonOf(label)?.click();
const status = () => root.querySelector(".run-status")?.textContent;
const found = (label: string) => root.querySelector(`[aria-label="${label}"]`)?.textContent ?? "";
const priceField = (label: string) => root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
const type = (label: string, value: string) => {
  const field = priceField(label);
  field.value = value;
  field.dispatchEvent(new Event("change"));
};
const changesOf = (call: number) => study.mock.calls[call]?.[0].changes;

describe("the balance page", () => {
  it("shows every fighter's price before anything is played, those hired for gold and those paid", () => {
    const hired = MOB.recruits.filter(({ hireable }) => hireable);
    expect(hired.map(({ name }) => priceField(`${name}, to hire`).value)).toEqual(hired.map(({ cost }) => String(cost)));
    expect(root.textContent).toContain("Nothing played yet");
    press(COMPANY.name);
    expect(priceField(`${MOB.recruits.at(-1)?.name}, to hire`)).toBeNull();
    expect(root.querySelectorAll("[data-fighter]").length).toBeGreaterThan(0);
  });

  it("plays campaigns of the warband chosen and shows what came of them", async () => {
    press(COMPANY.name);
    await page.play();
    expect(study.mock.calls.map(([{ warbandId, changes, campaigns, missions }]) => ({ warbandId, changes, campaigns, missions }))).toEqual([{ warbandId: COMPANY.id, changes: [], campaigns: 3, missions: 6 }]);
    expect(found("Bands that go broke")).toMatch(/\d%/);
    const { context, dice } = quickWorld([]);
    for (const { name } of context(dice(1)).missions.everyMissionFor(COMPANY.id)) expect(found("Missions")).toContain(name);
    expect(found("Where the gold goes")).toContain("Wages");
    const words = [...root.querySelectorAll(".worth")].map(({ textContent }) => textContent);
    expect(words.length).toBeGreaterThan(0);
    for (const word of words) expect(["cheap", "fair", "dear"]).toContain(word);
    press(MOB.name);
    expect(root.textContent).toContain("Nothing played yet");
  });

  it("tries other prices beside the real ones, and plays those only once", async () => {
    type("Brute, to hire", "400");
    // A price put back by hand is nothing to try.
    type("Rioter, to hire", "1");
    type("Rioter, to hire", "65");
    press("Try these prices");
    await expect.poll(status).toMatch(/^3 campaigns/);
    expect([changesOf(0), changesOf(1)]).toEqual([[], [{ of: [MOB.id, "brute"], field: ["cost"], to: 400, isTimes: false }]]);
    expect(found("Fighters")).toContain("dear");
    expect(root.querySelector(".line-before")).not.toBeNull();

    // Of a price typed in since, nothing is known yet.
    type("Brute, to hire", "20");
    expect(root.querySelector('[aria-label="To hire"] [data-fighter="Brute"] .worth')).toBeNull();
    press("Try these prices");
    await expect.poll(status).toMatch(/^3 campaigns/);
    expect([study.mock.calls.length, changesOf(2)]).toEqual([3, [{ of: [MOB.id, "brute"], field: ["cost"], to: 20, isTimes: false }]]);
    press("Back to the real prices");
    expect(priceField("Brute, to hire").value).toBe("100");
    expect(buttonOf("Back to the real prices")).toBeUndefined();
  });

  it("tells of the mission pointed at", async () => {
    await page.play();
    const chart = root.querySelector("svg")!;
    chart.getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 280 }) as DOMRect;
    const told = () => root.querySelector(".told")?.textContent;
    chart.dispatchEvent(new MouseEvent("pointermove", { clientX: 0 }));
    expect(told()).toMatch(/^After 0 missions/);
    chart.dispatchEvent(new MouseEvent("pointermove", { clientX: 640 }));
    expect(told()).toMatch(/^After 5 missions/);
    chart.dispatchEvent(new MouseEvent("pointerleave"));
    expect(root.querySelector(".cross")?.getAttribute("visibility")).toBe("hidden");
  });

  it("stops when told to, whatever still comes of it, and can be started again", async () => {
    let tell: OnStudied = () => undefined;
    let end: (found: BandStudy) => void = () => undefined;
    study.mockImplementationOnce((_, onStudied) => new Promise((resolve) => ([tell, end] = [onStudied, resolve])));
    const playing = page.play();
    tell(1, 4);
    expect(root.querySelector("progress")?.value).toBe(0.25);
    expect(buttonOf("Play campaigns")).toBeUndefined();
    press("Stop");
    expect(stop).toHaveBeenCalledOnce();
    end(await studyBand(quickCrew, quickWorld, { ...FEW[0]!.order, warbandId: MOB.id, changes: [], styleIds: ["usual"], without: [], seed: 1 }));
    tell(4, 4);
    await playing;
    expect([status(), root.textContent?.includes("Nothing played yet")]).toEqual(["Stopped", true]);
    await page.play();
    expect(found("Missions won")).toMatch(/\d%/);
  });

  it("says so when a campaign can't be played", async () => {
    study.mockRejectedValueOnce(new Error("the bridge is out"));
    await page.play();
    expect(status()).toContain("the bridge is out");
    expect(buttonOf("Play campaigns")).toBeDefined();
  });

  it("offers the usual lengths, unless its address asks for another", () => {
    expect(howLong(new URLSearchParams("fights=10"))).toBe(HOW_LONG);
    expect(FEW.map(({ order }) => order)).toEqual([{ fights: 60, campaigns: 3, missions: 6 }]);
  });
});
