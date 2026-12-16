/** The average and peak of the last few readings of something that changes every frame. */
export class RollingMeter {
  private readonly readings: number[] = [];
  private readonly size: number;

  constructor(size: number) {
    this.size = size;
  }

  add(reading: number): void {
    this.readings.push(reading);
    if (this.readings.length > this.size) this.readings.shift();
  }

  average(): number {
    return this.readings.length === 0 ? 0 : this.readings.reduce((sum, reading) => sum + reading, 0) / this.readings.length;
  }

  peak(): number {
    return this.readings.reduce((top, reading) => Math.max(top, reading), 0);
  }
}
