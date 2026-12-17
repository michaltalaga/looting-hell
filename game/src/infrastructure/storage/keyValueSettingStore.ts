import type { SettingStore } from "../../domain/ports/settingStore";

/** The part of the browser's Storage this store needs, so tests can pass a plain object. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Keeps settings in a key-value storage, such as the browser's local storage, under a shared prefix.
 * A storage that refuses (private browsing, a full disk) only means the setting isn't kept.
 */
export class KeyValueSettingStore implements SettingStore {
  private readonly storage: KeyValueStorage;
  private readonly prefix: string;

  constructor(storage: KeyValueStorage, prefix: string) {
    this.storage = storage;
    this.prefix = prefix;
  }

  read(key: string): string | null {
    try {
      return this.storage.getItem(this.prefix + key);
    } catch {
      return null;
    }
  }

  write(key: string, value: string): void {
    try {
      this.storage.setItem(this.prefix + key, value);
    } catch {
      // Not kept: the game works the same without it.
    }
  }
}
