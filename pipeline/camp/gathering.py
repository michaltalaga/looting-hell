"""Small things people sit on, lie on and stand round, each a model of its own so that a camp can be laid out from them."""
import numpy as np

from forms import slab
from part import Prop, Stain, all_moved, panel, pole, turned
from remains import beast_skull, chain, claw, nail, rag, shackle, skull
from sculpted import sculpted
from things import CLAY, anvil, bench, candles, keg, lantern, pallet, table, tankard
from timber import beam
from walls import FRONT


def long_table() -> Prop:
    """A trestle table laid for nobody in particular."""
    parts = table((0, 0), 2.4, 10, 0.80, 0.78) + candles([(-0.35, 0.05, 0.82), (0.75, 0.1, 0.82), (-0.22, 0.12, 0.82)], 40)
    parts += [part for index, (x, y) in enumerate(((-0.9, -0.2), (-0.55, 0.22), (0.15, -0.22), (0.5, 0.2), (0.98, -0.15))) for part in tankard((x, y, 0.83), 50 + index * 2)] + [skull((0.32, 0.02, 0.94), 0.22, (-6, 0, 20), False, 180, seed=60)]
    return Prop(parts, 512, mud=0.35, shade_reach=0.4, stains=(Stain("blood", (-0.2, 0.0, 0.83), (0.5, 0.3, 0.06)),))


def seat() -> Prop:
    return Prop(bench((0, 0), 1.9, 10), 512, mud=0.4, shade_reach=0.3)


def dice_barrel() -> Prop:
    """A cask stood on its end for a table."""
    parts = keg((0, 0, 0), 10, False, 0, 1.45) + tankard((-0.12, 0.08, 0.91), 30) + candles([(0.14, 0.10, 0.90)], 34)
    parts += [beam((x, y, 0.925), (x + 0.045, y + 0.01, 0.925), 0.045, 0.045, "bone", 40 + index, cuts=0, bend=0) for index, (x, y) in enumerate(((0.02, -0.10), (0.10, -0.04)))]
    return Prop(parts, 512, mud=0.35, shade_reach=0.3)


def sickbed() -> Prop:
    return Prop(pallet((0, 0, 0), 0, 20), 512, mud=0.35, shade_reach=0.35, stains=(Stain("blood", (0.1, 0.2, 0.40), (0.25, 0.35, 0.12)),))


def bolster() -> Prop:
    """Two sacks of straw behind the back of a patient too long for the bed, in the place they have there: from the middle of the body, as whoever is `propped` has it (`handling/sickbed.py`)."""
    lower = slab((0, 0.80, 0.10), (0.36, 0.36, 0.11), CLAY, "sacking", turned((7, 0, 0)), rounding=0.10)
    upper = slab((0.02, 0.88, 0.25), (0.33, 0.26, 0.10), CLAY, "bandage", turned((16, 0, 3)), rounding=0.095)
    return Prop([sculpted([lower, upper], 0.05, 260, seed=21)], 256, mud=0.1, shade_reach=0.3)


def kegs() -> Prop:
    """Casks against a wall, one tapped."""
    parts = keg((-0.55, 0, 0), 10, False, 0, 1.3) + keg((0.08, 0.05, 0), 30, False, 0, 1.3) + keg((0.68, -0.02, 0), 50, False, 0, 1.2) + keg((-0.2, -0.05, 0.84), 70, True, 5, 1.2) + tankard((0.70, -0.05, 0.78), 90)
    return Prop(parts, 512, mud=0.4, shade_reach=0.35)


def whetstone() -> Prop:
    """An anvil in the street, as high over the ground there, which it is sunk into a little, as those of a forge, and a rag to wipe on it."""
    return Prop(anvil((0, 0, 0), 15, 10, raised=0.045) + [rag(((-0.27, -0.12, 0.52), (-0.02, -0.27, 0.52)), 0.4, "sacking", 30, 3, 3, 0.02)], 512, mud=0.4, shade_reach=0.3, keeps_middle=True)


def mission_board() -> Prop:
    """Bare planks between two stakes, wide enough for every mission's sheet: the game nails those up itself (`road/missionBoard.ts` says where), so the planks lie flat and nothing hangs over them. As large as a cottage's wall, so that the sheets can be made out from the far end of the camp; a lantern on each side shows what lights them."""
    half, foot, plank, rows = 2.16, 1.06, 0.205, 7
    top = foot + rows * 0.208
    parts = [beam((side * 2.06, 0.07, 0), (side * 2.03, 0.06, high), 0.19, 0.18, "dark_wood", 1 + side, cuts=3, bend=0.014, ends=("sawn", "sharp")) for side, high in ((-1, 3.18), (1, 3.02))]
    parts += [beam((-half + 0.03 * (row % 3), -0.035, foot + row * 0.208), (half - 0.04 * (row % 2), -0.035, foot + row * 0.208), plank, 0.05, "dark_wood", 10 + row, cuts=2, bend=0.0, rough=0.03, ends=("broken" if row == 5 else "sawn", "broken" if row == 1 else "sawn")).but(half=(1.5, 0.1, 1.0)) for row in range(rows)]
    parts += [beam((-2.12, 0.02, high), (2.12, 0.02, high + 0.02), 0.11, 0.05, "wood", 20 + index, cuts=1) for index, high in enumerate((foot + 0.15, top - 0.25))]
    parts += [beam((side * 1.42, 0.10, 0.02), (side * 2.0, 0.06, 0.98), 0.12, 0.09, "wood", 24 + side, cuts=1) for side in (-1, 1)]
    parts += [nail((side * 2.05, -0.065, foot + row * 0.208 + 0.03 * (-1) ** row), FRONT, 0.018, 30 + row) for side in (-1, 1) for row in range(rows)]
    # The goat's skull is set on the middle post, whose top it hides.
    parts += [beam((0.02, 0.05, 0.30), (0.0, 0.05, top + 0.20), 0.12, 0.10, "wood", 28, cuts=2, ends=("broken", "sawn")), *beast_skull((0.0, -0.10, top + 0.12), 0.50, (-8, 0, 3), 640, 42, "old_bone")]
    # Each lantern hangs off an arm beyond the planks' end, a little before them, where its light would fall along the sheets.
    parts += [part for side in (-1, 1) for part in (beam((side * 1.96, 0.02, top + 0.16), (side * 2.52, -0.34, top + 0.22), 0.08, 0.08, "dark_wood", 60 + side, cuts=0), *lantern((side * 2.44, -0.30, top + 0.20), 64 + side * 4, 1.35))]
    # Somebody was left hanging here by the wrist until this came off.
    parts += chain([(2.05, -0.09, 1.98), (2.30, -0.12, 1.74), (2.275, -0.12, 1.47)], 0.07, 46) + shackle((2.20, -0.12, 1.45), 0.046, 0.013, (0, 12, 0), 49) + claw((2.205, -0.12, 1.41), 0.29, (0, 186, 0), 0.55, 47, "old_bone", 0.8)
    # The left stake's point has been put to use.
    parts += [skull((-2.03, 0.02, 3.10), 0.31, (-6, 0, -8), True, 300, "old_bone", 44)]
    parts += [skull((1.66, -0.18, 0.12), 0.24, (-10, 8, -20), True, 220, seed=45), skull((-1.82, -0.22, 0.10), 0.21, (-4, 20, 30), False, 180, seed=48)]
    parts += candles([(1.42, -0.20, 0.0), (1.28, -0.28, 0.0), (-1.56, -0.26, 0.0)], 50)
    return Prop(parts, 1024, mud=0.35, moss=0.35, shade_reach=0.25, stains=(Stain("blood", (2.20, -0.12, 1.14), (0.08, 0.08, 0.12)), Stain("blood", (-2.03, -0.02, 2.95), (0.12, 0.12, 0.16))))


LID = ((-0.27, 0.0), (0.27, 0.0), (0.53, 1.36), (0.30, 1.92), (-0.30, 1.92), (-0.53, 1.36))
"""A coffin lid's outline from its foot to its head, in metres."""
LEANS = 9
"""How far back it leans, in degrees; the game goes by the same as it chalks on it (`road/tallyBoard.ts`)."""


def tally_board() -> Prop:
    """A coffin lid left over, blackened and stood against a post: the game chalks on it for how many missions nobody has needed one. A rag hangs on a nail beside it."""
    face, rim = 0.045, 0.05
    corners = [np.array((x, 0, z), np.float32) for x, z in LID]
    edges = zip(corners, [*corners[1:], corners[0]], strict=True)
    parts = [panel(LID, face, "chalked", seed=1)]
    parts += [beam(tuple(start), tuple(end), 0.062, face + rim, "dark_wood", 2 + index, FRONT, cuts=1, bend=0.004, rough=0.04) for index, (start, end) in enumerate(edges)]
    parts += [nail((x * 0.985, -face / 2 - rim / 2, z), FRONT, 0.014, 20 + index) for index, (x, z) in enumerate((x, z) for x, z in ((-0.53, 1.34), (0.53, 1.34), (-0.29, 1.90), (0.29, 1.90), (-0.27, 0.05), (0.27, 0.05)))]
    # What it is written with lies on a ledge at its foot, and what wipes it off hangs from its shoulder.
    parts += [beam((-0.36, -0.07, 0.36), (0.36, -0.07, 0.36), 0.11, 0.035, "wood", 30, (0, 0, 1), cuts=0), *(pole([(x, -0.09, 0.392), (x + long, -0.075, 0.392)], [0.013, 0.012], "bone", 5, seed=31 + index) for index, (x, long) in enumerate(((-0.10, 0.10), (0.13, 0.06))))]
    lid = all_moved(parts, (0, 0, 0.10), turned((-LEANS, 0, 0)))
    parts = [*lid, rag(((0.575, 0.235, 1.42), (0.71, 0.215, 1.43)), 0.52, "sacking", 40, 3, 4, 0.02)]
    parts += [beam((0.0, 0.47, 0.0), (0.03, 0.40, 2.12), 0.13, 0.12, "dark_wood", 41, cuts=2, bend=0.02, ends=("sawn", "sharp")), beam((-0.30, 0.02, 0.05), (0.30, 0.02, 0.05), 0.12, 0.10, "dark_wood", 42, cuts=0)]
    parts += [beam((0.74, 0.28, 1.45), (0.02, 0.45, 1.50), 0.055, 0.05, "wood", 43, cuts=0)]
    parts += [skull((-0.44, -0.18, 0.11), 0.22, (-6, 0, 24), True, 200, seed=44)] + candles([(0.42, -0.16, 0.0), (0.54, -0.10, 0.0)], 46)
    return Prop(parts, 512, mud=0.30, moss=0.1, shade_reach=0.25, keeps_middle=True)
