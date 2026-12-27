"""The bonesetter's: where what is broken gets sawn off or pulled straight."""
import remains
from part import Part, Prop, Stain, all_moved, lathe, moved, pole, turned
from tents import cloth_between, pennant, ridge_tent
from things import CLAY, blade, candles, hung, lantern, lantern_post, skulls, table
from forms import limb
from sculpted import sculpted
from timber import band, beam, boards, staves


def operating_table(x: float, y: float, seed: int) -> list[Part]:
    """A door on trestles, straps, a saw, a bucket for what comes off."""
    made = table((x, y), 1.95, seed, 0.80, 0.82)
    made += [beam((x + off, y - 0.41, 0.86), (x + off, y + 0.41, 0.86), 0.09, 0.02, "strap", seed + 20 + index, (0, 0, 1), cuts=0) for index, off in enumerate((-0.45, 0.30))]
    made += blade((x + 0.72, y - 0.16, 0.91), (1, -0.3, 0.05), seed + 24) + candles([(x - 0.84, y + 0.26, 0.84), (x + 0.86, y + 0.28, 0.84)], seed + 26)
    tub = [*staves(((0.20, 0.0), (0.24, 0.20), (0.25, 0.40)), 10, 0.024, "wood", seed + 30), band(0.245, (0, 0, 0.12), 0.04, 0.008, sides=10), band(0.255, (0, 0, 0.32), 0.04, 0.008, sides=10), lathe([(0.22, 0.32), (0.0, 0.34)], "gore", 10, seed=seed + 31)]
    leg = sculpted([limb([(0, 0, 0), (0.03, -0.02, 0.32), (0.0, 0.0, 0.62)], [0.075, 0.060, 0.045], CLAY, "meat"), limb([(0, 0, 0.60), (0.12, -0.04, 0.70)], [0.045, 0.030], CLAY, "meat", melt=0.03), limb([(0, 0, -0.02), (0.0, 0.0, -0.10)], [0.024, 0.026], CLAY, "bone", melt=0.01)], 0.024, 150, (x - 0.55, y - 0.70, 0.22), turned((14, 12, 0)), seed=seed + 32)
    made += [moved(part, (x - 0.55, y - 0.72, 0)) for part in tub] + [leg]
    return made


def sawing_block(x: float, y: float, seed: int) -> list[Part]:
    """A leg on a block, where the bonesetter saws standing to its left: as high as the blade then goes, and as the hand that holds it down."""
    block = [lathe([(0.215, 0.0), (0.185, 0.07), (0.17, 0.42), (0.18, 0.81), (0.165, 0.84), (0.0, 0.845)], "wood", 9, (0.06, 0, 0), seed=seed, rough=0.02), band(0.184, (0.06, 0, 0.68), 0.045, 0.009, sides=9)]
    leg = sculpted([limb([(0, -0.30, 0.925), (0, -0.05, 0.925), (0.02, 0.13, 0.905), (0, 0.33, 0.895)], [0.085, 0.080, 0.058, 0.040], CLAY, "meat"), limb([(0, 0.33, 0.895), (0.05, 0.42, 0.960)], [0.040, 0.026], CLAY, "meat", melt=0.03), limb([(0, -0.30, 0.925), (0, -0.39, 0.922)], [0.026, 0.030], CLAY, "bone", melt=0.01)], 0.022, 220, seed=seed + 1)
    return all_moved([*block, leg], (x, y, 0))


def drying(start: tuple[float, float, float], end: tuple[float, float, float], count: int, seed: int) -> list[Part]:
    """Bandages washed and hung on a line, never quite clean."""
    made = [remains.rope([start, [(a + b) / 2 - (0.10 if axis == 2 else 0) for axis, (a, b) in enumerate(zip(start, end))], end], 0.010, 1, seed, sides=3)]
    for index in range(count):
        share = (index + 0.6) / (count + 0.2)
        low = 0.10 * 4 * share * (1 - share) * 0.9
        spot = [a + (b - a) * share for a, b in zip(start, end)]
        reach = [(b - a) * 0.055 for a, b in zip(start, end)]
        spot[2] -= low
        made.append(remains.rag((spot, (spot[0] + reach[0], spot[1] + reach[1], spot[2])), 0.7 + 0.3 * (index % 3), "bandage", seed + 1 + index, 2, 4, 0.0, (0.06, -0.05, 0), 0.4, 0.03))
    return made


def sign(x: float, y: float, high: float, seed: int) -> list[Part]:
    """The trade's sign: a splinted leg bone and a skull on a post."""
    return [beam((x, y, 0), (x, y, high), 0.13, 0.13, "dark_wood", seed, cuts=2, ends=("sawn", "sharp")), beam((x - 0.55, y - 0.08, high - 0.42), (x + 0.55, y - 0.08, high - 0.36), 0.12, 0.05, "wood", seed + 1, cuts=0),
            remains.bone((x - 0.42, y - 0.16, high - 0.78), (x + 0.42, y - 0.16, high - 0.10), 0.050, seed + 2), remains.bone((x + 0.42, y - 0.18, high - 0.78), (x - 0.42, y - 0.18, high - 0.10), 0.050, seed + 3), remains.skull((x, y - 0.22, high - 0.44), 0.34, (-6, 0, 0), True, 240, seed=seed + 4),
            remains.rag(((x - 0.50, y - 0.12, high - 0.44), (x - 0.20, y - 0.12, high - 0.43)), 0.7, "bandage", seed + 5, 2, 3)]


def bonesetter_1() -> Prop:
    """One tent, its front open on the table."""
    parts = ridge_tent((0, 0.35), 1.75, 1.85, 1.45, 3.1, "sailcloth", 1)
    parts += operating_table(0.0, -0.75, 60) + sawing_block(0.72, -2.15, 140) + sign(-1.95, -1.95, 2.7, 100)
    parts += hung((0.0, -1.30, 2.95), lantern((0, 0, 0), 110), 0.35, 118)
    parts += drying((1.80, -1.45, 1.9), (3.25, -0.2, 1.8), 4, 120) + [beam((3.25, -0.2, 0), (3.25, -0.2, 1.95), 0.09, 0.09, "dark_wood", 130, cuts=1, ends=("sawn", "sharp"))]
    parts += skulls([(-1.45, -1.95, 0.12), (1.45, -1.75, 0.12)], 132)
    stains = (Stain("blood", (0, -0.75, 0.85), (0.8, 0.5, 0.25)), Stain("blood", (0.72, -2.2, 0.76), (0.35, 0.35, 0.4)), Stain("blood", (1.5, -1.3, 0.5), (0.4, 0.5, 0.6)), Stain("blood", (-0.7, -1.5, 1.2), (0.4, 0.4, 0.5)), Stain("soot", (0, -1.4, 3.0), (0.5, 0.7, 0.4)))
    return Prop(parts, 1024, mud=0.55, moss=0.1, shade_reach=0.7, stains=stains)


def bonesetter_2() -> Prop:
    """A hall of cloth over a timber porch, a second tent joined on for those who live through it."""
    parts = ridge_tent((-0.75, 0.55), 2.05, 2.15, 1.75, 3.9, "sailcloth", 1)
    parts += ridge_tent((2.55, 0.95), 1.25, 1.60, 1.25, 2.6, "bandage", 50)
    parts += operating_table(-0.75, -0.95, 90) + sawing_block(0.15, -1.95, 220) + sign(-3.0, -2.35, 3.2, 130)
    # A porch on posts, a shelf of jars under it.
    parts += [beam((x, -2.55, 0), (x, -2.55, 2.55), 0.15, 0.15, "dark_wood", 140 + index, cuts=1) for index, x in enumerate((-2.35, 0.85))]
    parts += [beam((-2.65, -2.55, 2.55), (1.15, -2.55, 2.55), 0.16, 0.14, "dark_wood", 143, cuts=2), cloth_between([(x, -1.45, 2.95 + 0.7 * (1 - abs(x + 0.75) / 2.2)) for x in (-2.7, -1.72, -0.75, 0.22, 1.2)], [(x, -2.95, 2.45 + 0.25 * (1 - abs(x + 0.75) / 2.2)) for x in (-2.7, -1.72, -0.75, 0.22, 1.2)], "red_stripes", 144, 3, 0.03, 0.05)]
    parts += boards((1.05, -1.05, 0.95), (0, 0.42, 0), (1.35, 0, 0), 2, 0.05, "wood", 150) + [beam((x, -0.85, 0), (x, -0.85, 0.95), 0.10, 0.34, "dark_wood", 153 + index, cuts=0) for index, x in enumerate((1.15, 2.3))]
    parts += [lathe([(0.08, 0.0), (0.10, 0.12), (0.09, 0.22), (0.055, 0.26), (0.06, 0.30), (0.0, 0.30)], paint, 8, (1.25 + 0.27 * index, -0.86, 1.0), seed=156 + index) for index, paint in enumerate(("soul", "blood_glass", "dark_wood", "blood_glass"))]
    parts += hung((-0.75, -1.75, 3.35), lantern((0, 0, 0), 160, 1.2), 0.25, 168) + lantern_post((3.35, -2.15), 2.6, 170, -1)
    parts += drying((1.05, -2.45, 2.2), (3.25, -2.15, 2.1), 5, 180) + pennant((-0.75, -1.6, 4.45), 1.2, 190, "bandage") + skulls([(-2.4, -2.75, 0.13), (-2.15, -2.85, 0.12), (0.9, -2.8, 0.13)], 192)
    parts += [pole([(-2.35, -2.68, 2.1), (-2.35, -2.68, 0.75)], [0.015, 0.015], "iron", 3, seed=196), *remains.ribs((-2.35, -2.75, 1.55), 0.55, (0, 0, 0), 5, 197), remains.skull((-2.35, -2.76, 2.05), 0.25, (-4, 0, 6), True, 200, seed=199)]
    stains = (Stain("blood", (-0.75, -0.95, 0.9), (0.9, 0.55, 0.3)), Stain("blood", (0.15, -2.0, 0.76), (0.35, 0.35, 0.4)), Stain("blood", (-1.6, -1.7, 0.7), (0.5, 0.5, 0.7)), Stain("blood", (2.4, -0.8, 0.6), (0.5, 0.5, 0.5)), Stain("soot", (-0.75, -1.6, 3.6), (0.5, 0.7, 0.5)))
    return Prop(parts, 1024, mud=0.55, moss=0.1, shade_reach=0.8, stains=stains)


def let_down_by() -> Prop:
    """A metre of the rope a stretcher goes down into a grave by. The game draws it as long as it has to be."""
    return Prop([remains.rope([(0, 0, 0), (0.004, 0.003, 0.35), (-0.003, 0.004, 0.7), (0, 0, 1)], 0.016, 1, 50, sides=5)], 64, mud=0.2, shade_reach=0.05)


def stretcher() -> Prop:
    """What the dead and the wounded are carried on: sacking between two poles, on feet low enough to lie on. The poles are where `pipeline/handling/bearers.py` has the hands, and end just past them, as it goes down into a grave (`cemetery.py`)."""
    apart, high, half = 0.26, 0.30, 1.17
    parts = [pole([(side * apart, -half, high), (side * (apart + 0.008), 0.1, high - 0.012), (side * apart, half, high)], [0.029, 0.033, 0.029], "pale_wood", 6, 2, seed=1 + side, rough=0.06) for side in (-1, 1)]
    parts += [beam((-apart - 0.05, y, high - 0.055), (apart + 0.05, y, high - 0.055), 0.055, 0.045, "dark_wood", 4 + index, cuts=0) for index, y in enumerate((-0.90, 0.90))]
    parts += [beam((side * (apart - 0.01), y, 0.0), (side * apart, y, high + 0.03), 0.06, 0.05, "dark_wood", 8 + index, cuts=0) for index, (side, y) in enumerate(((-1, -0.90), (1, -0.90), (-1, 0.90), (1, 0.90)))]
    lengths = [-0.94, -0.70, -0.42, -0.10, 0.22, 0.52, 0.76, 0.96]
    parts.append(cloth_between([(-apart, y, high + 0.036) for y in lengths], [(apart, y, high + 0.036) for y in lengths], "sacking", 12, 4, 0.13))
    parts += [remains.lashing((side * apart, y, high), (0, 1, 0), 0.040, 0.09, 20 + index, 5) for index, (side, y) in enumerate(((-1, -0.62), (1, -0.55), (-1, 0.05), (1, 0.12), (-1, 0.66), (1, 0.70)))]
    parts.append(remains.rag(((apart + 0.03, 0.30, high + 0.02), (apart + 0.03, 0.62, high + 0.02)), 0.19, "bandage", 30, 3, 3, 0.02, out=(1, 0, 0)))
    return Prop(parts, 256, mud=0.3, shade_reach=0.25, stains=(Stain("blood", (0.05, 0.15, 0.30), (0.22, 0.42, 0.12)), Stain("blood", (-0.05, -0.55, 0.30), (0.14, 0.22, 0.10))))
