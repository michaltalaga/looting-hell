/** What time it is, so tests can say. */
export interface Clock {
  /** Milliseconds since 1970. */
  now(): number;
}
