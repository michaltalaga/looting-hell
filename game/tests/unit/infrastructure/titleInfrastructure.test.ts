import { describe, expect, it } from "vitest";
import { LocationNavigator } from "../../../src/infrastructure/navigation/locationNavigator";
import type { KeyValueStorage } from "../../../src/infrastructure/storage/keyValueCampaignStore";
import { KeyValueSettingStore } from "../../../src/infrastructure/storage/keyValueSettingStore";

class MapStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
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
  removeItem: () => {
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
    const navigator = new LocationNavigator((url) => visited.push(url), { title: "./", camp: "camp.html", skirmish: "battle.html", account: "/account" });
    navigator.open("camp");
    navigator.open("skirmish");
    navigator.open("account");
    navigator.open("title");
    expect(visited).toEqual(["camp.html", "battle.html", "/account", "./"]);
  });
});
