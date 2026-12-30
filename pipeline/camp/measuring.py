"""What The Undertaker measures the living with: a notched stick taller than anybody, and the ledger he writes them down in, which he lays flat on their heads for a level.

Both are held by the moves of `pipeline/handling/measuring.py`. The ledger is made about the middle of the edge it is held by, which runs up: shut, the rest of it goes on to its own right (x), open to its left, and what is written looks away from its front (y)."""
import numpy as np

from part import Part, Prop, lathe
from remains import lashing
from timber import beam
from walls import FRONT

BELOW, ABOVE = 1.15, 1.05
"""How far the stick goes on under the hand and over it, in metres; the moves go by the same (`FOOT` in `measuring.py` there)."""
THICK = 0.038
NOTCH = 0.20
"""How far apart the stick's marks are, in metres: every fifth is a wide one."""
HIGH, WIDE, DEEP = 0.27, 0.36, 0.052
"""How long the ledger's held edge is, how far the book goes on from there, and how thick it is shut, in metres."""
HELD_IN = 0.035
"""How far in from its edge the hand holds it, in metres."""


def stick() -> Prop:
    """Pale wood, burnt black at each notch, shod with iron so that it can be set down hard."""
    parts = [beam((0, 0, -BELOW + 0.05), (0, 0, ABOVE), THICK, THICK, "pale_wood", 1, FRONT, bend=0.002, rough=0.02, cuts=2)]
    marks = np.arange(1, int((BELOW + ABOVE) / NOTCH) + 1)
    parts += [beam((0, 0, -BELOW + mark * NOTCH - half), (0, 0, -BELOW + mark * NOTCH + half), THICK + 0.007, THICK + 0.007, "charred", 10 + int(mark), FRONT, bend=0, rough=0.02, cuts=0) for mark in marks for half in (0.030 if mark % 5 == 0 else 0.013,)]
    parts += [lathe([(0.0, -BELOW), (0.017, -BELOW + 0.004), (0.031, -BELOW + 0.055), (0.031, -BELOW + 0.095), (0.022, -BELOW + 0.100)], "iron", 7, seed=2), lashing((0, 0, 0), (0, 0, 1), 0.026, 0.13, 3, 6)]
    # Half of it is under the hand that holds it, which counts as under the ground here.
    return Prop(parts, 256, mud=0.0, moss=0.0, comes_apart=True, keeps_middle=True)


def shut() -> Prop:
    """Black leather on boards, brass at its corners and a strap round it: it might be a prayer book, but for its size."""
    near, far = -HELD_IN, WIDE - HELD_IN
    middle = (near + far) / 2
    boards = [beam((near, side * (DEEP / 2 - 0.004), 0), (far, side * (DEEP / 2 - 0.004), 0), HIGH, 0.009, "ledger", 1 + side, (0, side, 0), bend=0, rough=0.01, cuts=0) for side in (-1, 1)]
    pages = beam((near + 0.012, 0, 0), (far - 0.012, 0, 0), HIGH - 0.024, DEEP - 0.016, "leaves", 5, FRONT, bend=0, rough=0.01, cuts=0)
    spine = beam((far - 0.004, 0, -HIGH / 2), (far - 0.004, 0, HIGH / 2), DEEP, 0.012, "ledger", 6, (1, 0, 0), bend=0, rough=0.01, cuts=0)
    corners = [beam((x, side * (DEEP / 2 + 0.001), z - 0.022), (x, side * (DEEP / 2 + 0.001), z + 0.022), 0.044, 0.006, "brass", 10 + index + 4 * side, (0, side, 0), bend=0, rough=0.02, cuts=0) for side in (-1, 1) for index, (x, z) in enumerate((x, z) for x in (near + 0.022, far - 0.022) for z in (-HIGH / 2 + 0.022, HIGH / 2 - 0.022))]
    strap = [beam((middle, side * (DEEP / 2 + 0.003), -HIGH / 2 - 0.004), (middle, side * (DEEP / 2 + 0.003), HIGH / 2 + 0.004), 0.030, 0.006, "strap", 20 + side, (0, side, 0), bend=0, rough=0.01, cuts=0) for side in (-1, 1)]
    return Prop([*boards, pages, spine, *corners, *strap], 256, mud=0.0, moss=0.0, shade_reach=0.05, comes_apart=True, keeps_middle=True)


def opened() -> Prop:
    """The same book open: two pages of a list in ink, a good many of its lines crossed out."""
    parts: list[Part] = []
    page = WIDE - 0.05
    for side, seed in ((0, 1), (1, 5)):
        near, far = HELD_IN - side * page, HELD_IN - (side + 1) * page
        parts += [
            beam((near, -0.016, 0), (far, -0.016, 0), HIGH, 0.009, "ledger", seed, FRONT, bend=0, rough=0.01, cuts=0),
            beam((near - 0.010, 0.0, 0), (far + 0.010, 0.0, 0), HIGH - 0.02, 0.022, "leaves", seed + 1, FRONT, bend=0, rough=0.01, cuts=0),
        ]
        # What is written lies on the leaves, its lines running along the book's width.
        parts.append(beam(((near + far) / 2, 0.0125, -HIGH / 2 + 0.016), ((near + far) / 2, 0.0125, HIGH / 2 - 0.016), page - 0.034, 0.003, "death_list", seed + 2, (0, 1, 0), bend=0, rough=0, cuts=0))
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.05, comes_apart=True, keeps_middle=True)


SHAPES = {"measuring-stick": stick, "ledger": shut, "ledger-open": opened}
