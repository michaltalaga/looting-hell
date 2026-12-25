import type { Sitter } from "../../../../src/presentation/camp/groupPortrait";

/** A band of so many to stand together, its leader the last of them and the first `hurt` down on a knee. */
export const sitters = (count: number, hurt = 0): readonly Sitter[] => Array.from({ length: count }, (_, index) => ({ id: String(index), leads: index === count - 1, low: index < hurt }));
