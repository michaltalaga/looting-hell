"""A farmhouse with an upper floor and a cellar that fighters go into, in four props besides the door of the farmhouse it is made like: the lower half of its ground floor, with the stairs up and those down through a hole in the ground; its upper floor, with what of the walls is under it; its top; and its cellar.

Its walls stand as the farmhouse's do. The game's rules know its stairs too from the content: both lead up to the left
along the outer row of hexes, two hexes long, those up at the front, those out of the cellar at the back. The game shows
the cellar without anything above it, so that is a prop on a floor of its own."""
import numpy as np

import remains
from farmhouse import ACROSS, BACK, CHIMNEY_AT, DEEP, ENDS, FRONT, LONG, RIDGE, ROW, SIDES, WINDOW_AT, chimney, dresser, gable, hearth, high_walls, low_walls, wall_of
from goods import barrel, crate
from part import Part, Prop, Stain, all_moved, larger, panel, pole, turned
from roofs import ridge_spikes, roof
from timber import beam, boards
from walls import LEFT, RIGHT, crooked, facing
from wallwork import CUT, EAVE, THICK, WINDOW, infill, square

STOREY = 2.4
"""How far apart its floors are."""
FLIGHT, FLIGHT_WIDE, STEPS = 2 * ACROSS, 0.90, 8
STAIRS_AT = 2 * ROW
"""How far from the middle of the house its stairs are, those up toward its front, those out of the cellar toward its back."""
WINDOWS_UP = tuple((middle * WINDOW_AT - WINDOW / 2, middle * WINDOW_AT + WINDOW / 2) for middle in (-1, 0, 1))
RAIL = 0.90
LEANING = {"warp": crooked((0.0, 0.0), 0.24, (STOREY + EAVE + 0.4, STOREY + RIDGE), LONG, 0.03, 67), "keeps_middle": True}
"""How the house has bent with age: all of it alike, so that its props meet."""


def tall_farmhouse() -> Prop:
    """The lower half of its ground floor: walls to a man's chest, the hearth and a dresser, and both flights of stairs."""
    parts = low_walls(seed=600) + hearth(LONG - THICK / 2, -ROW) + dresser(-LONG + THICK / 2, ROW)
    parts += stairs(-STAIRS_AT, 0, 800) + banister(-STAIRS_AT, 0, 830)
    parts += stairs(STAIRS_AT, -STOREY, 840) + stairwell(STAIRS_AT, 870) + balustrade(STAIRS_AT, 0, 880)
    stains = (Stain("soot", (LONG - 0.2, -ROW, 0.95), (0.5, 0.7, 0.5)), Stain("blood", (0.2, STAIRS_AT, -0.8), (0.5, 0.35, 0.7)), Stain("blood", (LONG + 0.1, 0.62, 0.8), (0.3, 0.35, 0.6)))
    return Prop(parts, 2048, mud=0.45, moss=0.2, shade_reach=0.6, stains=stains, hole=(FLIGHT / 2, FLIGHT_WIDE / 2), hole_at=(0, STAIRS_AT), **LEANING)


def tall_farmhouse_upper() -> Prop:
    """Its upper floor, with the walls under it from a man's chest up: a chest, a bed of straw, and somebody's washing."""
    parts = high_walls(top=STOREY, seed=900) + all_moved(low_walls(WINDOWS_UP, has_doors=False, foot=0, seed=1000), (0, 0, STOREY)) + chimney(CUT, STOREY + CUT, 1190)
    parts += floor_round_stairs(1200) + balustrade(-STAIRS_AT, STOREY, 1260)
    parts += all_moved(straw_bed(1300), (2.45, STAIRS_AT - 0.02, STOREY)) + all_moved(stored(crate(), 0.95, 12), (-LONG + 0.52, ROW, STOREY)) + all_moved(stored(barrel(), 0.90, 40), (-LONG + 0.48, -ROW + 0.1, STOREY))
    parts += remains.candle((LONG - 0.44, ROW + 0.16, STOREY + 0.52), 0.14, 0.030, 1320) + stool((LONG - 0.42, ROW, STOREY), 1330)
    stains = (Stain("blood", (1.9, STAIRS_AT - 0.1, STOREY), (0.7, 0.4, 0.2)), Stain("blood", (-1.7, -STAIRS_AT + 0.2, STOREY), (0.6, 0.5, 0.2)), Stain("soot", (*CHIMNEY_AT, STOREY + 0.6), (0.6, 0.6, 0.7)))
    return Prop(parts, 2048, mud=0, moss=0.15, shade_reach=0.6, stains=stains, **LEANING)


def tall_farmhouse_top() -> Prop:
    """What is over a man's chest on the upper floor: plaster between black timbers, gables with an ox's skull, and a roof of split shingles, some gone."""
    walls = high_walls(WINDOWS_UP, has_doors=False, seed=1400) + [part for number, out in enumerate(ENDS) for part in gable(out, 1540 + number * 30)]
    parts = all_moved(walls, (0, 0, STOREY)) + chimney(STOREY + CUT, STOREY + 5.15, 1600)
    parts += roof(LONG + 0.40, DEEP + 0.44, STOREY + EAVE - 0.40, STOREY + RIDGE, 9, "shingle", 1610, ((3, 3), (3, 4), (4, 3), (4, 4), (5, 4)), 14)
    parts += [beam((-2.35, -1.30, STOREY + 3.02), (-0.95, -1.30, STOREY + 3.02), 1.1, 0.05, "pit", 1630, (0, 0, 1), 0, 0, 0)]
    parts += ridge_spikes((-LONG - 0.35, 0, STOREY + RIDGE + 0.05), (LONG + 0.35, 0, STOREY + RIDGE + 0.05), 13, 0.30, 1640)
    stains = (Stain("soot", (*CHIMNEY_AT, STOREY + 4.9), (0.7, 0.7, 0.8)), *[Stain("soot", (end * LONG, y, STOREY + 1.95), (0.3, 0.45, 0.5)) for end, y in ((1, WINDOW_AT), (1, 0), (-1, -WINDOW_AT))])
    return Prop(parts, 2048, mud=0, moss=0.45, shade_reach=0.8, stains=stains, **LEANING)


def tall_farmhouse_cellar() -> Prop:
    """Its cellar, on its own floor: flags, walls of rough stone to a man's chest with the earth behind them, and the stairs out."""
    parts = flags(1700) + stairs(STAIRS_AT, 0, 1750) + banister(STAIRS_AT, 0, 1780)
    for number, out in enumerate((*SIDES, *ENDS)):
        wall = wall_of(out)
        axes, foot, half = wall.axes, wall.foot, wall.half
        parts.append(infill(wall, square(-half - THICK, half + THICK, -0.05, CUT), 1790 + number, "masonry", THICK + 0.04))
        # The earth lies behind the walls, along the sides past the corners, so that no two banks lie in each other.
        reach = half + (0.96 if number < len(SIDES) else 0.10)
        parts.append(beam(foot + axes @ (-reach, CUT - 0.12, 0.55), foot + axes @ (reach, CUT - 0.12, 0.55), 0.92, 0.20, "soil", 1800 + number, (0, 0, 1), 0.004, 0.05, 5))
    parts += [part for index, side in enumerate((-1, 1)) for part in all_moved(stored(barrel(), (1.0, 0.92)[index], 60 + 95 * index), (LONG - 0.50, side * ROW, 0))]
    parts += all_moved(shelf(1820), (-LONG + 0.10, -ROW, 0)) + all_moved(stored(crate(), 0.92, -8), (-LONG + 0.52, ROW, 0))
    parts += shackled((0, -DEEP + 0.10), 1860)
    stains = (Stain("blood", (0, -DEEP + 0.5, 0.1), (0.7, 0.6, 0.9)), Stain("blood", (-2.0, 0.3, 0), (0.8, 0.5, 0.2)), Stain("soot", (-1.4, -DEEP, 0.9), (0.3, 0.3, 0.5)))
    return Prop(parts, 2048, crooked((0.0, 0.0), 0.0, (0.0, 9.0), LONG, 0.03, 71), mud=0.25, moss=0.35, shade_reach=0.6, stains=stains, keeps_middle=True)


def stairs(y: float, foot: float, seed: int) -> list[Part]:
    """A flight up to the left along a row of hexes, from this height a storey up: each step as high as somebody's feet are halfway over it."""
    rise, run = STOREY / STEPS, FLIGHT / STEPS
    treads = [beam((FLIGHT / 2 - run * (step + 0.5), y - FLIGHT_WIDE / 2 + 0.03, foot + rise * (step + 0.5) - 0.03), (FLIGHT / 2 - run * (step + 0.5), y + FLIGHT_WIDE / 2 - 0.03, foot + rise * (step + 0.5) - 0.03), run + 0.05, 0.065, "wood", seed + step, (0, 0, 1), 0.004, 0.05, 0) for step in range(STEPS)]
    risers = [panel(square(-FLIGHT_WIDE / 2 + 0.06, FLIGHT_WIDE / 2 - 0.06, -rise, 0), 0.02, "pit", (FLIGHT / 2 - run * step - 0.03, y, foot + rise * (step + 0.5) - 0.05), facing(RIGHT), seed + 20) for step in range(STEPS)]
    strings = [beam((FLIGHT / 2 + 0.02, y + side * (FLIGHT_WIDE / 2 - 0.02), foot + 0.02), (-FLIGHT / 2, y + side * (FLIGHT_WIDE / 2 - 0.02), foot + STOREY - 0.12), 0.26, 0.07, "dark_wood", seed + 12 + side, (0, side, 0), 0.003, 0.05) for side in (-1, 1)]
    return treads + risers + strings


def banister(y: float, foot: float, seed: int) -> list[Part]:
    """The rail beside the lower half of a flight, on the side of the room; over that the floor it leads to has its own."""
    beside, half = y - np.sign(y) * (FLIGHT_WIDE / 2 + 0.02), FLIGHT / 2
    posts = [beam((x, beside, foot + low), (x, beside, foot + low + RAIL + 0.04), 0.09, 0.09, "dark_wood", seed + index, cuts=0) for index, (x, low) in enumerate(((half - 0.04, 0.0), (0.04, STOREY / 2 - 0.05)))]
    return posts + [beam((half, beside, foot + RAIL), (0, beside, foot + STOREY / 2 + RAIL), 0.10, 0.07, "wood", seed + 4, (0, 0, 1), 0.006, 0.06)]


def balustrade(y: float, floor: float, seed: int) -> list[Part]:
    """The rail round the hole that stairs come up through: along the side of the room, and across the end over their foot."""
    inner, outer, half = y - np.sign(y) * (FLIGHT_WIDE / 2 + 0.05), y + np.sign(y) * (FLIGHT_WIDE / 2 - 0.02), FLIGHT / 2 + 0.04
    posts = [beam((x, at, floor - 0.05), (x, at, floor + RAIL + 0.05), 0.09, 0.09, "dark_wood", seed + index, cuts=0) for index, (x, at) in enumerate(((-half, inner), (0, inner), (half, inner), (half, outer)))]
    rails = [beam(start, end, wide, 0.05, "wood", seed + 6 + index, (0, 0, 1) if index % 2 == 0 else (0, -1, 0), 0.006, 0.06) for index, (start, end, wide) in enumerate((((-half, inner, floor + RAIL), (half, inner, floor + RAIL), 0.09), ((-half, inner, floor + 0.46), (half, inner, floor + 0.44), 0.08), ((half, inner, floor + RAIL), (half, outer, floor + RAIL), 0.09)))]
    return posts + rails + [beam((half, inner, floor + 0.45), (half, outer, floor + 0.46), 0.08, 0.05, "wood", seed + 10, (1, 0, 0), 0.006, 0.06, 0)]


def stairwell(y: float, seed: int) -> list[Part]:
    """What is seen of the cellar down the hole: stone under the outer wall, the thickness of the floor, and the dark."""
    half, side = FLIGHT / 2, np.sign(y)
    outer, inner = y + side * (FLIGHT_WIDE / 2 + 0.03), y - side * (FLIGHT_WIDE / 2 + 0.03)
    parts = [panel(square(-half - 0.1, half + 0.1, -STOREY, 0.0), 0.05, "masonry", (0, outer, 0), facing((0, -side, 0)), seed)]
    parts += [panel(square(-half - 0.1, half + 0.1, low, high), 0.05, paint, (0, inner, 0), facing((0, side, 0)), seed + 1) for low, high, paint in ((-0.26, 0.0, "masonry"), (-STOREY, -0.26, "pit"))]
    parts += [panel(square(-FLIGHT_WIDE / 2, FLIGHT_WIDE / 2, low, high), 0.05, paint, (half + 0.03, y, 0), facing(LEFT), seed + 3) for low, high, paint in ((-0.26, 0.0, "masonry"), (-STOREY, -0.26, "pit"))]
    parts += [panel(square(-half, half, -FLIGHT_WIDE / 2, FLIGHT_WIDE / 2), 0.05, "pit", (0, y, -STOREY + 0.02), np.eye(3, dtype=np.float32), seed + 5)]
    # A frame of beams round the hole, level with the floor.
    return parts + [beam((-half, at, -0.035), (half, at, -0.035), 0.12, 0.09, "dark_wood", seed + 6 + index, (0, 0, 1), 0.003, 0.05) for index, at in enumerate((inner, outer))] + [beam((side_x * (half + 0.03), inner, -0.035), (side_x * (half + 0.03), outer, -0.035), 0.12, 0.09, "dark_wood", seed + 9 + side_x, (0, 0, 1), 0.003, 0.05) for side_x in (-1, 1)]


def floor_round_stairs(seed: int) -> list[Part]:
    """The upper floor's boards, from the front wall to the back one, but where the stairs come up; and the beam that carries them there."""
    front, back, half, hole = -DEEP + THICK / 2, DEEP - THICK / 2, FLIGHT / 2, -STAIRS_AT + FLIGHT_WIDE / 2 + 0.02
    made = []
    for index, (left, right, near, count) in enumerate(((-LONG + THICK / 2, -half, front, 8), (-half, half, hole, 8), (half, LONG - THICK / 2, front, 8))):
        made += boards((left, near, STOREY - 0.025), (right - left, 0, 0), (0, back - near, 0), count, 0.05, "wood", seed + index * 9, 0.0, 0.03)
    # The dark between the boards.
    made += [panel(square(left, right, near, back), 0.02, "pit", (0, 0, STOREY - 0.07), np.eye(3, dtype=np.float32), seed + 40) for left, right, near in ((-LONG, -half, front), (-half, half, hole), (half, LONG, front))]
    made += [beam((-half - 0.1, hole - 0.05, STOREY - 0.12), (half + 0.1, hole - 0.05, STOREY - 0.12), 0.20, 0.12, "dark_wood", seed + 50, BACK)]
    return made + [beam((x, front, STOREY - 0.12), (x, hole, STOREY - 0.12), 0.20, 0.12, "dark_wood", seed + 52 + index, (1 if x < 0 else -1, 0, 0)) for index, x in enumerate((-half - 0.05, half + 0.05))]


def flags(seed: int) -> list[Part]:
    """The cellar's floor: slabs of stone, none quite level with the next."""
    rng = np.random.default_rng(seed)
    across, deep = 6, 5
    wide, long = 2 * LONG / across, 2 * DEEP / deep
    made = []
    for row in range(deep):
        shift = rng.uniform(-0.25, 0.25)
        for column in range(across + 1):
            left, right = (np.clip(-LONG + (column + step) * wide + shift - wide / 2, -LONG, LONG) for step in (0, 1))
            if right - left < 0.1:
                continue
            middle, lies = -DEEP + (row + 0.5) * long, rng.uniform(-0.042, -0.030)
            made.append(beam((left + 0.012, middle, lies), (right - 0.012, middle, lies), long - 0.024, 0.10, "rock", seed + row * 10 + column, (0, 0, 1), 0, 0.02, 0))
    return made + [panel(square(-LONG, LONG, -DEEP, DEEP), 0.02, "soil", (0, 0, -0.0185), np.eye(3, dtype=np.float32), seed + 90)]


def stored(prop: Prop, size: float, turn: float) -> list[Part]:
    """What a yard's prop is made of, standing in a house, turned and as large as fits there."""
    return all_moved([larger(part, size) for part in prop.parts], turn=turned((0, 0, turn)))


def straw_bed(seed: int) -> list[Part]:
    """Straw strewn to lie on, a blanket over it: flat enough to be walked over."""
    rng = np.random.default_rng(seed)
    straws = []
    for index in range(26):
        x, y, turn = rng.uniform(-0.85, 0.85), rng.uniform(-0.30, 0.30), rng.uniform(-0.5, 0.5)
        way = np.array((np.cos(turn), np.sin(turn), 0)) * 0.24
        straws.append(beam(np.array((x, y, 0.02)) - way, np.array((x, y, 0.03)) + way, 0.14, 0.025, "thatch", seed + index, (0, 0, 1), 0.02, 0.1, 0, ("broken", "broken")))
    blanket = [beam((-0.55, -0.02, 0.055), (0.60, 0.06, 0.055), 0.56, 0.02, "red_cloth", seed + 40, (0, 0, 1), 0.02, 0.12, 4)]
    return straws + blanket + [beam((0.72, -0.20, 0.06), (0.74, 0.22, 0.06), 0.26, 0.07, "sacking", seed + 41, (0, 0, 1), 0.01, 0.1, 1)]


def stool(at: tuple[float, float, float], seed: int) -> list[Part]:
    """A stool of three legs."""
    x, y, z = at
    legs = [beam((x + 0.17 * np.cos(angle), y + 0.17 * np.sin(angle), z), (x + 0.09 * np.cos(angle), y + 0.09 * np.sin(angle), z + 0.47), 0.05, 0.05, "dark_wood", seed + index, cuts=0) for index, angle in enumerate((0.4, 2.5, 4.6))]
    return legs + [beam((x - 0.02, y - 0.19, z + 0.49), (x + 0.02, y + 0.19, z + 0.49), 0.34, 0.055, "wood", seed + 4, (0, 0, 1), 0.004, 0.08)]


def shelf(seed: int) -> list[Part]:
    """Shelves against the wall at the left, with those who are kept here: heads, and jars of what was in them."""
    half, deep = 0.50, 0.36
    parts = [beam((deep / 2, side * half, 0), (deep / 2, side * half, 1.26), deep, 0.05, "dark_wood", seed + side, (0, side, 0), 0.002, 0.04, 0) for side in (-1, 1)]
    parts += [beam((deep / 2, -half, high), (deep / 2, half, high), deep, 0.045, "wood", seed + 3 + index, (0, 0, 1), 0.003, 0.04, 0) for index, high in enumerate((0.16, 0.66, 1.18))]
    parts += [remains.skull((deep / 2, y, high), size, (0, 0, 90 + turn), jaw, 200, seed=seed + index) for index, (y, high, size, turn, jaw) in enumerate(((-0.30, 0.78, 0.22, 12, False), (0.02, 0.78, 0.22, -20, True), (0.32, 0.28, 0.21, 8, False), (0.26, 1.30, 0.23, -8, True)))]
    parts += [pole([(deep / 2, y, high), (deep / 2, y, high + tall)], [0.075, 0.062], paint, 9, seed=seed + 20 + index) for index, (y, high, tall, paint) in enumerate(((0.33, 0.68, 0.20, "cob"), (-0.28, 0.18, 0.24, "cob"), (-0.08, 0.18, 0.18, "gore"), (-0.26, 1.20, 0.19, "cob")))]
    return parts + remains.candle((deep / 2 + 0.04, 0.02, 1.20), 0.13, 0.03, seed + 30)


def shackled(at: tuple[float, float], seed: int) -> list[Part]:
    """What is left of somebody chained to the front wall, between two hexes, so in nobody's way."""
    x, y = at
    parts = [part for side in (-1, 1) for part in remains.chain([(x + side * 0.34, y, 1.00), (x + side * 0.30, y + 0.05, 0.72), (x + side * 0.28, y + 0.07, 0.52)], 0.075, seed + side)]
    parts += remains.ribs((x, y + 0.10, 0.24), 0.36, (-70, 0, 0), 5, seed + 5)
    parts += [remains.skull((x + 0.05, y + 0.13, 0.52), 0.22, (-18, 6, 170), True, 220, seed=seed + 7)]
    parts += [remains.bone((x + side * 0.28, y + 0.08, 0.50), (x + side * 0.17, y + 0.12, 0.36), 0.020, seed + 10 + side) for side in (-1, 1)]
    return parts + [remains.bone((x + side * 0.10, y + 0.12, 0.06), (x + side * 0.26, y + 0.34, 0.03), 0.024, seed + 14 + side) for side in (-1, 1)]
