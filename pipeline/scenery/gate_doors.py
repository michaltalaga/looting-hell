"""The gate of Hell for a battlefield before it, and the leaves that shut it: one as it hangs, and two of an older gate, off their hinges: one lies on the road, trodden into the mud, the other leans on its long side, propped up for somebody to hide behind."""
import sys
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import numpy as np

import remains
from part import Part, Prop, Stain, all_moved, turned
from timber import beam
from infernal.bits import boulder, ring, rubble


@dataclass(frozen=True)
class Measures:
    """How wide a leaf is, how high its hinge side goes up straight before it bends over to the arch, and how high it is at the other side, in metres; how many planks it is of, and how high the iron bands are that hold them."""

    wide: float
    straight: float
    tall: float
    planks: int
    bands: tuple[float, ...]


OLD = Measures(3.2, 3.3, 6.0, 8, (0.6, 2.0, 3.4, 4.8))
WIDE, TALL = OLD.wide, OLD.tall
SHUT = Measures(4.0, 3.5, 6.35, 9, (0.7, 2.35, 4.0, 5.3))
"""What fills half of the gate's mouth, its edges in the rock."""
THICK = 0.26
STUDS_APART = 0.62
@dataclass(frozen=True)
class Hole:
    """An opening in a leaf for a small door: the planks that end over it, the first of them and how many, and how high it is, in metres."""

    first: int
    planks: int
    high: float

    def sides(self, of: Measures) -> tuple[float, float]:
        """How far its sides are from the leaf's middle, the one at the leaf's hinges first."""
        each = of.wide / of.planks
        return each * self.first - of.wide / 2, each * (self.first + self.planks) - of.wide / 2


WICKET = Hole(2, 3, 2.19)
"""Up to the band over it, and clear of the ring."""
WICKET_BANDS = (0.5, 1.72)
JAMB = 0.13
"""How wide the iron round the small door is, in metres."""
TREAD = 0.09
"""How far the planks of the one that lies stand out of the ground, in metres: no more than a step, as people walk over it."""
LEAN, SUNK = 24, 0.12
"""How far the other leans back, in degrees, and how deep its lower side has sunk, in metres."""


def height_at(across: float, of: Measures) -> float:
    """How high the leaf is this far from its hinges, under its half of the arch."""
    return of.straight + (of.tall - of.straight) * float(np.sqrt(max(0.0, 1 - ((of.wide - across) / (of.wide * 1.04)) ** 2)))


def leaf(seed: int, lost: tuple[int, ...] = (), broken: tuple[int, ...] = (), of: Measures = OLD, hole: Hole | None = None) -> list[Part]:
    """One leaf as it once stood, looking ahead, its hinges at the left and its foot on the ground: planks as thick as a hand is wide, banded with iron and studded with bronze. Those `lost` are gone, those `broken` end early, and those over a `hole` begin where it ends."""
    rng = np.random.default_rng(seed)
    each, left = of.wide / of.planks, -of.wide / 2
    parts = []
    for plank in range(of.planks):
        if plank in lost:
            continue
        x, high = left + each * (plank + 0.5), height_at(each * (plank + 0.5), of) * (rng.uniform(0.62, 0.7) if plank in broken else 1)
        foot = hole.high if hole and hole.first <= plank < hole.first + hole.planks else 0
        parts.append(beam((x, 0, foot), (x, 0, high), each - 0.05, THICK * rng.uniform(0.88, 1.0), "charred" if plank in broken else "dark_wood", seed * 31 + plank, bend=0.003, rough=0.05, cuts=2, ends=("sawn", "broken" if plank in broken else "sawn")))
    for index, z in enumerate(of.bands):
        # Under the arch a band begins only where the leaf is high enough for it.
        start = left + min(across for across in np.linspace(0, of.wide, 33) if height_at(across, of) >= z + 0.2)
        gap = hole.sides(of) if hole and z < hole.high else None
        for piece, (begins, ends) in enumerate(((start, gap[0]), (gap[1], left + of.wide)) if gap else ((start, left + of.wide),)):
            parts.append(beam((begins, 0, z), (ends, 0, z), 0.32, THICK + 0.12, "iron", seed * 31 + 20 + index + 100 * piece, bend=0.002, rough=0.05, cuts=2))
        parts += [stud(x, side, z, seed + 40) for x in np.arange(start + 0.3, left + of.wide - 0.1, STUDS_APART) if not gap or not gap[0] - JAMB < x < gap[1] + JAMB for side in (-1, 1)]
    return parts


def stud(x: float, side: int, z: float, seed: int, large: float = 0.11, off: float = THICK / 2 + 0.05) -> Part:
    """A bronze nail on an iron band, on this side of a leaf."""
    return remains.nail((x, side * off, z), (0, side, 0), large, seed).but(paint="bronze")


def door_lying() -> Prop:
    """The leaf that fell on the road: carts have gone over it since, so it lies in the mud up to its bands."""
    middle = (0, 0, TALL / 2)
    lying = all_moved(leaf(3, lost=(5,), broken=(6,)), (0, 0, TREAD - (TALL + THICK) / 2), turned((-90, 1.0, 0)), middle)
    return Prop(lying, 1024, mud=0.13, moss=0.1, shade_reach=0.3, stains=(Stain("blood", (-0.6, 1.2, 0.1), (0.5, 0.6, 0.3)), Stain("soot", (0.7, 2.0, 0.1), (0.9, 0.9, 0.4))))


def door_leant() -> Prop:
    """The other leaf, on its long side and leaning back on two struts, a stone at its foot so that it stays."""
    turn = turned((-LEAN, 0, 0)) @ turned((0, 90, 0))
    lean = np.radians(LEAN)
    up, back = np.array((0, np.sin(lean), np.cos(lean))), np.array((0, np.cos(lean), -np.sin(lean)))
    foot = -SUNK * up
    parts = all_moved(leaf(8, broken=(0,)), tuple(foot + up * WIDE / 2 - (0, 0, TALL / 2)), turn, (0, 0, TALL / 2))
    for index, (x, high, aside) in enumerate(((-1.7, 2.1, -0.3), (1.2, 2.3, 0.35))):
        held = foot + up * high + back * (THICK / 2 + 0.05) + (x, 0, 0)
        parts.append(beam((x + aside, held[1] + 0.75, -0.15), tuple(held), 0.20, 0.18, "wood", 60 + index, (1, 0, 0), rough=0.10, cuts=1, ends=("sharp", "sawn")))
    parts += [boulder((-2.5, -0.30, 0.16), (0.52, 0.40, 0.40), "rock", 70), *rubble([(1.7, -0.36, 0.08, 0.26), (2.2, -0.30, 0.06, 0.18), (-1.75, -0.34, 0.05, 0.16)], 72)]
    return Prop(parts, 1024, mud=0.45, moss=0.15, shade_reach=0.4, stains=(Stain("blood", (0.9, 0.2, 1.4), (0.5, 0.6, 0.7)), Stain("soot", (-2.2, 0.6, 2.2), (0.9, 0.9, 0.8))))


def gate_leaf() -> Prop:
    """Half of the gate as it is shut, the same from both sides, so that turned about it is the other half: with a ring to pull it by, and old blood where people have beaten on it."""
    return shut_leaf()


def gate_leaf_wicket() -> Prop:
    """The same with an opening in it for a small door, in an iron frame, so that those behind it needn't open all of the gate to come out."""
    left, right = WICKET.sides(SHUT)
    jambs = [beam((x, 0, 0), (x, 0, WICKET.high), JAMB, THICK + 0.1, "iron", 90 + index, bend=0.002, rough=0.05, cuts=1) for index, x in enumerate((left - JAMB / 2, right + JAMB / 2))]
    return shut_leaf(WICKET, jambs)


def gate_wicket() -> Prop:
    """That small door, its hinges at the right as it is come out of: lighter planks than the gate's, two bands, a ring, and a hole with two bars to look out by."""
    left, right = WICKET.sides(SHUT)
    wide, thick, high = right - left - 0.06, 0.16, WICKET.high - 0.05
    each = wide / WICKET.planks
    parts = [beam((each * (plank + 0.5) - wide / 2, 0, 0.03), (each * (plank + 0.5) - wide / 2, 0, high), each - 0.03, thick, "wood", 300 + plank, bend=0.003, rough=0.05, cuts=1) for plank in range(WICKET.planks)]
    for index, z in enumerate(WICKET_BANDS):
        parts.append(beam((-wide / 2, 0, z), (wide / 2, 0, z), 0.2, thick + 0.08, "iron", 310 + index, bend=0.002, rough=0.05, cuts=1))
        parts += [stud(x, side, z, 320, 0.08, thick / 2 + 0.03) for x in (-wide / 3, 0, wide / 3) for side in (-1, 1)]
    for side in (-1, 1):
        parts.append(beam((-0.2, side * thick / 2, 1.36), (0.2, side * thick / 2, 1.36), 0.3, 0.04, "iron", 330, bend=0, rough=0.02, cuts=0))
        parts.append(beam((-0.15, side * (thick / 2 + 0.015), 1.36), (0.15, side * (thick / 2 + 0.015), 1.36), 0.2, 0.04, "charred", 331, bend=0, rough=0.02, cuts=0))
        parts += [beam((x, side * (thick / 2 + 0.04), 1.24), (x, side * (thick / 2 + 0.04), 1.48), 0.045, 0.045, "iron", 332, bend=0, rough=0.02, cuts=0) for x in (-0.06, 0.06)]
        parts.append(ring((-wide / 2 + 0.2, side * (thick / 2 + 0.07), 0.98), 0.13, 0.04, (90, 0, 0), "bronze", seed=12))
    return Prop(parts, 512, mud=0.3, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0.3, -0.1, 0.9), (0.3, 0.2, 0.4)),))


def shut_leaf(hole: Hole | None = None, more: Sequence[Part] = ()) -> Prop:
    parts = [*leaf(5, of=SHUT, hole=hole), *more]
    for side in (-1, 1):
        at = (1.35, side * (THICK / 2 + 0.14), 2.9)
        parts += [ring(at, 0.34, 0.075, (90, 0, 0), "bronze", seed=9), boulder((at[0], side * (THICK / 2 + 0.06), at[2] + 0.34), (0.16, 0.10, 0.16), "bronze", 74)]
    stains = [Stain("blood", (x, side * 0.15, 1.5), (0.45, 0.25, 0.5)) for x, side in ((0.5, 1), (-0.5, -1))]
    return Prop(parts, 1024, mud=0.35, moss=0.0, shade_reach=0.4, stains=(*stains, Stain("soot", (0, 0, 6.0), (2.2, 0.6, 1.0))))


def gate_of_hell() -> Prop:
    """The gate itself, by the camp's own scripts, which only this one needs, and what they need in turn."""
    sys.path.append(str(Path(__file__).parent.parent / "camp"))
    import paints  # noqa: F401  Its surfaces join the scenery's.
    import gate

    return gate.at_battle()
