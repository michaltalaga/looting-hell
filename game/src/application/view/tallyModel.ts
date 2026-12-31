/** The board in the camp on which The Undertaker keeps count of the missions since somebody died. */
export interface TallyModel {
  /** What is counted, such as "Missions without a death". */
  readonly counts: string;
  /** For how many nobody has died: as many strokes are chalked on the board. */
  readonly count: number;
  /** The most there have been, such as "Best so far: 5". */
  readonly best: string;
}
