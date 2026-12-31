import { TAKES_UP } from "../../../src/presentation/camp/onFoot/mishaps/liftingBack";
import type { Litter } from "../../../src/presentation/camp/onFoot/stretcher";
import type { CastMember } from "../../../src/presentation/camp/people/cast";

/** Whoever has set a stretcher down stands between its handles, where a hat touches them, until they are this far from there, in metres. */
const GONE = 0.4;
/** How loose somebody is on a stretcher who has fallen off it. */
const FALLEN_OFF = 1;

/** Somebody who carries somebody else, or did, and where they were when they did so last. */
interface Bearer extends Pick<CastMember, "id" | "x" | "z"> {
  readonly carries: string;
}

/** Those who may touch each other, as one carries the other, or has just set them down and still stands there; but not whoever has lost them on the way, until they take them up again. */
export class StretcherBearers {
  private bearers: readonly Bearer[] = [];

  see(cast: readonly CastMember[], litters: readonly Litter[]): void {
    const at = (id: string) => cast.find((one) => one.id === id);
    const isTakingUp = ({ pose }: CastMember) => (pose.over?.[0]?.clip ?? pose.clip) === TAKES_UP.clip;
    const lost = litters.flatMap(({ front, carries, tips }) => (tips?.rider.loose === FALLEN_OFF && !cast.some((one) => one.id === front && isTakingUp(one)) ? [carries] : []));
    const carrying = litters.flatMap(({ front, rear, carries }) => (carries === null || lost.includes(carries) ? [] : [front, rear].flatMap((id) => at(id) ?? []).map(({ id, x, z }) => ({ id, x, z, carries }))));
    const isStillThere = ({ id, x, z }: Bearer) => {
      const now = at(id);
      return now !== undefined && Math.hypot(now.x - x, now.z - z) < GONE;
    };
    this.bearers = [...carrying, ...this.bearers.filter((one) => !lost.includes(one.carries) && !carrying.some(({ id }) => id === one.id) && isStillThere(one))];
  }

  mayTouch(one: string, other: string): boolean {
    return this.bearers.some(({ id, carries }) => (id === one && carries === other) || (id === other && carries === one));
  }
}
