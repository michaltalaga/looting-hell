/** Hell's customs, who ask a band that comes home laden whether it has anything to declare. */
export interface CustomsDefinition {
  /** The drollery they turn up as, by id. */
  readonly drollery: string;
  /** Who sits at the desk, by id. */
  readonly officer: string;
  /** What they say to whoever comes up to the desk. */
  readonly asks: string;
  /** What is told of them until somebody has, and once they have stamped the answer. */
  readonly waits: string;
  readonly stamps: string;
}
