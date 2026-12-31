import { describe, expect, it } from "vitest";
import type { TacticalBattle } from "../../../src/application/battle/tactics/tacticalBattle";
import type { LoggedBattle } from "../../../src/domain/battle/battleLine";
import type { Fetch } from "../../../infra/cloudflare/cloudflareApi.ts";
import { createFetchCloudflareApi } from "../../../infra/cloudflare/cloudflareApi.ts";
import { answer } from "../../../tools/battles/answer.ts";
import type { LogShelf } from "../../../tools/battles/logShelf.ts";
import { logsInBucket, logsInFolder, saveIn } from "../../../tools/battles/logShelf.ts";
import type { Options } from "../../../tools/battles/options.ts";
import { readOptions } from "../../../tools/battles/options.ts";
import type { Summary } from "../../../tools/battles/summary.ts";
import { BEGAN, loggedBattle } from "../support/loggedBattle";
import { begin, playOn, unbeatableBand } from "../support/playedBattle";
import { scratchFolder } from "../support/scratchFolder.ts";

const ASKED: Options = { days: 30, id: null, onlyPlayers: false, save: null, folder: null, asJson: false };
const DAY = 24 * 60 * 60 * 1000;
const UNBEATABLE = { host: { roster: unbeatableBand() } };

/** Asks for this of these logs, by their names, two days after the battles. */
async function ask(logs: Readonly<Record<string, string>>, asked: Partial<Options> = {}, now = BEGAN + 2 * DAY) {
  const warnings: string[] = [];
  const saved = new Map<string, string>();
  const shelf: LogShelf = { namesAfter: async (name) => Object.keys(logs).toSorted().filter((one) => one > name), read: async (name) => logs[name] ?? "" };
  const said = await answer({ ...ASKED, ...asked }, { shelf, now, save: async (name, log) => void saved.set(name, log), warn: (words) => warnings.push(words) });
  return { said, warnings, saved };
}

const found = async (logs: Readonly<Record<string, string>>, asked: Partial<Options> = {}) => JSON.parse((await ask(logs, { ...asked, asJson: true })).said) as Summary;

const name = (n: number, day = "20261231") => `${day}T15450${n}Z-${n}`;
/** A log of the opening alone, of a battle that was broken off right away. */
const opened = (about: Partial<LoggedBattle> = {}) => loggedBattle(() => {}, about);

describe("the numbers of many battles", () => {
  it("tell how each mission went, whether the battle was seen to its end or not", async () => {
    const retreat = (battle: TacticalBattle) => {
      begin(battle);
      battle.handle({ type: "retreat" });
    };
    const { missions, battles } = await found({
      [name(1)]: loggedBattle(playOn, {}, UNBEATABLE),
      [name(2)]: loggedBattle(retreat),
      [name(3)]: loggedBattle(begin),
      [name(4)]: opened({ mission: "Another", gameId: "g2" }),
    });
    expect(missions.map(({ mission, battles: fought, outcomes }) => [mission, fought, outcomes])).toEqual([
      ["A mission", 3, { won: 1, lost: 0, retreated: 1, endedByHand: 0, brokenOff: 1 }],
      ["Another", 1, { won: 0, lost: 0, retreated: 0, endedByHand: 0, brokenOff: 1 }],
    ]);
    expect(battles).toHaveLength(4);
    expect(battles.find((battle) => battle.name === name(1))).toMatchObject({ outcome: "won", gameId: "g1", release: "v0.1.2" });
  });

  it("add up what fighters and weapons did, the players' apart from the enemy's", async () => {
    const { fighters, weapons } = await found({ [name(1)]: loggedBattle(playOn, {}, UNBEATABLE), [name(2)]: loggedBattle(playOn, {}, { ...UNBEATABLE, seed: 9 }) });
    const [own, enemies] = [true, false].map((isOwn) => fighters.filter((fighter) => fighter.isOwn === isOwn));
    // The band can't be beaten, and there were two battles.
    expect(own?.every(({ fell, stood }) => fell === 0 && stood % 2 === 0)).toBe(true);
    const fallen = enemies?.reduce((sum, { fell }) => sum + fell, 0) ?? 0;
    expect(fallen).toBe(enemies?.reduce((sum, { stood }) => sum + stood, 0));
    expect(own?.reduce((sum, { deeds }) => sum + deeds.felled, 0)).toBe(fallen);
    const hits = (all: readonly { readonly isOwn: boolean; readonly hits: number }[] | undefined) => all?.filter(({ isOwn }) => isOwn).reduce((sum, weapon) => sum + weapon.hits, 0);
    expect(hits(weapons)).toBe(own?.reduce((sum, { deeds }) => sum + deeds.hits, 0));
    expect(weapons.some(({ isOwn }) => !isOwn)).toBe(true);
  });

  it("count what players asked for in vain, the commonest first", async () => {
    const inVain = (battle: TacticalBattle) => {
      begin(battle);
      battle.handle({ type: "finish" });
      battle.handle({ type: "chooseFighter", fighterId: "nobody" });
      battle.handle({ type: "chooseFighter", fighterId: "nobody" });
    };
    const { refusals } = await found({ [name(1)]: loggedBattle(inVain) });
    expect(refusals.map(({ times }) => times)).toEqual([2, 1]);
  });

  it("leave out what admins fought only when asked to, and what is older than asked for", async () => {
    const logs = { [name(1, "20261201")]: opened(), [name(2)]: opened({ byAdmin: true }), [name(3)]: opened() };
    expect((await found(logs, { days: 100 })).battles).toHaveLength(3);
    expect((await found(logs, { days: 5 })).battles).toHaveLength(2);
    expect((await found(logs, { days: 5, onlyPlayers: true })).battles.map((battle) => battle.name)).toEqual([name(3)]);
  });

  it("read as text too, also with nothing to tell of", async () => {
    const { said } = await ask({ [name(1)]: loggedBattle(playOn), [name(2)]: opened({ byAdmin: true }) });
    expect(said).toContain("A mission");
    expect(said).toContain(name(1));
    expect((await ask({})).said).not.toContain("NaN");
    expect((await ask({ [name(2)]: opened() })).said).not.toContain("NaN");
  });

  it("do without a log that can't be told, and say so", async () => {
    const whole = opened();
    const [about = "", opening = ""] = whole.split("\n");
    const { said, warnings } = await ask({ [name(1)]: whole, [name(2)]: "{}\n", [name(3)]: "no log", [name(4)]: `${about}\n`, [name(5)]: `${about}\n${opening}\n{"at":1,"step":{"number":2,"dice":1}}\n` }, { asJson: true });
    expect((JSON.parse(said) as Summary).battles.map((battle) => battle.name)).toEqual([name(1)]);
    expect(warnings).toHaveLength(4);
  });
});

describe("one battle", () => {
  it("is told move by move, with when each came and what was asked for in vain", async () => {
    const log = loggedBattle(
      (battle) => {
        begin(battle);
        battle.handle({ type: "chooseFighter", fighterId: "nobody" });
        playOn(battle);
      },
      {},
      UNBEATABLE,
    );
    const { said } = await ask({ [name(1)]: log, [name(2)]: opened() }, { id: name(1) });
    const lines = said.split("\n").slice(1);
    const times = lines.map((line) => /^\s*(\d+):(\d\d) {2}\S/.exec(line)).map((time) => Number(time?.[1]) * 60 + Number(time?.[2]));
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    for (const told of [/fight begins/, /Round 1$/m, /strikes .* hits for \d+, \d+ left/, /FALLS/, /asked in vain/]) expect(said).toMatch(told);
    expect(lines.at(-1)).toMatch(/WON$/);
  });

  it("is told with what was gone back from, and counted without it", async () => {
    const log = loggedBattle(
      (battle) => {
        begin(battle);
        battle.handle({ type: "goBack", to: 1 });
      },
      {},
      { host: { goesBack: true } },
    );
    expect((await ask({ [name(1)]: log }, { id: name(1) })).said).toMatch(/Round 1[^]*goes back to step 1/);
    expect((await found({ [name(1)]: log })).battles[0]?.rounds).toBe(0);
  });

  it("is found by how its name begins, but for more than one or none", async () => {
    const logs = { [name(1)]: opened(), [name(2)]: opened() };
    expect((await ask(logs, { id: "20261231T154502" })).said).toContain(name(2));
    await expect(ask(logs, { id: "20261231" })).rejects.toThrow();
    await expect(ask(logs, { id: "2025" })).rejects.toThrow();
  });

  it("is given whole as JSON", async () => {
    const battle = JSON.parse((await ask({ [name(1)]: opened() }, { id: name(1), asJson: true })).said) as { about: unknown; steps: unknown[] };
    expect(battle.about).toMatchObject({ mission: "A mission" });
    expect(battle.steps).toHaveLength(1);
  });
});

describe("where logs are read from", () => {
  it("is a folder that they were saved in", async () => {
    const folder = scratchFolder();
    await saveIn(folder, "b", "two");
    await saveIn(folder, "a", "one");
    const shelf = logsInFolder(folder);
    expect(await shelf.namesAfter("")).toEqual(["a", "b"]);
    expect(await shelf.namesAfter("a")).toEqual(["b"]);
    expect(await shelf.read("a")).toBe("one");
  });

  it("is the live game's bucket, through Cloudflare's API", async () => {
    const files: Readonly<Record<string, string>> = { "a.jsonl": "one", "b.jsonl": "two", readme: "no log" };
    const send: Fetch = async (url) => {
      const { pathname, searchParams } = new URL(url);
      const file = pathname.split("/objects/")[1];
      if (file !== undefined) return file in files ? new Response(files[file]) : new Response(null, { status: 404 });
      return Response.json({ success: true, errors: [], result: Object.keys(files).filter((key) => key > (searchParams.get("start_after") ?? "")).map((key) => ({ key })) });
    };
    const shelf = logsInBucket({ bucket: { accountId: "account", name: "battles" }, api: createFetchCloudflareApi(send, "token"), send, token: "token" });
    expect(await shelf.namesAfter("a.jsonl")).toEqual(["b"]);
    expect(await shelf.read("a")).toBe("one");
    await expect(shelf.read("c")).rejects.toThrow();
  });

  it("are put aside as they are where asked", async () => {
    const log = opened();
    expect((await ask({ [name(1)]: log })).saved).toEqual(new Map([[name(1), log]]));
  });
});

describe("the command line", () => {
  it("asks for the last 30 days unless told otherwise", () => {
    expect(readOptions([])).toEqual(ASKED);
    expect(readOptions(["--days", "7", "--players", "--json", "--id", "x", "--save", "s", "--folder", "f"])).toEqual({ days: 7, onlyPlayers: true, asJson: true, id: "x", save: "s", folder: "f" });
    expect(readOptions(["--help"])).toBeNull();
  });

  it("takes no days that aren't", () => {
    expect(() => readOptions(["--days", "soon"])).toThrow();
    expect(() => readOptions(["--days", "0"])).toThrow();
  });
});
