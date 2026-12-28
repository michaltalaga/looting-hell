/** jsdom lays nothing out, so whoever asks to be told of sizes is told of none; a test about sizes puts one of its own in its place. */
class NoSizes {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

globalThis.ResizeObserver ??= NoSizes;
