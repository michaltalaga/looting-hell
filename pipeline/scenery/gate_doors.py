"""The gate of Hell for a battlefield before it, and its two leaves, off their hinges: one lies on the road, trodden into the mud, the other leans on its long side, propped up for somebody to hide behind."""
import sys
from pathlib import Path

import numpy as np

import remains
from part import Part, Prop, Stain, all_moved, turned
from timber import beam
from infernal.bits import boulder, rubble

WIDE, STRAIGHT, TALL = 3.2, 3.3, 6.0
"""How wide a leaf is, how high its hinge side goes up straight before it bends over to the arch, and how high it is at the other side, in metres."""
PLANKS, THICK = 8, 0.26
BANDS = (0.6, 2.0, 3.4, 4.8)
"""How high the iron bands are that hold the planks."""
STUDS_APART = 0.62
TREAD = 0.09
"""How far the planks of the one that lies stand out of the ground, in metres: no more than a step, as people walk over it."""
LEAN, SUNK = 24, 0.12
"""How far the other leans back, in degrees, and how deep its lower side has sunk, in metres."""


def height_at(across: float) -> float:
    """How high the leaf is this far from its hinges, under its half of the arch."""
    return STRAIGHT + (TALL - STRAIGHT) * float(np.sqrt(max(0.0, 1 - ((WIDE - across) / (WIDE * 1.04)) ** 2)))


def leaf(seed: int, lost: tuple[int, ...] = (), broken: tuple[int, ...] = ()) -> list[Part]:
    """One leaf as it once stood, looking ahead, its hinges at the left and its foot on the ground: planks as thick as a hand is wide, banded with iron and studded with bronze. Those `lost` are gone, and those `broken` end early."""
    rng = np.random.default_rng(seed)
    each, left = WIDE / PLANKS, -WIDE / 2
    parts = []
    for plank in range(PLANKS):
        if plank in lost:
            continue
        x, high = left + each * (plank + 0.5), height_at(each * (plank + 0.5)) * (rng.uniform(0.62, 0.7) if plank in broken else 1)
        parts.append(beam((x, 0, 0), (x, 0, high), each - 0.05, THICK * rng.uniform(0.88, 1.0), "charred" if plank in broken else "dark_wood", seed * 31 + plank, bend=0.003, rough=0.05, cuts=2, ends=("sawn", "broken" if plank in broken else "sawn")))
    for index, z in enumerate(BANDS):
        # Under the arch a band begins only where the leaf is high enough for it.
        start = left + min(across for across in np.linspace(0, WIDE, 33) if height_at(across) >= z + 0.2)
        parts.append(beam((start, 0, z), (left + WIDE, 0, z), 0.32, THICK + 0.12, "iron", seed * 31 + 20 + index, bend=0.002, rough=0.05, cuts=2))
        parts += [remains.nail((x, side * (THICK / 2 + 0.05), z), (0, side, 0), 0.11, seed + 40).but(paint="bronze") for x in np.arange(start + 0.3, left + WIDE - 0.1, STUDS_APART) for side in (-1, 1)]
    return parts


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


def gate_of_hell() -> Prop:
    """The gate itself, by the camp's own scripts, which only this one needs, and what they need in turn."""
    sys.path.append(str(Path(__file__).parent.parent / "camp"))
    import paints  # noqa: F401  Its surfaces join the scenery's.
    import gate

    return gate.at_battle()
