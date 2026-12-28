"""Two houses that fighters go into which fit no hexes, for battles without them: a round one under a cone of straw, and a crooked inn of three rooms, no two of its walls square to each other. Each is a lower half and a top; the farmhouse's door hangs in their doorways."""
import numpy as np

import remains
from farmhouse import chimney
from forms import ball
from goods import barrel, crate
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from planned import Opening, Plan, Side, Spot, Standing, lower_half, planks, upper_half, wider
from roofs import ridge_spikes
from sculpted import sculpted
from straw import tufts
from tall_farmhouse import stool, stored, straw_bed
from timber import beam, shingled
from walls import FRONT, crooked, facing
from wallwork import CUT, EAVE

SIDES, ROUND = 16, 3.35
"""How many walls the round house has, and how far they are from its middle."""
STOOL = (0.42, 0.42, 0.52)


def ring(radius: float, count: int = SIDES) -> list[Spot]:
    """The corners of a ring of walls this far from its middle, one of them right at the front, against the clock from its left end."""
    turns = (np.arange(count) - 0.5) * 2 * np.pi / count - np.pi / 2
    return [(round(float(radius / np.cos(np.pi / count) * np.cos(turn)), 4), round(float(radius / np.cos(np.pi / count) * np.sin(turn)), 4)) for turn in turns]


def fire_pit(seed: int) -> list[Part]:
    """A fire within a ring of stones, and a pot over it on three poles."""
    parts = [beam((0.44 * np.cos(turn - 0.24), 0.44 * np.sin(turn - 0.24), 0.08), (0.44 * np.cos(turn + 0.24), 0.44 * np.sin(turn + 0.24), 0.08), 0.20, 0.19, "rock", seed + index, (0, 0, 1), 0, 0.10, 0) for index, turn in enumerate(np.arange(10) * 2 * np.pi / 10)]
    embers = [ball((0, 0, 0), (0.30, 0.30, 0.08), ("prop",), "coals"), ball((0.05, 0.08, 0.02), (0.15, 0.16, 0.08), ("prop",), "coals", melt=0.06)]
    parts += [sculpted(embers, 0.05, 130, (0, 0, 0.07), seed=seed + 12)]
    parts += [beam((0.30 * np.cos(turn), 0.30 * np.sin(turn), 0.12), (-0.10 * np.cos(turn), -0.10 * np.sin(turn), 0.20), 0.09, 0.08, "charred", seed + 14 + index, (0, 0, 1), cuts=0, ends=("broken", "broken")) for index, turn in enumerate((0.4, 2.3, 4.1))]
    parts += [pole([(0.52 * np.cos(turn), 0.52 * np.sin(turn), 0), (0.02 * np.cos(turn), 0.02 * np.sin(turn), 1.42), (-0.10 * np.cos(turn), -0.10 * np.sin(turn), 1.66)], [0.030, 0.026, 0.020], "dark_wood", 5, seed=seed + 20 + index) for index, turn in enumerate((1.1, 3.2, 5.3))]
    parts += remains.chain([(0, 0, 1.42), (0, 0, 0.86)], 0.07, seed + 24)
    return parts + [lathe([(0.06, 0.38), (0.20, 0.41), (0.255, 0.53), (0.22, 0.68), (0.24, 0.73)], "iron", 12, seed=seed + 26), lathe([(0.215, 0.665), (0.0, 0.665)], "gore", 12, seed=seed + 27), remains.skull((0.06, 0.03, 0.70), 0.18, (30, 20, 40), False, 180, seed=seed + 28)]


def chest_beside(seed: int) -> list[Part]:
    """A crate and a barrel side by side, for a wall."""
    return all_moved(stored(crate(), 0.80, 6), (-0.42, 0, 0)) + all_moved(stored(barrel(), 0.84, seed), (0.42, 0.02, 0))


ROUND_HOUSE = Plan(
    outer=tuple(Side(start, end, {0: (Opening("door"),), 3: (Opening("window"),), 6: (Opening("window"),), 9: (Opening("door"),), 12: (Opening("window"),)}.get(index, ())) for index, (start, end) in enumerate(zip(ring(ROUND), ring(ROUND)[1:] + ring(ROUND)[:1]))),
    rooms=(tuple(ring(ROUND)),),
    standing=(Standing(fire_pit(2000), (1.0, 1.0, 1.0), (0, 0.15)), Standing(chest_beside(25), (1.7, 0.8, 0.95), (-1.87, -1.87), 135), Standing(stool((0, 0, 0), 2070), STOOL, (1.15, -1.45))),
)
ROUND_BENT = {"warp": crooked((0.012, 0.0), 0.0, (0.0, 9.0), ROUND, 0.03, 83), "keeps_middle": True}
"""How the round house has bent with age, both halves alike, so that they meet."""


def round_house() -> Prop:
    parts = lower_half(ROUND_HOUSE, 2100) + planks(ROUND_HOUSE.rooms[0], 12, 2080)
    parts += all_moved(straw_bed(2060), (1.55, 1.75, 0.02), turned((0, 0, -42)))
    stains = (Stain("soot", (0, 0.15, 0.1), (0.9, 0.9, 0.3)), Stain("blood", (1.3, 1.5, 0.05), (0.6, 0.5, 0.2)), Stain("blood", (0.62, -ROUND - 0.1, 0.8), (0.3, 0.35, 0.6)))
    return Prop(parts, 2048, mud=0.45, moss=0.2, shade_reach=0.6, stains=stains, **ROUND_BENT)


def round_house_top() -> Prop:
    """What is over a man's chest: daub between black posts, under a cone of rotten straw whose poles stick out where the smoke goes."""
    parts = upper_half(ROUND_HOUSE, EAVE - 0.15, 3800)
    parts += tufts([(3.62, 2.06), (3.12, 2.62), (2.46, 3.28), (1.74, 3.98), (1.02, 4.62), (0.40, 5.12)], 44, 3750)
    # The straw under the straw, which has thinned out, but lets nobody see through it.
    parts.append(lathe([(3.50, 2.02), (0.36, 4.98)], "charred", SIDES, seed=3740))
    parts += [pole([(0.62 * np.cos(turn), 0.62 * np.sin(turn), 4.75), (-0.30 * np.cos(turn + 0.2), -0.30 * np.sin(turn + 0.2), 5.95)], [0.055, 0.030], "charred", 5, seed=3760 + index) for index, turn in enumerate(np.arange(5) * 2 * np.pi / 5 + 0.3)]
    parts += remains.beast_skull((0.0, -ROUND - 0.30, 2.62), 0.72, (-14, 0, 0), 420, 3770)
    stains = (Stain("soot", (0, 0, 5.2), (0.9, 0.9, 0.8)), *[Stain("soot", (*side.wall.foot[:2] * 1.02, 1.95), (0.45, 0.45, 0.5)) for side in ROUND_HOUSE.outer if side.edges("window")])
    return Prop(parts, 2048, mud=0, moss=0.45, shade_reach=0.8, stains=stains, **ROUND_BENT)


A, P, B, C, Q, D, E, F, G = (-4.6, -3.4), (0.1, -3.4), (1.2, -3.4), (4.9, -1.2), (4.55, 1.2), (4.2, 3.6), (0.2, 4.4), (-0.4, 1.0), (-5.0, 1.6)
"""The inn's corners, from the left end of its front against the clock; P is where the wall between its taproom and the kitchen meets the front, Q where the one before the back room meets the right end."""


def long_table(seed: int) -> list[Part]:
    """A table on trestles, with what is left of a feast."""
    parts = [beam((-0.95, y, 0.76), (0.95, y + 0.01, 0.76), 0.24, 0.055, "wood", seed + index, (0, 0, 1), 0.003, 0.05) for index, y in enumerate((-0.25, 0.0, 0.25))]
    parts += [beam((side * 0.66, y, 0), (side * 0.66, -y * 0.4, 0.74), 0.09, 0.08, "dark_wood", seed + 4 + side + index * 3, (1, 0, 0), cuts=0) for side in (-1, 1) for index, y in enumerate((-0.32, 0.32))]
    parts += [remains.skull((-0.42, 0.10, 0.89), 0.22, (0, 0, 24), True, 220, seed=seed + 12), remains.bone((0.02, -0.18, 0.81), (0.34, -0.06, 0.81), 0.022, seed + 13), remains.bone((0.10, 0.16, 0.81), (0.30, 0.02, 0.82), 0.018, seed + 14)]
    parts += [lathe([(0.050, 0.0), (0.060, 0.11), (0.052, 0.13)], paint, 8, (x, y, 0.79), seed=seed + 15 + index) for index, (x, y, paint) in enumerate(((0.62, 0.16, "cob"), (0.48, -0.22, "wood"), (-0.70, -0.20, "cob")))]
    return parts + remains.candle((0.16, 0.02, 0.79), 0.15, 0.030, seed + 20) + remains.candle((-0.10, 0.24, 0.79), 0.08, 0.028, seed + 21)


def bar(seed: int) -> list[Part]:
    """Barrels lying in wait along a wall."""
    return [part for index, x in enumerate((-0.86, 0.0, 0.86)) for part in all_moved(stored(barrel(), (0.92, 0.84, 0.90)[index], seed + 50 * index), (x, 0, 0))]


def inn_hearth(seed: int) -> list[Part]:
    """A wide hearth in front of a chimney's breast, still hot."""
    parts = [beam((side * 0.66, 0, 0), (side * 0.66, 0, CUT), 0.24, 0.60, "masonry_up", seed + side, FRONT, 0, 0.03, 1) for side in (-1, 1)]
    parts += [panel([(-0.78, 0), (0.78, 0), (0.78, CUT), (-0.78, CUT)], 0.06, "charred", (0, 0.26, 0), facing(FRONT), seed + 3), beam((-0.76, -0.02, 0.07), (0.76, -0.02, 0.07), 0.66, 0.14, "rock", seed + 4, (0, 0, 1), 0, 0.04, 1)]
    parts += [beam((-0.82, -0.24, 0.94), (0.82, -0.24, 0.95), 0.22, 0.18, "dark_wood", seed + 5, FRONT, 0.004, 0.05), beam((-0.76, 0.02, CUT - 0.05), (0.76, 0.02, CUT - 0.05), 0.56, 0.10, "masonry", seed + 6, (0, 0, 1), 0, 0.03, 1)]
    parts += [sculpted([ball((0, 0, 0), (0.36, 0.17, 0.10), ("prop",), "coals"), ball((0.12, 0.02, 0), (0.15, 0.12, 0.10), ("prop",), "coals", melt=0.06)], 0.05, 130, (0, -0.02, 0.18), seed=seed + 7)]
    return parts + [beam((-0.26, -0.10, 0.22), (0.24, 0.10, 0.26), 0.10, 0.09, "charred", seed + 8, (0, 0, 1), cuts=0, ends=("broken", "broken")), remains.skull((0.40, -0.14, CUT + 0.10), 0.21, (0, 0, 8), True, 220, seed=seed + 9)] + remains.candle((-0.44, -0.12, CUT), 0.16, 0.030, seed + 10)


INN = Plan(
    outer=(
        Side(A, B, (Opening("window", -1.9), Opening("door", -0.55))),
        Side(B, C, (Opening("window", 0.35),)),
        Side(C, D, (Opening("door", -1.25), Opening("window", 1.15))),
        Side(D, E, (Opening("window", 0.1),)),
        Side(E, F),
        Side(F, G, (Opening("window", 0.2),)),
        Side(G, A),
    ),
    rooms=((A, P, F, G), (P, B, C, Q, F), (F, Q, D, E)),
    inner=(Side(F, P, (Opening("door", 0.55),)), Side(Q, F, (Opening("door", 0.7),))),
    standing=(
        Standing(inn_hearth(4000), (1.7, 0.62, 1.2), (-4.42, -0.95), 94.6),
        Standing(long_table(4040), (1.9, 0.75, 0.8), (-2.10, -0.75), -8),
        Standing(stool((0, 0, 0), 5750), STOOL, (-1.65, -1.40)),
        Standing(stool((0, 0, 0), 5760), STOOL, (-2.60, -0.10), 70),
        Standing(bar(30), (2.5, 0.75, 0.95), (0.45, 2.76), 80),
        Standing(chest_beside(31), (1.7, 0.8, 0.95), (2.95, 0.64), -2.3),
    ),
)
INN_BENT = {"warp": crooked((0.0, 0.010), 0.0, (0.0, 9.0), 5.0, 0.04, 89), "keeps_middle": True}
RIDGE_ENDS = ((-3.0, -0.95, 4.25), (1.95, -0.45, 4.85), (2.05, 2.25, 4.65))
"""Its roof's ridge, from over the taproom to over the kitchen and on to the back room: how far to the right, to the back and how high."""
OVERHANG, EAVES = 0.42, 2.20


def crooked_inn() -> Prop:
    parts = lower_half(INN, 4100)
    for room, along, seed in zip(INN.rooms, (3, 80, -8), (5400, 5500, 5600)):
        parts += planks(room, along, seed, "wood" if along != 80 else "pale_wood")
    parts += all_moved(straw_bed(5700), (3.0, -1.52, 0.02), turned((0, 0, 30.7)))
    stains = (Stain("soot", (-4.4, -0.95, 0.8), (0.6, 0.8, 0.6)), Stain("blood", (-1.9, -0.5, 0.0), (0.9, 0.5, 0.15)), Stain("blood", (3.0, -1.4, 0.05), (0.6, 0.4, 0.2)), Stain("blood", (-1.6, -3.5, 0.8), (0.35, 0.3, 0.6)))
    return Prop(parts, 2048, mud=0.45, moss=0.2, shade_reach=0.6, stains=stains, **INN_BENT)


def crooked_inn_top() -> Prop:
    """What is over a man's chest: plaster between black timbers, and one roof of split shingles over all of it, hipped at every end."""
    parts = upper_half(INN, EAVE, 5800)
    over_tap, over_kitchen, over_back = RIDGE_ENDS
    # Which place on the ridge the roof rises to from either end of each eave.
    rises = ((over_tap, over_kitchen), (over_kitchen, over_kitchen), (over_kitchen, over_back), (over_back, over_back), (over_back, over_kitchen), (over_kitchen, over_tap), (over_tap, over_tap))
    eaves = [(*spot, EAVES) for spot in wider([side.start for side in INN.outer], OVERHANG)]
    for index, (left, right) in enumerate(rises):
        ends = (eaves[index], eaves[(index + 1) % len(eaves)])
        along = np.subtract(ends[1], ends[0]) / np.linalg.norm(np.subtract(ends[1], ends[0]))
        top = tuple(tuple(np.array(place) + along * off) for place, off in ((left, -0.04), (right, 0.04)))
        parts += shingled(top, ends, 9, "shingle", 6800 + index * 20, 0.06, max(4, int(np.linalg.norm(np.subtract(ends[1], ends[0])) / 0.55)), {0: ((4, 6), (4, 7), (5, 6), (5, 7), (3, 6)), 5: ((3, 3), (4, 3))}.get(index, ()))
        parts.append(beam(np.add(ends[0], (0, 0, 0.04)), np.add(left, (0, 0, 0.05)), 0.20, 0.10, "dark_wood", 6990 + index, (0, 0, 1), 0.004, 0.06, 2))
        parts.append(beam(np.add(ends[0], (0, 0, -0.06)), np.add(ends[1], (0, 0, -0.06)), 0.14, 0.06, "dark_wood", 7000 + index, (0, 0, 1), 0.004, 0.06, 2))
    # The dark under the holes.
    parts.append(beam((-2.3, -1.55, 3.05), (1.6, -1.55, 3.10), 1.3, 0.05, "pit", 7020, (0, 0, 1), 0, 0, 0))
    parts += [part for index, (start, end) in enumerate(zip(RIDGE_ENDS, RIDGE_ENDS[1:])) for part in ridge_spikes(np.add(start, (0, 0, 0.08)), np.add(end, (0, 0, 0.08)), (11, 6)[index], 0.30, 7040 + index * 20)]
    parts += all_moved(chimney(CUT, 5.35, 7100), (-4.30 - 3.18, -0.95 + 1.0392, 0))
    front = Side(A, B).wall
    parts += remains.beast_skull(tuple(front.foot + front.axes @ (-0.55, 2.62, 0.30)), 0.76, (-18, 0, 0), 420, 7120)
    parts += hanging_sign(7140)
    stains = (Stain("soot", (-4.3, -0.95, 5.1), (0.7, 0.7, 0.8)), Stain("soot", (-3.6, -3.4, 1.95), (0.5, 0.3, 0.5)), Stain("blood", (-2.25, -3.5, 2.3), (0.5, 0.3, 0.25)))
    return Prop(parts, 2048, mud=0, moss=0.4, shade_reach=0.8, stains=stains, **INN_BENT)


def hanging_sign(seed: int) -> list[Part]:
    """The inn's sign on an iron arm: a board with a hand nailed to it."""
    foot = np.array((1.02, -3.5, 2.34), np.float32)
    parts = [beam(foot, foot + (0, -0.92, 0.04), 0.05, 0.05, "iron", seed, (0, 0, 1), 0, 0.04, 0), beam(foot + (0, 0, -0.42), foot + (0, -0.55, 0.0), 0.035, 0.035, "iron", seed + 1, (0, 0, 1), 0, 0.04, 0)]
    parts += [part for index, off in enumerate((-0.28, -0.78)) for part in remains.chain([foot + (0, off, 0.0), foot + (0, off, -0.18)], 0.05, seed + 2 + index)]
    parts += [beam(foot + (0, -0.24, high), foot + (0, -0.82, high - 0.01), 0.17, 0.045, "wood", seed + 6 + index, (1, 0, 0), 0.004, 0.06, 0, ("sawn", "broken")) for index, high in enumerate((-0.27, -0.44, -0.61))]
    return parts + remains.claw(tuple(foot + (0.05, -0.53, -0.50)), 0.17, (0, 0, 90), 0.5, seed + 12)
