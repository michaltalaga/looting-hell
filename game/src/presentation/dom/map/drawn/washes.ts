import { fraction } from "../../../battle/fraction";
import { meanRound } from "./ink";

/** The colours follow the pen so many seconds behind. */
const BEHIND = 0.5;
/** How far they run into each other, in points: the pen goes to and fro, they flow on evenly. */
const RUN = 42;
/** How unevenly their edge creeps on: by so many seconds at most, in blots about so many points large. */
const BLOTS = [{ seconds: 0.5, points: 46 }, { seconds: 0.22, points: 13 }] as const;

/** When the colours get to each point of a picture whose lines are drawn at these times, in seconds: behind the pen and in blots, as a wash soaks into parchment. */
export function whenWashed(inked: Float32Array, width: number, height: number): Float32Array {
  const known = inked.map((at) => (Number.isFinite(at) ? 1 : 0));
  const share = meanRound(meanRound(known, width, height, RUN), width, height, RUN);
  const sum = meanRound(meanRound(inked.map((at) => (Number.isFinite(at) ? at : 0)), width, height, RUN), width, height, RUN);
  let last = 0;
  for (const at of inked) if (Number.isFinite(at)) last = Math.max(last, at);
  return sum.map((at, index) => {
    const [x, y] = [index % width, Math.floor(index / width)];
    const shareHere = share[index] as number;
    const even = shareHere > 0.001 ? at / shareHere : last;
    return even + BEHIND + BLOTS.reduce((late, { seconds, points }) => late + seconds * blots(x / points, y / points), 0);
  });
}

/** Soft blots, from 0 to 1, one about every whole number across and down. */
function blots(x: number, y: number): number {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [across, down] = [eased(x - column), eased(y - row)];
  const corner = (right: number, below: number) => fraction((column + right) * 7919 + (row + below) * 104_729);
  const [top, foot] = [mixed(corner(0, 0), corner(1, 0), across), mixed(corner(0, 1), corner(1, 1), across)];
  return mixed(top, foot, down);
}

const eased = (share: number): number => share * share * (3 - 2 * share);
const mixed = (from: number, to: number, share: number): number => from + (to - from) * share;
