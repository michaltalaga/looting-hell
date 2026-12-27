"""A farmhouse that fighters go into, in three props: its lower half, which stays; the top, which the game lifts off while somebody is inside; and the door hung in each of its two doorways.

It is made for the hexes of a battle, 1.2 m across: six of them long and five rows deep, a doorway and two windows in
the middle of a hex's side at either end, its other two walls whole. The game's rules know its walls from the content,
so what stands in the way here has to stand there too: only the hexes that the ends cut in half have anything on their floor.
A taller house is made of the same walls (`tall_farmhouse.py`)."""
import numpy as np

import remains
from forms import ball
from part import Part, Prop, Stain, lathe, panel, pole
from roofs import thatch_roof
from sculpted import sculpted
from timber import beam, boards
from walls import BACK, FRONT, LEFT, RIGHT, crooked, facing

ACROSS, ROW = 1.2, 1.0392
"""How far apart hexes are, in metres, and their rows."""
LONG, DEEP = 3 * ACROSS, 2.5 * ROW
"""From its middle to the middle of its walls."""
THICK = 0.20
FOOT, CUT, EAVE, RIDGE = 0.42, 1.12, 2.50, 4.70
"""How high its stone foot goes, its lower half, its walls and its roof."""
DOOR, LINTEL = 0.90, 2.12
WINDOW, SILL, HEAD, WINDOW_AT = 0.80, 0.95, 1.78, 2 * ROW
ENDS, SIDES = (LEFT, RIGHT), (FRONT, BACK)
LEANING = {"warp": crooked((0.0, 0.0), 0.24, (EAVE + 0.4, RIDGE), LONG, 0.03, 61), "mud": 0.45, "keeps_middle": True}
"""How the whole house has bent with age; both halves alike, so that they meet."""


def wall_of(out: tuple[int, int, int]) -> tuple[np.ndarray, np.ndarray, float]:
    """A wall's axes, the middle of its foot, and half its length."""
    at_end = out in ENDS
    return facing(out), np.array(out, np.float32) * (LONG if at_end else DEEP), DEEP if at_end else LONG


def timber(out: tuple[int, int, int], start: tuple[float, float], end: tuple[float, float], wide: float, seed: int, off: float = 0.0, thick: float = THICK + 0.06, **more: object) -> Part:
    """A beam in a wall, from one place on it to another: how far to the right as it is looked at, and how high."""
    axes, foot, _ = wall_of(out)
    return beam(foot + axes @ (*start, off), foot + axes @ (*end, off), wide, thick, "dark_wood", seed, out, 0.004, 0.05, **more)


def infill(out: tuple[int, int, int], outline: list[tuple[float, float]], seed: int, paint: str = "plaster", thick: float = THICK - 0.04) -> Part:
    axes, foot, _ = wall_of(out)
    return panel(outline, thick, paint, foot, axes, seed)


def square(left: float, right: float, low: float, high: float) -> list[tuple[float, float]]:
    return [(left, low), (right, low), (right, high), (left, high)]


def between(*openings: tuple[float, float], half: float) -> list[tuple[float, float]]:
    """What is left of a wall beside its openings, each from its left to its right, in their order."""
    edges = [-half, *(edge for opening in openings for edge in opening), half]
    return list(zip(edges[::2], edges[1::2]))


DOORWAY = (-DOOR / 2, DOOR / 2)
WINDOWS = tuple((side * WINDOW_AT - WINDOW / 2, side * WINDOW_AT + WINDOW / 2) for side in (-1, 1))


def farmhouse() -> Prop:
    """The lower half: walls to a man's chest on a foot of stone, two doorways, windows with nothing but iron in them, a hearth still hot and a dresser with what is left of supper."""
    parts = low_walls() + hearth(LONG - THICK / 2, -ROW) + dresser(-LONG + THICK / 2, ROW)
    stains = (Stain("soot", (LONG - 0.2, -ROW, 0.95), (0.5, 0.7, 0.5)), Stain("blood", (-LONG - 0.1, 0.62, 0.8), (0.3, 0.35, 0.6)), Stain("blood", (1.1, -DEEP - 0.1, 0.6), (0.6, 0.3, 0.4)))
    return Prop(parts, 2048, moss=0.2, shade_reach=0.6, stains=stains, **LEANING)


def low_walls(windows: tuple[tuple[float, float], ...] = WINDOWS, has_doors: bool = True, foot: float = FOOT, seed: int = 0) -> list[Part]:
    """A storey's walls to a man's chest, on a foot of stone this high, which an upper one doesn't have: these windows at either end, and a doorway between them, or none."""
    parts, doors = [], (DOORWAY,) * has_doors
    for number, out in enumerate((*SIDES, *ENDS)):
        _, _, half = wall_of(out)
        openings, ways_in = (sorted((*windows, *doors)), doors) if out in ENDS else ([], ())
        if foot:
            parts += [infill(out, square(left, right, -0.05, foot), seed + 1 + number, "masonry", THICK + 0.10) for left, right in between(*ways_in, half=half + (0.12 if out in SIDES else 0))]
        parts += [infill(out, square(left, right, foot, CUT), seed + 5 + number) for left, right in between(*openings, half=half)]
        parts += [infill(out, square(left, right, foot, SILL), seed + 5 + number) for left, right in openings if (left, right) not in ways_in]
        parts += [timber(out, (left, foot + 0.05), (right, foot + 0.05), 0.14, seed + 20 + number * 3) for left, right in between(*ways_in, half=half)]
        parts += [timber(out, (left, CUT - 0.05), (right, CUT - 0.05), 0.12, seed + 21 + number * 3) for left, right in between(*openings, half=half)]
    parts += [beam((x * LONG, y * DEEP, 0), (x * LONG, y * DEEP, CUT + 0.02), 0.27, 0.27, "dark_wood", seed + 40 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
    parts += [timber(out, (x, foot), (x, CUT - 0.08), 0.17, seed + 50 + index + 7 * side) for side, out in enumerate(SIDES) for index, x in enumerate((-2.4, -1.2, 0.0, 1.2, 2.4))]
    parts += [timber(out, (x, foot + 0.1), (x + 0.75 * way, CUT - 0.12), 0.12, seed + 70 + index + 5 * side, thick=THICK + 0.03) for side, out in enumerate(SIDES) for index, (x, way) in enumerate(((-3.42, 1), (3.42, -1)))]
    for number, out in enumerate(ENDS):
        parts += doorway(out, seed + 80 + number * 10) if has_doors else []
        parts += [part for side, (left, right) in enumerate(windows) for part in window(out, left, right, seed + 100 + number * 20 + side * 8)]
    return parts


def doorway(out: tuple[int, int, int], seed: int) -> list[Part]:
    """The frame a door hangs in, as high as it is, on a worn stone."""
    axes, foot, _ = wall_of(out)
    made = [timber(out, (side * (DOOR / 2 + 0.075), 0), (side * (DOOR / 2 + 0.075), LINTEL + 0.02), 0.17, seed + side, thick=THICK + 0.10) for side in (-1, 1)]
    made.append(timber(out, (-DOOR / 2 - 0.30, LINTEL + 0.10), (DOOR / 2 + 0.30, LINTEL + 0.09), 0.20, seed + 3, thick=THICK + 0.14))
    made.append(beam(foot + axes @ (-DOOR / 2 - 0.02, -0.03, 0.06), foot + axes @ (DOOR / 2 + 0.02, -0.03, 0.06), 0.46, 0.11, "rock", seed + 4, (0, 0, 1), 0, 0.04, 1))
    return made


def window(out: tuple[int, int, int], left: float, right: float, seed: int) -> list[Part]:
    """A window with nothing left in it but its frame and iron."""
    axes, foot, _ = wall_of(out)
    made = [timber(out, (x, SILL - 0.02), (x, HEAD + 0.06), 0.11, seed + index, thick=THICK + 0.05) for index, x in enumerate((left, right))]
    made += [timber(out, (left - 0.10, SILL), (right + 0.10, SILL), 0.12, seed + 2, thick=THICK + 0.14), timber(out, (left - 0.08, HEAD), (right + 0.08, HEAD), 0.12, seed + 3, thick=THICK + 0.05)]
    wide = right - left
    made += [pole([foot + axes @ (left + wide * share, SILL, 0), foot + axes @ (left + wide * share + 0.01, HEAD, 0)], [0.014, 0.014], "iron", 4, seed=seed + 4, ends=(False, False)) for share in (0.26, 0.5, 0.74)]
    made += [pole([foot + axes @ (left, high, 0), foot + axes @ (right, high, 0)], [0.013, 0.013], "iron", 4, seed=seed + 5, ends=(False, False)) for high in (SILL + 0.42,)]
    return made


def hearth(wall: float, y: float) -> list[Part]:
    """A hearth against the end wall at the right, a pot on its embers; the chimney over it is of the top."""
    front, half = wall - 0.52, 0.50
    parts = [beam((front + 0.27, y + side * (half - 0.08), 0.0), (front + 0.27, y + side * (half - 0.08), CUT), 0.50, 0.17, "masonry_up", 200 + side, (0, side, 0), 0, 0.03, 1) for side in (-1, 1)]
    parts += [panel(square(-half, half, 0.0, CUT), 0.06, "charred", (wall - 0.02, y, 0), facing(LEFT), 203)]
    parts += [beam((front + 0.24, y - half, 0.09), (front + 0.24, y + half, 0.09), 0.62, 0.18, "rock", 204, (0, 0, 1), 0, 0.04, 1)]
    parts += [beam((front + 0.02, y - half - 0.03, 0.88), (front + 0.02, y + half + 0.03, 0.88), 0.20, 0.17, "dark_wood", 205, LEFT, 0.004, 0.05)]
    parts += [beam((front + 0.27, y - half + 0.02, CUT - 0.06), (front + 0.27, y + half - 0.02, CUT - 0.06), 0.50, 0.12, "masonry", 206, (0, 0, 1), 0, 0.03, 1)]
    embers = [ball((0, 0, 0), (0.17, 0.30, 0.09), ("prop",), "coals"), ball((0.02, 0.14, 0), (0.12, 0.13, 0.08), ("prop",), "coals", melt=0.06)]
    parts += [sculpted(embers, 0.045, 110, (front + 0.25, y, 0.20), seed=207)]
    parts += [beam((front + 0.12, y - 0.24, 0.23), (front + 0.38, y + 0.20, 0.27), 0.09, 0.08, "charred", 208, (0, 0, 1), cuts=0, ends=("broken", "broken")), beam((front + 0.36, y - 0.18, 0.24), (front + 0.14, y + 0.26, 0.26), 0.08, 0.08, "charred", 209, (0, 0, 1), cuts=0, ends=("broken", "sawn"))]
    parts += [lathe([(0.05, 0.36), (0.14, 0.38), (0.175, 0.47), (0.15, 0.58), (0.165, 0.61)], "iron", 10, (front + 0.24, y, 0), seed=210), lathe([(0.15, 0.565), (0.0, 0.565)], "gore", 10, (front + 0.24, y, 0), seed=211), remains.bone((front + 0.20, y - 0.05, 0.54), (front + 0.30, y + 0.10, 0.70), 0.018, 212)]
    parts += [remains.skull((front + 0.06, y + 0.30, 1.06 + 0.10), 0.20, (0, 0, -96), False, 200, seed=213)] + remains.candle((front + 0.10, y - 0.30, CUT), 0.15, 0.030, 214) + remains.candle((front + 0.16, y - 0.18, CUT), 0.09, 0.028, 215)
    return parts


def dresser(wall: float, y: float) -> list[Part]:
    """A dresser against the end wall at the left, a jar, a cleaver and somebody's head on it."""
    half, out, high = 0.48, 0.44, 0.92
    parts = [beam((wall + out / 2, y - half, high), (wall + out / 2, y + half, high), out + 0.06, 0.055, "wood", 230, (0, 0, 1), 0.003, 0.03)]
    parts += boards((wall + out, y - half + 0.02, 0.06), (0, 2 * half - 0.04, 0), (0, 0, high - 0.10), 4, 0.035, "dark_wood", 231, 0.01, 0.05, lost=(2,))
    parts += [beam((wall + out / 2, y + side * (half - 0.02), 0.0), (wall + out / 2, y + side * (half - 0.02), high), out - 0.02, 0.05, "wood", 235 + side, (0, side, 0), 0, 0.03, 0) for side in (-1, 1)]
    parts += [panel(square(-half + 0.03, half - 0.03, 0.05, high - 0.02), 0.03, "pit", (wall + 0.05, y, 0), facing(RIGHT), 238), beam((wall + out / 2, y - half + 0.04, 0.45), (wall + out / 2, y + half - 0.04, 0.45), out - 0.06, 0.03, "wood", 239, (0, 0, 1), 0, 0.02, 0)]
    parts += [remains.skull((wall + 0.24, y + 0.06, high + 0.12), 0.24, (0, 0, 78), True, 240, seed=240), lathe([(0.055, 0.0), (0.095, 0.07), (0.085, 0.17), (0.05, 0.21), (0.062, 0.235)], "cob", 9, (wall + 0.20, y + 0.34, high + 0.02), seed=241), *remains.candle((wall + 0.30, y - 0.16, high + 0.02), 0.13, 0.028, 242), *remains.candle((wall + 0.18, y - 0.26, high + 0.02), 0.08, 0.026, 243)]
    parts.append(remains.bone((wall + 0.28, y - 0.40, high + 0.05), (wall + 0.36, y - 0.18, high + 0.05), 0.020, 244))
    return parts


def farmhouse_top() -> Prop:
    """The upper half: plaster between black timbers, a roof of rotten thatch, an ox's skull over either door."""
    parts = high_walls() + [part for number, out in enumerate(ENDS) for part in gable(out, 340 + number * 30)]
    parts += thatch_roof(LONG + 0.42, DEEP + 0.46, EAVE - 0.42, RIDGE - 0.12, holes=((2, 6), (2, 7), (3, 6), (3, 7), (3, 8), (2, 8), (4, 7)), rafters=(-2.0, -1.55, -1.1), tiers=6, columns=26)
    parts.append(beam((-2.45, -1.15, 2.95), (-0.75, -1.15, 2.95), 1.2, 0.05, "pit", 420, (0, 0, 1), 0, 0, 0))
    parts += chimney(CUT, 5.15)
    # Bones hung under the eave to keep worse things off.
    parts += [part for index, (x, long) in enumerate(((1.62, 0.40), (1.80, 0.62), (1.98, 0.34))) for part in (remains.rope([(x, -DEEP - 0.40, 2.20), (x + 0.01, -DEEP - 0.40, 2.12 - long * 0.5)], 0.010, 1, 440 + index, sides=3), remains.bone((x - 0.10, -DEEP - 0.40, 2.08 - long * 0.5), (x + 0.11, -DEEP - 0.40, 2.14 - long * 0.5), 0.020, 444 + index))]
    stains = (Stain("soot", (*CHIMNEY_AT, 4.9), (0.7, 0.7, 0.8)), Stain("soot", (LONG, WINDOW_AT, 1.95), (0.3, 0.5, 0.5)), Stain("soot", (-LONG, -WINDOW_AT, 1.95), (0.3, 0.45, 0.5)), Stain("blood", (-LONG - 0.1, 0.0, 2.3), (0.3, 0.5, 0.25)))
    return Prop(parts, 2048, moss=0.35, shade_reach=0.8, stains=stains, **LEANING)


CHIMNEY_AT = (LONG - 0.42, -ROW)


def chimney(low: float, top: float, seed: int = 430) -> list[Part]:
    """The chimney over the hearth, from one height to its top."""
    (x, y), lip = CHIMNEY_AT, top + 0.01
    parts = [beam((x, y, low), (x, y, top), 0.82, 0.60, "masonry_up", seed, rough=0.05, cuts=3, narrow=0.84), beam((x - 0.2, y, top - 0.02), (x + 0.2, y, top - 0.02), 0.44, 0.05, "pit", seed + 5, (0, 0, 1), 0, 0, 0)]
    return parts + [beam((x - 0.36, y + side * 0.32, lip), (x + 0.36, y + side * 0.32, lip + 0.02), 0.17, 0.12, "rock", seed + 2 + side, (0, 0, 1)) for side in (-1, 1)]


def high_walls(windows: tuple[tuple[float, float], ...] = WINDOWS, has_doors: bool = True, top: float = EAVE, seed: int = 300) -> list[Part]:
    """The rest of a storey's walls, from a man's chest to this high: over the same windows and doorways as its lower ones."""
    parts, doors = [], (DOORWAY,) * has_doors
    for number, out in enumerate(SIDES):
        parts.append(infill(out, square(-LONG, LONG, CUT, top), seed + number))
        parts += [timber(out, (x, CUT), (x, top), 0.17, seed + 5 + index + 7 * number) for index, x in enumerate((-2.4, -1.2, 0.0, 1.2, 2.4))]
        parts += [timber(out, (-LONG, top - 0.06), (LONG, top - 0.06), 0.18, seed + 20 + number, cuts=3)]
        parts += [timber(out, (x, CUT + 0.08), (x + 0.95 * way, top - 0.16), 0.13, seed + 25 + index + 4 * number, thick=THICK + 0.03) for index, (x, way) in enumerate(((-3.45, 1), (3.45, -1), (-0.1, -1), (0.1, 1)))]
    for number, out in enumerate(ENDS):
        first = seed + 40 + number * 30
        parts += [infill(out, square(left, right, CUT, top), first + index) for index, (left, right) in enumerate(between(*sorted((*windows, *doors)), half=DEEP))]
        parts += [infill(out, square(left, right, HEAD + 0.04, top), first + 5) for left, right in windows] + [infill(out, square(*door, LINTEL + 0.16, top), first + 6) for door in doors if top > LINTEL + 0.16]
        parts += [timber(out, (-DEEP, top - 0.02), (DEEP, top - 0.02), 0.20, first + 8, cuts=2)]
        parts += [timber(out, (side * (DOOR / 2 + 0.42), CUT + 0.05), (side * (DOOR / 2 + 0.98), top - 0.14), 0.13, first + 17 + side, thick=THICK + 0.03) for side in (-1, 1) if has_doors]
    return parts + [beam((x * LONG, y * DEEP, CUT), (x * LONG, y * DEEP, top), 0.27, 0.27, "dark_wood", seed + 100 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]


def gable(out: tuple[int, int, int], seed: int) -> list[Part]:
    """The gable over an end wall, an ox's skull on it."""
    axes, foot, _ = wall_of(out)
    peak = RIDGE - 0.24
    parts = [infill(out, [(-DEEP - 0.05, EAVE), (DEEP + 0.05, EAVE), (0, peak)], seed + 7)]
    parts += [timber(out, (side * (DEEP - 0.02), EAVE + 0.04), (side * 0.08, peak - 0.02), 0.17, seed + 9 + side) for side in (-1, 1)]
    parts += [timber(out, (0, EAVE + 0.06), (0, peak - 0.12), 0.16, seed + 12)] + [timber(out, (side * 1.25, EAVE + 0.06), (side * 0.10, EAVE + 1.15), 0.13, seed + 14 + side, thick=THICK + 0.03) for side in (-1, 1)]
    skull = foot + axes @ np.array((0, 2.62, 0.26), np.float32)
    parts += remains.beast_skull(tuple(skull), 0.80, (-20, 0, 90 if out == RIGHT else -90), 420, seed + 20)
    return parts


def farmhouse_door() -> Prop:
    """A door of planks bound with iron, its hinges at the right as it is looked at from outside; its other side has the boards that hold it together."""
    wide, tall = 0.86, 2.00
    parts = boards((-wide / 2, 0, 0.05), (wide, 0, 0), (0, 0, tall), 5, 0.05, "wood", 500, 0.012, 0.04)
    for index, high in enumerate((0.42, 1.62)):
        parts.append(beam((wide / 2, -0.035, high), (-wide * 0.34, -0.035, high), 0.080, 0.024, "iron", 510 + index, narrow=0.45))
        parts += [remains.nail((wide * share, -0.050, high), FRONT, 0.020, 520 + index) for share in (0.38, 0.12, -0.14)]
        parts.append(beam((-wide * 0.46, 0.042, high), (wide * 0.46, 0.042, high), 0.13, 0.034, "dark_wood", 530 + index, BACK, 0.003, 0.04))
    parts.append(beam((wide * 0.40, 0.042, 0.50), (-wide * 0.40, 0.042, 1.54), 0.12, 0.030, "dark_wood", 535, BACK, 0.003, 0.04))
    ring = [(-0.31 + 0.055 * np.cos(angle), -0.060, 1.02 + 0.055 * np.sin(angle)) for angle in np.linspace(0, 2 * np.pi, 9)]
    parts += [pole(ring, [0.009] * 9, "iron", 4, seed=540, ends=(False, False)), remains.nail((-0.31, -0.045, 1.085), FRONT, 0.034, 541)]
    parts += remains.parchment((0.04, -0.045, 1.42), FRONT, 0.24, 0.34, 542)
    return Prop(parts, 512, mud=0.35, moss=0.15, shade_reach=0.2, stains=(Stain("blood", (-0.2, -0.05, 0.9), (0.22, 0.1, 0.35)),), keeps_middle=True)
