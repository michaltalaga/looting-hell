import { describe, expect, it } from "vitest";
import { LocationNavigator, PAGE_ADDRESSES } from "../../../src/infrastructure/navigation/locationNavigator";
import type { KeyValueStorage } from "../../../src/infrastructure/storage/keyValueSettingStore";
import { KeyValueSettingStore } from "../../../src/infrastructure/storage/keyValueSettingStore";

class MapStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
}

/** Like the browser's storage in private mode or when full: every call throws. */
const refusing: KeyValueStorage = {
  getItem: () => {
    throw new Error("refused");
  },
  setItem: () => {
    throw new Error("refused");
  },
};

describe("key-value setting store", () => {
  it("keeps settings under its prefix and reads them back", () => {
    const storage = new MapStorage();
    const settings = new KeyValueSettingStore(storage, "game.");
    expect(settings.read("titleStyle")).toBeNull();
    settings.write("titleStyle", "cartoon");
    expect(settings.read("titleStyle")).toBe("cartoon");
    expect([...storage.items.keys()]).toEqual(["game.titleStyle"]);
  });

  it("carries on without the setting when the storage refuses", () => {
    const settings = new KeyValueSettingStore(refusing, "game.");
    expect(() => settings.write("titleStyle", "cartoon")).not.toThrow();
    expect(settings.read("titleStyle")).toBeNull();
  });
});

describe("location navigator", () => {
  it("opens each page at its own address", () => {
    const visited: string[] = [];
    const navigator = new LocationNavigator((url) => visited.push(url), PAGE_ADDRESSES);
    navigator.open("games");
    navigator.open("skirmish");
    navigator.open("account");
    navigator.open("title");
    expect(visited).toEqual(["games.html", "battle.html", "/account", "./"]);
  });

  it("opens a page with what it shows in its address", () => {
    const visited: string[] = [];
    new LocationNavigator((url) => visited.push(url), PAGE_ADDRESSES).open("camp", { game: "a b", seed: "7" });
    expect(visited).toEqual(["camp.html?game=a+b&seed=7"]);
  });
});
