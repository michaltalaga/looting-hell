import { fraction } from "../../../battle/fraction";

/** Soft blots, from 0 to 1, one about every whole number across and down. */
export function blots(x: number, y: number): number {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [across, down] = [eased(x - column), eased(y - row)];
  const corner = (right: number, below: number) => fraction((column + right) * 7919 + (row + below) * 104_729);
  const top = mixed(corner(0, 0), corner(1, 0), across);
  return mixed(top, mixed(corner(0, 1), corner(1, 1), across), down);
}

const eased = (share: number): number => share * share * (3 - 2 * share);
const mixed = (from: number, to: number, share: number): number => from + (to - from) * share;
