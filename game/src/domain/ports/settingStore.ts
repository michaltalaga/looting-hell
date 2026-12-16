/** Small settings a player picks once and expects kept, such as which title screen to show. */
export interface SettingStore {
  read(key: string): string | null;
  write(key: string, value: string): void;
}
