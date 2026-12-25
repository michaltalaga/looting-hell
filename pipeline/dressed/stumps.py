"""A figure with a limb taken off, where something else stands in for it: a peg for a foot."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from skeleton import Skeleton

FOLLOWS = 0.6
"""How much of a point must follow the limb to go with it: cloth that hangs over a leg moves at most half with its shin, and stays."""


@dataclass(frozen=True)
class Stump:
    """What is gone: all that moves with a bone and those under it, from this far down it, in metres."""

    bone: str
    start: float

    def end_on(self, skeleton: Skeleton) -> tuple[np.ndarray, np.ndarray]:
        """Where the limb ends on these bones at rest, and the way it went on from there."""
        start, end = skeleton.lines()[self.bone]
        down = (end - start) / np.linalg.norm(end - start)
        return start + self.start * down, down


@dataclass(frozen=True)
class Shortened:
    """A mesh without the limb: its triangles, and the points it has more than the whole one: copies of some of that one's, drawn back to where the limb ends."""

    triangles: np.ndarray
    copied: np.ndarray
    places: np.ndarray


def shortened(points: np.ndarray, joints: np.ndarray, weights: np.ndarray, triangles: np.ndarray, skeleton: Skeleton, stump: Stump) -> Shortened:
    """A mesh of which what follows the limb's bones is gone."""
    end, down = stump.end_on(skeleton)
    past = (points - end) @ down
    gone = (past > 0) & ((weights * np.isin(joints, list(skeleton.under(stump.bone)))).sum(1) > FOLLOWS)
    kept = triangles[~gone[triangles].all(1)]
    # A triangle across the end keeps its corners above it, and those below are drawn up to it.
    copied = np.intersect1d(kept, np.flatnonzero(gone))
    numbers = np.arange(len(points))
    numbers[copied] = len(points) + np.arange(len(copied))
    return Shortened(numbers[kept], copied, points[copied] - past[copied, None] * down)
