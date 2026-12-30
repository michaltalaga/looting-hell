/** A notice that hangs at the gate of Hell for now: what is wanted of whoever goes in, and how much of that the band has. */
export interface NoticeModel {
  readonly id: string;
  readonly heading: string;
  readonly text: string;
  /** Each thing it asks for. */
  readonly papers: readonly NoticePaper[];
}

export interface NoticePaper {
  readonly name: string;
  readonly isHad: boolean;
}
