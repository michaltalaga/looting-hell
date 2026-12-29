"""The reliquary of a band that robs churches: a carved altarpiece carried off whole, a window in it for each relic brought out of Hell, and once they can afford it a greater one, its wings and all, on what is left of its altar."""
from dataclasses import dataclass

import numpy as np

import remains
from goods import chest
from part import Part, Stand, Prop, Stain, all_moved, lathe, panel, pole, turned
from roofs import ridge_spikes, roof
from things import candles, skulls
from timber import beam
from treasure import candlestick
from walls import FRONT, crooked, facing, gothic

BOARD = 0.07
"""How thick the boards of a case are, in metres."""
CLEAR = 0.02
"""How far a relic stays from the front of its window and from the back of it, in metres."""


@dataclass(frozen=True)
class Window:
    """One window of a case: the middle of its floor from side to side, how high that is, and how wide and tall it is, in metres."""

    x: float
    floor: float
    wide: float
    tall: float
    lit: bool = False
    """Whether candles burn in it."""


def tracery(window: Window, front: float, paint: str, gold: str, seed: int) -> list[Part]:
    """What fills a window's front over its pointed arch, the ribs round that, and a cusp on each side of it."""
    x, floor, wide, tall = window.x, window.floor, window.wide, window.tall
    arch = [(across, floor + up) for across, up in gothic(wide - 0.05, 0.0, tall * 0.58, tall - 0.04, 5)]
    axes, at = facing(FRONT), (x, front + 0.025, 0)
    over = [point for point in arch if point[1] > floor + tall * 0.57]
    right, left = [point for point in over if point[0] >= 0], [point for point in over if point[0] <= 0]
    top, half = floor + tall + 0.01, wide / 2 + 0.01
    made = [
        panel([(half, top), (0, top), *reversed(right), (half, right[0][1])], 0.05, paint, at, axes, seed),
        panel([(-half, top), (-half, left[-1][1]), *reversed(left), (0, top)], 0.05, paint, at, axes, seed + 1),
    ]
    ribs = [(x + across, front - 0.012, up) for across, up in (*arch[1:], arch[0])]
    made.append(pole(ribs, [0.030] * len(ribs), gold, 5, seed=seed + 2, ends=(False, False)))
    for side in (-1, 1):
        cusp = [(side * wide * share, floor + tall * up) for share, up in ((0.455, 0.62), (0.30, 0.655), (0.255, 0.75), (0.33, 0.80))]
        made.append(pole([(x + across, front - 0.004, up) for across, up in cusp], [0.018, 0.016, 0.022, 0.014], gold, 4, seed=seed + 3 + side, ends=(False, False)))
    return made


def niche(window: Window, front: float, deep: float, seed: int) -> list[Part]:
    """The dark behind a window, and the floor its relic stands on."""
    x, floor, wide, tall = window.x, window.floor, window.wide, window.tall
    half = wide / 2 + BOARD / 2
    back = [(-half, 0.0), (half, 0.0), (half, tall), (-half, tall)]
    return [
        panel(back, 0.03, "candlelit" if window.lit else "niche", (x, front + deep - 0.02, floor), facing(FRONT), seed),
        beam((x - wide / 2, front + deep / 2, floor - BOARD / 2), (x + wide / 2, front + deep / 2, floor - BOARD / 2), deep, BOARD, "dark_wood", seed + 1, (0, 0, 1), bend=0, rough=0.01, cuts=0),
    ]


def pinnacle(at: tuple[float, float, float], tall: float, thick: float, paint: str, seed: int) -> list[Part]:
    """A little spire with a knob on it."""
    profile = [(thick, 0.0), (thick, tall * 0.30), (thick * 1.35, tall * 0.33), (thick * 1.25, tall * 0.40), (thick * 0.75, tall * 0.44), (thick * 0.22, tall * 0.86), (thick * 0.62, tall * 0.92), (0.0, tall)]
    return [lathe(profile, paint, 4, at, turned((0, 0, 45)), seed, smooth_skin=False)]


def fleuron(at: tuple[float, float, float], size: float, paint: str, seed: int) -> Part:
    """A carved leaf that stands on a cornice."""
    outline = [(-0.30, 0.0), (0.30, 0.0), (0.24, 0.28), (0.52, 0.52), (0.40, 0.70), (0.17, 0.60), (0.0, 1.0), (-0.17, 0.60), (-0.40, 0.70), (-0.52, 0.52), (-0.24, 0.28)]
    return panel([(x * size, y * size) for x, y in outline], 0.045, paint, at, facing(FRONT), seed)


def colonnette(x: float, front: float, low: float, high: float, paint: str, seed: int, thick: float = 0.032) -> list[Part]:
    """A slim shaft before a case's upright, on a foot and under a capital of its own."""
    return [lathe([(thick * 1.9, low), (thick * 1.9, low + 0.06), (thick * 1.1, low + 0.10), (thick, high - 0.14), (thick * 1.2, high - 0.12), (thick * 2.0, high - 0.03), (thick * 2.0, high)], paint, 6, (x, front, 0), seed=seed)]


def case(sides: tuple[float, float], low: float, high: float, front: float, deep: float, windows: tuple[Window, ...], uprights: tuple[tuple[float, float, float], ...], paint: str, gold: str, seed: int) -> list[Part]:
    """A shallow cupboard, open in front but for the arches of its windows. `uprights` stand between those, each its place from side to side and how far up it goes."""
    left, right = sides
    middle, wide, depth = (left + right) / 2, right - left, front + deep / 2
    made = [panel([(-wide / 2, 0), (wide / 2, 0), (wide / 2, high - low), (-wide / 2, high - low)], 0.05, "dark_wood", (middle, front + deep + 0.025, low), facing(FRONT), seed)]
    made += [beam((x, depth, low), (x, depth, high), deep, 0.10, paint, seed + 1 + index, (way, 0, 0), bend=0, rough=0.01, cuts=0) for index, (x, way) in enumerate(((left + 0.05, -1), (right - 0.05, 1)))]
    made += [beam((x, depth, start), (x, depth, end), deep - 0.01, 0.09, paint, seed + 4 + index, (1, 0, 0), bend=0, rough=0.01, cuts=0) for index, (x, start, end) in enumerate(uprights)]
    made += [beam((left, depth, height), (right, depth, height), deep, 0.09, paint, seed + 8 + index, (0, 0, 1), bend=0, rough=0.01, cuts=0) for index, height in enumerate((low + 0.045, high - 0.045))]
    for index, window in enumerate(windows):
        made += niche(window, front, deep, seed + 20 + index * 10) + tracery(window, front, paint, gold, seed + 24 + index * 10)
    made += [part for index, (x, start, end) in enumerate(((left + 0.05, low, high), *uprights, (right - 0.05, low, high))) for part in colonnette(x, front - 0.02, start, end, gold, seed + 100 + index)]
    return made


def stands_in(windows: tuple[Window, ...], front: float, deep: float) -> tuple[Stand, ...]:
    """Where a relic stands in each of these windows, how much room it has there, and the window itself."""
    return tuple(Stand((window.x, front + deep / 2, window.floor), window.wide * 0.70, window.tall * 0.72, deep - 2 * CLEAR, (window.wide, window.tall, deep / 2)) for window in windows)


def ledge(left: float, right: float, front: float, high: float, tall: float, seed: int, paint: str) -> list[Part]:
    """A carved band along a case, with a moulding over and under it."""
    made = [beam((left, front, high), (right, front, high), tall, 0.07, paint, seed, cuts=0, bend=0, rough=0.01)]
    return made + [pole([(left - 0.03, front - 0.02, up), (right + 0.03, front - 0.02, up)], [0.028, 0.028], "worn_gilt", 5, seed=seed + 1 + index) for index, up in enumerate((high - tall / 2, high + tall / 2))]


def reliquary_1() -> Prop:
    """A small altarpiece out of some village church, its gold mostly rubbed off, set on a step it was torn from and kept up by a beam."""
    left, right, low, high, front, deep = -1.16, 1.16, 0.44, 4.05, 0.0, 0.46
    windows = (
        Window(-0.555, 0.66, 0.96, 1.18),
        Window(0.555, 0.98, 0.96, 1.30),
        Window(0.555, 2.50, 0.96, 1.36),
        Window(-0.555, 2.06, 0.96, 1.80, lit=True),
    )
    parts = case((left, right), low, high, front, deep, windows, ((0.0, low, high),), "worn_gilt", "worn_gilt", 100)
    parts += ledge(left + 0.12, -0.06, front, 1.95, 0.13, 240, "carved") + ledge(0.06, right - 0.12, front, 2.39, 0.13, 244, "carved")
    parts += ledge(0.06, right - 0.12, front, 0.74, 0.36, 248, "carved") + ledge(left + 0.12, -0.06, front, 0.55, 0.13, 252, "carved")
    # A cornice that has lost half of what stood on it.
    parts += [beam((left - 0.12, front + deep / 2 - 0.02, high + 0.05), (right + 0.12, front + deep / 2 - 0.02, high + 0.05), deep + 0.20, 0.13, "worn_gilt", 256, (0, 0, 1), bend=0, rough=0.03), *ledge(left - 0.05, right + 0.05, front - 0.05, high - 0.06, 0.12, 257, "carved")]
    parts += pinnacle((left + 0.02, front + 0.02, high + 0.10), 0.74, 0.10, "worn_gilt", 260) + pinnacle((right - 0.02, front + 0.02, high + 0.10), 0.52, 0.10, "worn_gilt", 262)
    parts += [fleuron((x, front - 0.02, high + 0.10), size, "worn_gilt", 264 + index) for index, (x, size) in enumerate(((-0.72, 0.30), (-0.36, 0.24), (0.38, 0.30), (0.76, 0.17)))]
    # The step it stands on, one end of it broken off.
    parts += [beam((-1.62, 0.12, 0.20), (0.98, 0.12, 0.20), 0.98, 0.46, "rock", 270, (0, 0, 1), bend=0.008, rough=0.03, cuts=2, fineness=0.8), beam((1.04, 0.16, 0.13), (1.66, 0.02, 0.06), 0.86, 0.36, "rock", 271, (0, 0, 1), rough=0.10, ends=("broken", "sawn"), fineness=0.8)]
    parts += [beam((1.94, -0.40, 0.05), (2.18, -0.20, 0.11), 0.26, 0.20, "rock", 272, (0, 0, 1), rough=0.12, cuts=0, ends=("broken", "broken")), beam((-1.86, -0.42, 0.05), (-1.60, -0.50, 0.07), 0.20, 0.15, "rock", 273, (0, 0, 1), rough=0.12, cuts=0, ends=("broken", "broken"))]
    # What keeps it up: a rafter, a peg and somebody's rope.
    parts += [beam((-2.18, 0.10, -0.05), (-1.18, 0.22, 2.62), 0.20, 0.17, "dark_wood", 276, cuts=2, bend=0.012), beam((1.86, 0.62, -0.05), (1.10, 0.52, 2.10), 0.15, 0.14, "wood", 277, cuts=1, bend=0.015, ends=("sharp", "sawn")), remains.lashing((-1.30, 0.205, 2.30), (1.0, 0.12, 2.67), 0.15, 0.20, 278)]
    parts += candles([(-0.96, 0.14, 2.06), (-0.93, 0.36, 2.06), (-0.14, 0.18, 2.06)], 280) + candles([(-1.40, -0.24, 0.43), (-1.27, -0.12, 0.43), (-1.45, -0.02, 0.43), (0.78, -0.25, 0.43), (0.90, -0.14, 0.43)], 284)
    # Bones nobody has sorted yet, out of the way of whoever steps up to a window.
    parts += chest((1.62, -0.72, 0), -12, 296, 0.85, True, "dark_wood", "bone")
    parts += skulls([(-1.06, -0.22, 0.54)], 290) + [remains.rag(((0.12, -0.30, 0.445), (0.66, -0.30, 0.445)), 0.40, "red_cloth", 292, 5, 3, 0.02, ragged=0.35).but(loose=None)]
    stains = (Stain("soot", (-0.55, 0.0, 3.5), (0.45, 0.25, 0.55)), Stain("blood", (0.4, -0.35, 0.35), (0.4, 0.3, 0.3)))
    return Prop(parts, 1024, crooked((-0.012, 0.018), 0.0, (0, 1), 1.6, 0.02, 81), mud=0.35, moss=0.15, shade_reach=0.4, stains=stains, places=stands_in(windows, front, deep))


def wing(side: int, hinge: tuple[float, float], low: float, high: float, wide: float, open_by: float, picture: str, seed: int) -> list[Part]:
    """A painted wing of an altarpiece on its hinges, folded open towards whoever looks at it."""
    tall, gable = high - low, 0.30
    # The grain of the picture runs up it: its own x is up, its y to the left.
    outline = [(-tall / 2, -wide / 2), (tall / 2 - gable, -wide / 2), (tall / 2, 0), (tall / 2 - gable, wide / 2), (-tall / 2, wide / 2)]
    upright = np.stack([(0, 0, 1), (-1, 0, 0), (0, -1, 0)], -1).astype(np.float32)
    middle = np.array((side * wide / 2, 0, (low + high) / 2), np.float32)
    made = [panel(outline, 0.05, picture, middle, upright, seed)]
    frame = [middle + (-y, -0.03, x) for x, y in (*outline, outline[0], outline[1])]
    made.append(pole(frame, [0.045] * len(frame), "gilt", 4, seed=seed + 1, ends=(False, False)))
    made += [beam((side * -0.06, -0.05, up), (side * 0.30, -0.05, up), 0.06, 0.02, "iron", seed + 2 + index, cuts=0, narrow=0.4) for index, up in enumerate((low + 0.35, high - 0.70))]
    return all_moved(made, (*hinge, 0), turned((0, 0, side * -open_by)))


def reliquary_2() -> Prop:
    """The high altar of somewhere far richer, two rows of windows between painted wings, on what is left of its altar and under a roof the mob knocked together."""
    left, right, low, high, front, deep = -1.60, 1.60, 1.42, 4.22, 0.18, 0.50
    each, wide = 0.775, 0.68
    windows = tuple(Window((column - 1.5) * each, floor, wide, 1.02, lit) for floor, lights in ((1.88, (False, True, False, False)), (3.08, (False, False, True, False))) for column, lit in enumerate(lights))
    parts = case((left, right), low, high, front, deep, windows, tuple(((column - 1) * each, low, high) for column in range(3)), "gilt", "gilt", 100)
    parts += ledge(left + 0.10, right - 0.10, front - 0.01, 1.68, 0.30, 300, "carved_gilt") + ledge(left + 0.10, right - 0.10, front - 0.01, 2.99, 0.12, 304, "carved_gilt")
    parts += [beam((left - 0.10, front + deep / 2, high + 0.05), (right + 0.10, front + deep / 2, high + 0.05), deep + 0.20, 0.13, "gilt", 308, (0, 0, 1), bend=0, rough=0.02), *ledge(left - 0.05, right + 0.05, front - 0.05, high - 0.03, 0.12, 309, "carved_gilt")]
    parts += [part for index, x in enumerate((left, right)) for part in pinnacle((x, front + 0.02, high + 0.10), 0.56, 0.09, "gilt", 312 + index)]
    parts += [fleuron((x, front - 0.02, high + 0.10), size, "gilt", 316 + index) for index, (x, size) in enumerate(((-1.16, 0.26), (-0.775, 0.30), (-0.39, 0.26), (0.0, 0.40), (0.775, 0.30), (1.16, 0.18)))]
    parts += wing(-1, (left - 0.03, front - 0.02), 1.52, 4.30, 1.18, 24, "wing_of_michael", 330) + wing(1, (right + 0.03, front - 0.02), 1.52, 4.30, 1.18, 24, "wing_of_francis", 340)
    # The altar, cracked across as it was dragged here, one corner of it left behind.
    parts += [beam((-1.95, 0.13, 0.11), (1.95, 0.13, 0.11), 1.44, 0.28, "rock", 350, (0, 0, 1), bend=0.004, rough=0.05, cuts=3, fineness=0.7), beam((-1.18, 0.10, 0.72), (1.60, 0.10, 0.72), 1.02, 1.04, "rock", 351, bend=0, rough=0.01)]
    parts += [beam((-1.44, 0.10, 0.50), (-1.10, 0.10, 0.56), 0.62, 0.98, "rock", 352, bend=0, rough=0.08, cuts=0, ends=("broken", "sawn"))]
    parts += [beam((-1.24, 0.06, 1.33), (1.76, 0.06, 1.33), 1.24, 0.15, "rock", 353, (0, 0, 1), bend=0.003, rough=0.03, ends=("broken", "sawn"), fineness=0.7)]
    # Its front, framed like the lid of a tomb, with a cross somebody has been at with a chisel.
    parts += [beam((-0.98, -0.44, up), (1.42, -0.44, up), 0.13, 0.08, "rock", 355 + index, rough=0.04, cuts=0) for index, up in enumerate((0.34, 1.12))] + [beam((x, -0.44, 0.38), (x, -0.44, 1.08), 0.13, 0.08, "rock", 357 + index, rough=0.04, cuts=0) for index, x in enumerate((-0.92, 0.22, 1.36))]
    parts += [beam((-1.92, -0.72, 0.30), (-1.52, -0.52, 0.34), 0.34, 0.24, "rock", 354, (0, 0, 1), rough=0.12, cuts=0, ends=("broken", "broken"))]
    # Four posts, each out of another barn, and the props that keep the case from coming down on whoever prays before it.
    parts += [beam((x * 1.86, 0.86, 0), (x * 1.84, 0.86, 5.02), 0.19, 0.19, "dark_wood", 360 + x, cuts=2, bend=0.006) for x in (-1, 1)]
    parts += [beam((x * 1.84, 0.88, 4.30), (x * 1.84, -0.62, 4.98), 0.13, 0.13, "dark_wood", 364 + x, (x, 0, 0), cuts=1) for x in (-1, 1)] + [beam((-2.35, y, 5.02), (2.35, y, 5.02), 0.15, 0.15, "dark_wood", 367 + index, cuts=2) for index, y in enumerate((-0.62, 0.86))]
    parts += [beam((x * 2.52, 0.20, -0.05), (x * 1.70, 0.55, 2.60), 0.18, 0.16, "wood", 370 + x, bend=0.012) for x in (-1, 1)]
    parts += roof(2.45, 1.10, 4.98, 5.86, 4, "shingle", 380, ((0, 2), (0, 3), (1, 2), (2, 8), (3, 8)), 10, 0.16) + ridge_spikes((-2.45, 0.16, 5.92), (2.45, 0.16, 5.92), 11, 0.32, 400)
    parts += [part for index, (x, size) in enumerate(((-0.775, 1.15), (0.775, 1.1), (1.55, 0.85))) for part in candlestick((x, -0.30 - 0.05 * (index % 2), 1.40), size, 420 + 4 * index)]
    parts += candles([(-0.67, 0.30, 1.88), (-0.11, 0.36, 1.88), (0.67, 0.30, 3.08), (0.11, 0.36, 3.08)], 440) + candles([(-1.60, -0.42, 0.25), (-1.45, -0.48, 0.25), (-1.30, -0.38, 0.25), (1.66, -0.46, 0.25), (1.82, -0.42, 0.25), (1.75, -0.30, 0.25)], 446)
    parts += [remains.rag(((-0.55, -0.625, 1.41), (0.62, -0.625, 1.41)), 0.80, "red_cloth", 460, 7, 4, 0.02, ragged=0.25)]
    parts += skulls([(0.34, -0.34, 1.52), (-1.78, -0.30, 0.38), (1.30, -0.56, 0.36)], 464)
    stains = (Stain("soot", (0.39, 0.2, 3.9), (0.3, 0.25, 0.4)), Stain("soot", (-0.39, 0.2, 2.7), (0.3, 0.25, 0.4)), Stain("blood", (0.0, -0.6, 0.35), (0.7, 0.4, 0.4)))
    return Prop(parts, 1024, crooked((0.0, 0.004), 0.10, (4.9, 5.9), 2.5, 0.02, 83), mud=0.35, moss=0.3, shade_reach=0.5, stains=stains, places=stands_in(windows, front, deep))
