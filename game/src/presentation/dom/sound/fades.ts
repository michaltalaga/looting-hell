/** Brings a volume to a level over so many seconds, from wherever it is now. */
export function fadeTo(volume: AudioParam, level: number, seconds: number, now: number): void {
  volume.cancelScheduledValues(now);
  volume.setValueAtTime(volume.value, now);
  volume.linearRampToValueAtTime(level, now + seconds);
}
