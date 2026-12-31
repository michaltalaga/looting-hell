/** Something that somebody in a scene says. */
export interface Line {
  /** Who says it, by their id there. */
  readonly by: string;
  readonly words: string;
}

/** A line as it is being said. */
export interface Spoken extends Line {
  /** Tells it from every other time that something is said, the same words said again too. */
  readonly key: string;
  /** Whether it is about to be over. */
  readonly isEnding: boolean;
}

/** Some lines said one after another, and how far on they are. */
interface Talk {
  readonly number: number;
  readonly lines: readonly Line[];
  readonly over: () => void;
  /** Which of them is being said, and for how many seconds it has been. */
  readonly at: number;
  readonly since: number;
}

/** How long a line stays, in seconds: as long as it takes to notice it and to read this many letters a second, without any hurry, but never shorter or longer than so. */
const READING = { noticed: 2.4, letters: 8.5, least: 4, most: 12 } as const;
/** How long before it is over a line begins to go, in seconds. */
const GOING = 0.25;

/** How many seconds these words are said for, for a scene in which something is to come right after them. */
export const secondsOf = (words: string): number => Math.min(READING.most, Math.max(READING.least, READING.noticed + words.length / READING.letters));

/**
 * What people in a scene say. An answer comes once the line before it is over, and whoever says something else leaves off
 * what they were saying. It goes by the scene's own time, and nothing waits for it.
 */
export class Speech {
  private talks: readonly Talk[] = [];
  private begun = 0;

  /** What is being said now, by everybody who says something. */
  get spoken(): readonly Spoken[] {
    return this.talks.flatMap(({ number, lines, at, since }) => {
      const line = lines[at];
      return line ? [{ ...line, key: `${number} ${at}`, isEnding: since > secondsOf(line.words) - GOING }] : [];
    });
  }

  /** Has these lines said one after another from now on. `over`: called once the last of them has been said to its end. */
  say(lines: readonly Line[], over: () => void = () => undefined): void {
    const speakers = new Set(lines.map(({ by }) => by));
    this.begun += 1;
    this.talks = [...this.talks.filter((talk) => !talk.lines.some(({ by }) => speakers.has(by))), { number: this.begun, lines, over, at: 0, since: 0 }];
  }

  /** So many seconds go by. */
  pass(seconds: number): void {
    const passed = this.talks.map((talk) => goneOn(talk, seconds));
    this.talks = passed.filter(isGoingOn);
    for (const talk of passed) if (!isGoingOn(talk)) talk.over();
  }
}

const isGoingOn = ({ lines, at }: Talk): boolean => at < lines.length;

/** A talk so many seconds later: no line is passed over, however long that is. */
function goneOn(talk: Talk, seconds: number): Talk {
  const line = talk.lines[talk.at];
  const since = talk.since + seconds;
  return line && since < secondsOf(line.words) ? { ...talk, since } : { ...talk, at: talk.at + 1, since: 0 };
}
