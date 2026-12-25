"""Small things people sit on, lie on and stand round, each a model of its own so that a camp can be laid out from them."""
from part import Prop, Stain
from remains import beast_skull, chain, claw, nail, rag, rope, skull
from things import anvil, bench, candles, keg, pallet, table, tankard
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


def kegs() -> Prop:
    """Casks against a wall, one tapped."""
    parts = keg((-0.55, 0, 0), 10, False, 0, 1.3) + keg((0.08, 0.05, 0), 30, False, 0, 1.3) + keg((0.68, -0.02, 0), 50, False, 0, 1.2) + keg((-0.2, -0.05, 0.84), 70, True, 5, 1.2) + tankard((0.70, -0.05, 0.78), 90)
    return Prop(parts, 512, mud=0.4, shade_reach=0.35)


def whetstone() -> Prop:
    """An anvil in the street and a rag to wipe on it."""
    return Prop(anvil((0, 0, 0), 15, 10) + [rag(((-0.27, -0.12, 0.52), (-0.02, -0.27, 0.52)), 0.4, "sacking", 30, 3, 3, 0.02)], 512, mud=0.4, shade_reach=0.3)


def mission_board() -> Prop:
    """Bare planks between two stakes, wide enough for every mission's sheet: the game nails those up itself (`road/missionBoard.ts` says where), so the planks lie flat and nothing hangs over them."""
    half, foot, plank = 1.50, 0.84, 0.205
    parts = [beam((side * 1.40, 0.07, 0), (side * 1.38, 0.06, high), 0.17, 0.16, "dark_wood", 1 + side, cuts=3, bend=0.012, ends=("sawn", "sharp")) for side, high in ((-1, 2.50), (1, 2.36))]
    parts += [beam((-half + 0.03 * (row % 3), -0.035, foot + row * 0.208), (half - 0.04 * (row % 2), -0.035, foot + row * 0.208), plank, 0.05, "dark_wood", 10 + row, cuts=2, bend=0.0, rough=0.03, ends=("broken" if row == 4 else "sawn", "broken" if row == 1 else "sawn")).but(half=(1.5, 0.1, 1.0)) for row in range(6)]
    parts += [beam((-1.46, 0.02, high), (1.46, 0.02, high + 0.02), 0.10, 0.05, "wood", 20 + index, cuts=1) for index, high in enumerate((0.98, 1.78))]
    parts += [beam((side * 0.95, 0.10, 0.02), (side * 1.36, 0.06, 0.74), 0.10, 0.08, "wood", 24 + side, cuts=1) for side in (-1, 1)]
    parts += [nail((side * 1.42, -0.065, foot + row * 0.208 + 0.03 * (-1) ** row), FRONT, 0.016, 30 + row) for side in (-1, 1) for row in range(6)]
    parts += [beam((0.02, 0.05, 0.30), (0.0, 0.04, 2.34), 0.11, 0.09, "wood", 28, cuts=2, ends=("broken", "sharp")), *beast_skull((0.0, -0.08, 2.16), 0.56, (-8, 0, 4), 420, 42)]
    parts += [rope([(-1.40, -0.05, 2.16), (-1.55, -0.08, 1.84), (-1.60, -0.08, 1.60)], 0.012, 1, 43, sides=3), skull((-1.61, -0.10, 1.48), 0.22, (0, 0, -10), False, 200, seed=44)]
    parts += chain([(1.38, -0.05, 2.10), (1.56, -0.10, 1.80), (1.50, -0.08, 1.50)], 0.07, 46) + claw((1.50, -0.10, 1.34), 0.20, (0, 14, 0), 0.6, 47)
    parts += [skull((1.12, -0.16, 0.12), 0.24, (-10, 8, -20), True, 220, seed=45), skull((-1.24, -0.20, 0.10), 0.21, (-4, 20, 30), False, 180, seed=48)]
    parts += candles([(0.92, -0.18, 0.0), (0.80, -0.26, 0.0), (-1.02, -0.24, 0.0)], 50)
    return Prop(parts, 1024, mud=0.35, moss=0.35, shade_reach=0.25, stains=(Stain("blood", (1.50, -0.08, 1.05), (0.07, 0.08, 0.30)), Stain("blood", (0.05, -0.05, 2.02), (0.16, 0.08, 0.10))))
