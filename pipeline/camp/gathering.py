"""Small things people sit on, lie on and stand round, each a model of its own so that a camp can be laid out from them."""
from part import Prop, Stain
from remains import rag, skull
from things import anvil, bench, candles, keg, pallet, table, tankard
from timber import beam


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
    return Prop(pallet((0, 0, 0), 180, 20), 512, mud=0.35, shade_reach=0.35, stains=(Stain("blood", (0.1, 0.2, 0.40), (0.25, 0.35, 0.12)),))


def kegs() -> Prop:
    """Casks against a wall, one tapped."""
    parts = keg((-0.55, 0, 0), 10, False, 0, 1.3) + keg((0.08, 0.05, 0), 30, False, 0, 1.3) + keg((0.68, -0.02, 0), 50, False, 0, 1.2) + keg((-0.2, -0.05, 0.84), 70, True, 5, 1.2) + tankard((0.70, -0.05, 0.78), 90)
    return Prop(parts, 512, mud=0.4, shade_reach=0.35)


def whetstone() -> Prop:
    """An anvil in the street and a rag to wipe on it."""
    return Prop(anvil((0, 0, 0), 15, 10) + [rag(((-0.27, -0.12, 0.52), (-0.02, -0.27, 0.52)), 0.4, "sacking", 30, 3, 3, 0.02)], 512, mud=0.4, shade_reach=0.3)
