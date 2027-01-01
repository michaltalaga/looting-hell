// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KeptTryOut } from "../../../admin/balance/mission/keptTryOut.ts";
import { levelStarts } from "../../../admin/balance/mission/levels.ts";
import { MissionPage } from "../../../admin/balance/mission/missionPage.ts";
import { howManyTimes } from "../../../admin/balance/mission/times.ts";
import { MemoryOpenSections } from "../../../admin/editor/openSections.ts";
import type { MissionOrder, OneMissionStudy } from "../../../balance/studies/oneMission.ts";
import { studyOneMission } from "../../../balance/studies/oneMission.ts";
import type { SettingStore } from "../../../src/domain/ports/settingStore";
import { guardCount } from "../../../src/domain/model/mission.ts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { quickCrew, quickWorld } from "../balance/quickWorld.ts";

const [MOB, COMPANY] = LOOTING_HELL.warbandTypes as [(typeof LOOTING_HELL.warbandTypes)[number], (typeof LOOTING_HELL.warbandTypes)[number]];
const [HIRED, OTHER] = MOB.recruits.filter(({ hireable }) => hireable) as [(typeof MOB.recruits)[number], (typeof MOB.recruits)[number]];
const LEADER = MOB.recruits.find(({ leads }) => leads)!;
const RAID = LOOTING_HELL.hell![0]!.districts[0]!.raids[0]!;
const LEVELS = [0, 8, 24];
const STARTING = MOB.startingRoster.map(({ recruitId }) => recruitId);

let root: HTMLElement;
let settings: SettingStore;
const study = vi.fn<(order: MissionOrder, onPlayed: (done: number) => void) => Promise<OneMissionStudy>>();
const stop = vi.fn();

/** Opens the page as somebody who comes back to it does. */
function open(): MissionPage {
  root = document.createElement("div");
  document.body.replaceChildren(root);
  const page = new MissionPage({ title: "Simulate", links: [], theme: LOOTING_HELL, levels: LEVELS, times: [3, 5], portraitOf: ({ id }) => (id === HIRED.id ? "hired.webp" : null), sections: new MemoryOpenSections(), kept: new KeptTryOut(settings), study, stop });
  page.mount(root);
  return page;
}

beforeEach(() => {
  const kept = new Map<string, string>();
  settings = { read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) };
  study.mockReset().mockImplementation((order, onPlayed) => studyOneMission(quickCrew, quickWorld, order, onPlayed));
  stop.mockReset();
});

const buttonOf = (label: string) => [...root.querySelectorAll("button")].find((one) => !one.hidden && (one.getAttribute("aria-label") ?? one.querySelector(".name")?.textContent ?? one.textContent) === label);
const press = (label: string) => buttonOf(label)?.click();
const pick = (label: string, value: string) => {
  const field = root.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
  field.value = value;
  field.dispatchEvent(new Event("change"));
};
const going = (name: string) => root.querySelector(`[aria-label="${name} going"]`)?.textContent;
const found = (label: string) => root.querySelector(`[aria-label="${label}"]`)?.textContent ?? "";
const chosen = () => root.querySelector('.mission-line[aria-pressed="true"] .name')?.textContent;
const orderOf = (call: number) => study.mock.calls[call]?.[0];

describe("the page that simulates a mission", () => {
  it("has the mission picked fought by whoever was picked, and shows what came of it", async () => {
    const page = open();
    expect(root.textContent).toContain("Nothing fought yet");
    press(RAID.name);
    press(`One ${HIRED.name} more`);
    press(`One ${HIRED.name} more`);
    press(`One ${LEADER.name} fewer`);
    pick("Level of all of them", "2");
    pick("How many times", "5");
    await page.play();
    const order = orderOf(0)!;
    expect(order).toMatchObject({ warbandId: MOB.id, missionId: RAID.id, experience: LEVELS[1], times: 5 });
    expect(order.team.toSorted()).toEqual([...STARTING.filter((id) => id !== LEADER.id), HIRED.id, HIRED.id].toSorted());
    expect(found("Won")).toMatch(/\d%/);
    expect(found("Who falls")).toContain(HIRED.name);
    expect(found("Who falls")).not.toContain(LEADER.name);
    expect(root.querySelectorAll("[data-fallen]")).toHaveLength(order.team.length + 1);
    expect(found("Gold")).toContain("Wages");
    expect(root.querySelector(".what-was-tried")?.textContent).toContain(RAID.name);
  });

  it("shows who guards a mission once for each kind, however many groups they come in", () => {
    open();
    const opening = LOOTING_HELL.opening!;
    const guards = [...root.querySelectorAll<HTMLElement>(".mission-line")].find((line) => line.querySelector(".name")?.textContent === opening.name)!.querySelectorAll(".guard");
    const kinds = new Set(opening.guards.groups.map(({ foe }) => foe));
    expect(opening.guards.groups.length).toBeGreaterThan(kinds.size);
    expect(guards).toHaveLength(kinds.size);
    expect([...guards].reduce((total, guard) => total + Number(/\d+$/.exec(guard.textContent ?? "")?.[0]), 0)).toBe(guardCount(opening.guards));
  });

  it("sets a try beside the one before it, as long as it is the same mission", async () => {
    const page = open();
    study.mockImplementation(async (order, onPlayed) => ({ ...(await studyOneMission(quickCrew, quickWorld, order, onPlayed)), fell: order.team.length / 2 }));
    await page.play();
    expect(root.querySelector(".was")).toBeNull();
    press(`One ${HIRED.name} more`);
    await page.play();
    expect([...root.querySelectorAll(".was")].map(({ textContent }) => textContent)).toContain(`was ${(STARTING.length / 2).toFixed(1)}`);
    press(RAID.name);
    await page.play();
    expect(root.querySelector(".was")).toBeNull();
  });

  it("sends as many as one likes of those who are hired, but only one of whoever there is one of, and never nobody", () => {
    open();
    expect([going(LEADER.name), buttonOf(`One ${LEADER.name} more`)?.disabled]).toEqual(["1", true]);
    for (let more = 0; more < 15; more += 1) press(`One ${HIRED.name} more`);
    expect(going(HIRED.name)).toBe("15");
    press("Starting band");
    expect(going(HIRED.name)).toBe("0");
    for (const id of STARTING) press(`One ${MOB.recruits.find((recruit) => recruit.id === id)!.name} fewer`);
    expect(buttonOf("Fight")?.disabled).toBe(true);
    press(`One ${OTHER.name} more`);
    expect(buttonOf("Fight")?.disabled).toBe(false);
  });

  it("offers each warband the missions that are for it, and its own people", () => {
    open();
    const only = (of: string) => LOOTING_HELL.missions.find(({ warbands }) => warbands?.length === 1 && warbands[0] === of)!.name;
    expect([buttonOf(only(MOB.id)) !== undefined, buttonOf(only(COMPANY.id))]).toEqual([true, undefined]);
    press(only(MOB.id));
    press(COMPANY.name);
    expect([buttonOf(only(MOB.id)), buttonOf(only(COMPANY.id)) !== undefined]).toEqual([undefined, true]);
    expect(chosen()).toBe(LOOTING_HELL.opening!.name);
    expect(root.querySelectorAll(".team-row")).toHaveLength(COMPANY.recruits.length);
  });

  it("has everything as it was left when it is opened again, but for what isn't in the game any more", () => {
    open();
    press(RAID.name);
    press(`One ${HIRED.name} more`);
    pick("How many times", "5");
    open();
    expect([chosen(), going(HIRED.name), root.querySelector<HTMLSelectElement>('select[aria-label="How many times"]')?.value]).toEqual([RAID.name, "1", "5"]);
    settings.write("simulated-mission", JSON.stringify({ warbandId: "gone", missionId: "gone", team: { gone: 3, [HIRED.id]: 2 }, level: 9, times: 7 }));
    open();
    expect([chosen(), going(HIRED.name), root.querySelector(".going")?.textContent]).toEqual([LOOTING_HELL.opening!.name, "2", "2 of them"]);
    for (const broken of ["{", "null", "7"]) {
      settings.write("simulated-mission", broken);
      open();
      expect(going(LEADER.name)).toBe("1");
    }
  });

  it("drops what it is at when told to stop", async () => {
    const page = open();
    let end: (found: OneMissionStudy) => void = () => undefined;
    study.mockImplementationOnce((_, onPlayed) => (onPlayed(1), new Promise((resolve) => (end = resolve))));
    const playing = page.play();
    expect(root.querySelector(".run-status")?.textContent).toBe("1 of 3");
    press("Stop");
    expect(stop).toHaveBeenCalledOnce();
    end(await studyOneMission(quickCrew, quickWorld, orderOf(0)!));
    await playing;
    expect(root.textContent).toContain("Nothing fought yet");
  });

  it("offers a hundred times first, unless its address asks for another number", () => {
    expect(howManyTimes(new URLSearchParams())[0]).toBe(100);
    expect(howManyTimes(new URLSearchParams("times=4"))).toEqual([4]);
  });

  it("offers every level there is", () => {
    const { advancement } = quickWorld([]).context(quickWorld([]).dice(1)).ruleset;
    const starts = levelStarts(advancement);
    expect(starts[0]).toBe(0);
    expect(starts.length).toBeGreaterThan(1);
    expect(advancement.levelSpan(starts.at(-1)!).ends).toBeNull();
  });
});
