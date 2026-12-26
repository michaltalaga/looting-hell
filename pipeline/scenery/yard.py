"""What stands about a yard, a field or a street: fences, a stack, a well, a scarecrow, a lamp and a stall."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, lathe, moved, panel, pole, turned
from sculpted import sculpted
from straw import tufts
from timber import band, beam, boards, shingled, staves
from walls import crooked

FRONT = (0, -1, 0)
CLAY = ("prop",)

SKULL_STAKE = 3
"""Which of the fence's stakes carries a skull."""


def fence() -> Prop:
    """A fence of sharpened stakes lashed to bent rails, a skull on one of them."""
    rng = np.random.default_rng(5)
    parts = []
    for index, x in enumerate(np.linspace(-1.42, 1.42, 13)):
        post = index in (0, 6, 12)
        tall = rng.uniform(0.92, 1.06) if post or index == SKULL_STAKE else rng.uniform(0.62, 0.98)
        lean, size = rng.uniform(-0.09, 0.09), 0.125 if post else rng.uniform(0.070, 0.10)
        end = "broken" if index in (4, 9) else "sharp"
        parts.append(beam((x, 0.02, -0.03), (x + lean, rng.uniform(-0.02, 0.02), tall * (0.62 if end == "broken" else 0.88)), size, size * 0.85, "dark_wood" if post else "wood", 10 + index, cuts=1, bend=0.02, rough=0.13, ends=("sawn", end)))
        if post or index % 3 == 1:
            parts.append(remains.lashing((x + lean * 0.5, 0.0, 0.50), (0, 0, 1), size * 0.78, 0.10, 30 + index))
    parts += [beam((-1.5, -0.055, 0.30), (1.5, -0.05, 0.36), 0.085, 0.05, "wood", 50, cuts=3, bend=0.012, rough=0.12), beam((-1.5, -0.05, 0.66), (0.62, -0.06, 0.60), 0.080, 0.05, "wood", 51, cuts=2, bend=0.012, rough=0.12, ends=("sawn", "broken")), beam((0.45, 0.06, 0.58), (1.5, 0.05, 0.68), 0.080, 0.05, "wood", 52, cuts=1, bend=0.012, rough=0.12)]
    parts.append(remains.rope([(x, -0.10 + 0.02 * np.sin(x * 9), 0.80 - 0.07 * np.sin(x * 2.2) ** 2) for x in np.linspace(-1.48, 1.48, 12)], 0.008, 1, 60, "iron", 3))
    parts += [barb for index, x in enumerate(np.linspace(-1.3, 1.3, 9)) for barb in thorn((x, -0.10 + 0.02 * np.sin(x * 9), 0.80 - 0.07 * np.sin(x * 2.2) ** 2), 70 + index)]
    parts += [remains.skull((-0.70, 0.0, 1.02), 0.25, (-8, 6, 14)), remains.skull((0.95, -0.03, 0.10), 0.22, (-24, 40, 30), jaw=False, seed=4)]
    return Prop(parts, 512, mud=0.30, moss=0.4, shade_reach=0.25, stains=(Stain("blood", (-0.72, -0.05, 0.72), (0.12, 0.12, 0.30)), Stain("blood", (0.5, -0.05, 0.75), (0.16, 0.12, 0.25))))


def thorn(at: tuple[float, float, float], seed: int) -> list[Part]:
    """A barb twisted into a wire."""
    rng = np.random.default_rng(seed)
    middle, way = np.array(at), rng.normal(0, 1, 3)
    way = way / np.linalg.norm(way) * 0.055
    return [pole([middle - way, middle, middle + way], [0.001, 0.009, 0.001], "iron", 3, seed=seed, ends=(False, False))]


HAY = ((1.00, 0.0), (1.05, 0.34), (0.98, 0.70), (0.84, 1.04), (0.64, 1.38), (0.40, 1.68), (0.12, 1.94))
"""A haystack's radius at each height, in metres."""


def haystack() -> Prop:
    """A stack of black hay with a pitchfork left in it, and an arm that isn't a farmer's."""
    rng = np.random.default_rng(41)
    parts = [*tufts(HAY, 26, 1), lathe([(radius * 0.94, z) for radius, z in HAY], "thatch", 16, seed=40)]
    for index in range(64):
        turn, high = rng.uniform(0, 2 * np.pi), rng.uniform(0.25, 1.85)
        out = np.array((np.cos(turn), np.sin(turn), 0.0))
        spot = out * np.interp(high, [z for _, z in HAY], [radius for radius, _ in HAY]) + (0, 0, high)
        parts += bristles(spot, out * 0.75 - (0, 0, rng.uniform(0.2, 1.0)), 2, 0.24, 100 + index)
    parts.append(beam((0.04, 0, 1.6), (-0.05, 0.02, 2.22), 0.085, 0.085, "dark_wood", 2, bend=0.02, ends=("sawn", "sharp")))
    parts.append(remains.skull((-0.04, -0.01, 2.10), 0.27, (-10, 6, -16), seed=3))
    shaft = [np.array(place) for place in ((0.86, -0.72, 2.05), (0.62, -0.60, 1.52), (0.46, -0.52, 1.14))]
    parts.append(pole(shaft, [0.022, 0.023, 0.024], "pale_wood", 5, 1, 4, rough=0.06))
    way = (shaft[2] - shaft[1]) / np.linalg.norm(shaft[2] - shaft[1])
    side = np.cross(way, (0, 1, 0.2))
    side /= np.linalg.norm(side)
    parts += [pole([shaft[2], shaft[2] + side * across * 0.9 + way * 0.05, shaft[2] + side * across + way * 0.34], [0.016, 0.015, 0.004], "iron", 4, seed=5 + index) for index, across in enumerate((-0.12, 0.0, 0.12))]
    parts += remains.claw((-0.40, -1.00, 0.62), 0.27, (64, 10, -22), 1.3, 9)
    parts.append(remains.rag(((-0.56, -0.96, 0.66), (-0.24, -1.00, 0.68)), 0.34, "red_cloth", 10, 5, 3, 0.03, (0, -0.08, 0), 0.5, 0.03))
    return Prop(parts, 1024, mud=0.4, moss=0.35, shade_reach=0.4, stains=(Stain("blood", (-0.40, -1.0, 0.38), (0.24, 0.2, 0.36)),))


def well() -> Prop:
    """A well whose bucket comes up red, and whose last customer is climbing out."""
    parts = [
        lathe([(0.78, -0.04), (0.74, 0.30), (0.72, 0.70), (0.76, 0.74), (0.76, 0.86), (0.72, 0.89), (0.54, 0.88), (0.52, 0.80), (0.50, 0.30)], "round_masonry", 16, seed=1, rough=0.022, smooth_skin=False),
        lathe([(0.52, 0.34), (0.0, 0.34)], "pit", 12, seed=2),
    ]
    for side in (-1, 1):
        parts += [beam((side * 0.72, 0.02, 0.0), (side * 0.68, 0.0, 2.12), 0.14, 0.13, "dark_wood", 4 + side, cuts=2, bend=0.02), beam((side * 0.70, -0.34, 1.96), (side * 0.70, 0.36, 1.98), 0.11, 0.10, "dark_wood", 8 + side, (side, 0, 0), cuts=0), *[beam((side * 0.70, part * 0.04, 1.62), (side * 0.70, part * 0.30, 1.95), 0.07, 0.07, "dark_wood", 12 + side + 3 * part, (side, 0, 0), cuts=0) for part in (-1, 1)]]
    parts += [pole([(-0.86, 0, 1.42), (0.92, 0, 1.44)], [0.055, 0.055], "wood", 7, seed=20, rough=0.08), pole([(-0.10, 0, 1.43), (0.0, 0, 1.43), (0.12, 0, 1.43)], [0.075, 0.085, 0.075], "lashing", 8, seed=21, rough=0.05)]
    parts += [beam((0.90, 0, 1.44), (0.93, -0.16, 1.24), 0.05, 0.04, "iron", 22, (1, 0, 0), cuts=0), pole([(0.92, -0.16, 1.25), (1.04, -0.17, 1.25)], [0.022, 0.020], "wood", 5, seed=23)]
    parts.append(remains.rope([(0.0, -0.08, 1.42), (0.01, -0.09, 1.28), (0.02, -0.09, 1.17)], 0.014, 1, 24))
    bucket = (0.02, -0.09, 0.86)
    parts += [moved(part, bucket) for part in (*staves(((0.10, 0.0), (0.13, 0.22)), 9, 0.018, "wood", 25), band(0.125, (0, 0, 0.06), 0.025, 0.006, sides=9), band(0.142, (0, 0, 0.17), 0.025, 0.006, sides=9), lathe([(0.12, 0.185), (0.0, 0.19)], "gore", 9, seed=26))]
    parts.append(pole([(bucket[0] - 0.13, bucket[1], 1.06), (bucket[0] - 0.07, bucket[1], 1.17), (bucket[0] + 0.07, bucket[1], 1.17), (bucket[0] + 0.13, bucket[1], 1.06)], [0.009] * 4, "iron", 4, 1, 27))
    for side in (-1, 1):
        ends = (-1.0, 1.0) if side < 0 else (1.0, -1.0)
        parts += shingled(tuple((x, 0, 2.56) for x in ends), tuple((x, side * 0.66, 1.92) for x in ends), 4, "shingle", 30 + side, 0.045, 7, ((1, 4), (2, 4), (2, 5)) if side < 0 else ((0, 1),))
        parts.append(beam((side * 0.94, 0, 1.96), (side * 0.94, 0, 2.52), 0.09, 0.05, "dark_wood", 36 + side, (side, 0, 0), cuts=0))
        parts += [beam((side * 0.95, part * 0.60, 1.94), (side * 0.95, 0, 2.52), 0.09, 0.05, "dark_wood", 40 + side + 3 * part, (side, 0, 0), cuts=0) for part in (-1, 1)]
    parts.append(beam((-1.03, 0, 2.58), (1.03, 0, 2.57), 0.14, 0.07, "dark_wood", 46, (0, 0, 1), cuts=2, bend=0.02))
    # Its last customer: both hands over the rim, and what is behind them.
    parts += remains.claw((-0.42, -0.60, 0.93), 0.24, (72, 0, 8), 0.7, 50) + remains.claw((-0.12, -0.66, 0.93), 0.24, (74, 0, -10), 0.7, 51)
    parts.append(remains.skull((-0.28, -0.38, 0.90), 0.27, (-30, -6, 4), triangles=260, seed=52))
    parts += [beam((-0.2, -0.88, 0.05), (0.62, -0.86, 0.05), 0.30, 0.11, "rock", 53, (0, 0, 1), rough=0.12)]
    return Prop(parts, 1024, crooked((0.022, 0.014), 0.07, (1.9, 2.6), 1.0, 0.03, 9), mud=0.35, moss=0.8, shade_reach=0.5, stains=(Stain("blood", (-0.26, -0.70, 0.72), (0.30, 0.16, 0.34)), Stain("blood", (0.02, -0.1, 0.95), (0.16, 0.16, 0.14))))


def straw_dummy() -> Prop:
    """A scarecrow that was somebody: an ox's skull on a cross in a dead man's coat, straw where the rest should be."""
    parts = [beam((0, 0.10, 0), (0.05, 0.06, 2.52), 0.12, 0.11, "dark_wood", 1, cuts=2, bend=0.02, ends=("sawn", "sharp")), beam((-1.0, 0.02, 1.92), (0.98, 0.04, 2.02), 0.10, 0.09, "dark_wood", 2, cuts=2, bend=0.02, ends=("broken", "sharp")), remains.lashing((0.04, 0.05, 1.97), (1, 0, 0.05), 0.105, 0.20, 3, 7)]
    parts += remains.beast_skull((0.03, -0.14, 2.24), 0.62, (-14, 0, 6), 420, 4)
    body = [limb([(0.0, 0, 2.0), (0.0, -0.02, 1.70), (0.01, -0.03, 1.38), (0.03, 0, 1.12)], [(0.24, 0.13), (0.25, 0.17), (0.22, 0.17), (0.17, 0.12)], CLAY, "sacking"), limb([(-0.24, 0, 1.94), (0.26, 0, 1.96)], [0.11, 0.11], CLAY, "sacking", melt=0.05)]
    parts.append(sculpted(body, 0.045, 260, seed=5))
    for side, seed in ((-1, 10), (1, 14)):
        parts.append(remains.rag(((side * 0.16, -0.06, 2.06), (side * 0.86, -0.03, 1.97 + side * 0.05)), 0.62, "black_cloth", seed, 7, 4, 0.03, (side * 0.05, -0.05, 0), 0.55, 0.05))
        parts.append(remains.rag(((side * 0.86, 0.11, 1.97 + side * 0.05), (side * 0.16, 0.13, 2.06)), 0.55, "black_cloth", seed + 1, 7, 4, 0.03, (side * 0.05, 0.05, 0), 0.55, 0.05))
        parts += bristles(np.array((side * 0.94, 0.03, 1.96 + side * 0.05)), np.array((side, -0.1, -0.35)), 9, 0.30, seed + 2)
    parts += [remains.rag(((-0.30, -0.14, 2.06), (0.32, -0.14, 2.08)), 1.30, "black_cloth", 20, 8, 5, 0.03, (0.05, -0.10, 0), 0.5, 0.07), remains.rag(((0.30, 0.17, 2.06), (-0.28, 0.17, 2.05)), 1.35, "black_cloth", 21, 8, 5, 0.03, (0.05, 0.12, 0), 0.5, 0.07)]
    parts += bristles(np.array((0.02, 0.0, 1.10)), np.array((0, 0, -1)), 14, 0.42, 24) + bristles(np.array((0.0, -0.18, 1.55)), np.array((0, -1, -0.5)), 9, 0.26, 25)
    for index, (x, z, high) in enumerate(((-0.12, 1.72, 0.2), (0.14, 1.50, -0.05), (0.05, 1.86, 0.35))):
        out = np.array((x * 0.8, -1.0, high))
        out /= np.linalg.norm(out)
        spot = np.array((x, -0.15, z))
        parts += [pole([spot - out * 0.05, spot + out * 0.52], [0.011, 0.010], "wood", 4, seed=30 + index), *[panel([(0.0, 0.0), (0.14, 0.0), (0.11, 0.045), (0.0, 0.04)], 0.004, "black_cloth", spot + out * 0.36, np.stack([out, across, np.cross(out, across)], -1).astype(np.float32), 33 + index) for across in (np.cross(out, (1, 0, 0)) / np.linalg.norm(np.cross(out, (1, 0, 0))), -np.cross(out, (1, 0, 0)) / np.linalg.norm(np.cross(out, (1, 0, 0))))]]
    parts += [part for x, long, seed in ((-0.70, 0.5, 40), (0.74, 0.62, 42)) for part in (remains.rope([(x, -0.04, 1.93), (x, -0.04, 1.95 - long)], 0.010, 1, seed, sides=3), remains.skull((x, -0.05, 1.86 - long), 0.20, (0, 0, 14), jaw=False, triangles=170, seed=seed))]
    parts += [sculpted([slab((0, 0, 0), size, CLAY, "rock", turned(turn), 0.03)], 0.035, 50, at, seed=50 + index) for index, (at, size, turn) in enumerate((((0.16, -0.12, 0.07), (0.17, 0.13, 0.11), (10, 12, 30)), ((-0.20, 0.0, 0.06), (0.15, 0.14, 0.10), (-12, 8, 70)), ((0.05, 0.26, 0.06), (0.18, 0.12, 0.10), (6, -14, 10))))]
    return Prop(parts, 1024, mud=0.4, moss=0.2, shade_reach=0.35, stains=(Stain("blood", (0.02, -0.16, 1.62), (0.24, 0.16, 0.40)),))


def bristles(at: np.ndarray, way: np.ndarray, count: int, long: float, seed: int, paint: str = "thatch") -> list[Part]:
    """Straw sticking out of a sleeve or a tear."""
    rng = np.random.default_rng(seed)
    ahead = way / np.linalg.norm(way)
    made = []
    for index in range(count):
        out = ahead + rng.normal(0, 0.30, 3)
        out /= np.linalg.norm(out)
        reach = long * rng.uniform(0.6, 1.25)
        start = at + rng.normal(0, 0.035, 3)
        made.append(pole([start, start + out * reach * 0.6, start + out * reach - (0, 0, reach * 0.12)], [0.020, 0.016, 0.003], paint, 3, seed=seed * 31 + index, ends=(False, False)))
    return made


def iron_fence() -> Prop:
    """Graveyard railings between two stone posts, bent apart by something that wanted out."""
    parts = []
    for side in (-1, 1):
        x = side * 1.50
        parts += [beam((x, 0, -0.02), (x + side * 0.01, 0, 1.18), 0.34, 0.34, "masonry_up", 1 + side, cuts=1, rough=0.03, narrow=0.94), beam((x - 0.21, 0, 1.22), (x + 0.21, 0, 1.23), 0.42, 0.10, "rock", 4 + side, (0, 0, 1), cuts=0)]
        parts.append(remains.skull((x, -0.01, 1.40), 0.29, (-4, 0, side * -10), side > 0, 260, seed=6 + side))
    for index, x in enumerate(np.linspace(-1.22, 1.22, 14)):
        if index == 9:
            continue
        push = 0.19 * np.exp(-(((x - 0.28) / 0.22) ** 2)) * np.sign(x - 0.28) if index not in (0, 13) else 0.0
        high = 1.22 if index % 2 else 1.10
        top = 0.62 if index == 4 else high
        parts.append(pole([(x, 0, 0.0), (x + push * 0.55, 0, 0.35), (x + push * 1.0, -abs(push) * 0.4, 0.62), (x + push * 0.5, 0, 0.95), (x, 0, high)][: 4 if index == 4 else 5], [0.017] * (4 if index == 4 else 5), "iron", 4, seed=20 + index))
        if index != 4:
            parts.append(lathe([(0.0, top - 0.02), (0.018, top - 0.01), (0.036, top + 0.05), (0.012, top + 0.13), (0.0, top + 0.21)], "iron", 4, (x, 0, 0), turned((0, 0, 45)), 40 + index, smooth_skin=False))
    parts += [beam((-1.36, 0, z), (1.36, 0, z + tilt), 0.045, 0.028, "iron", 60 + index, cuts=3, bend=0.004) for index, (z, tilt) in enumerate(((0.16, 0.0), (0.98, -0.02)))]
    parts.append(remains.rag(((-0.52, -0.02, 1.02), (-0.18, -0.03, 0.97)), 0.52, "cloth", 70, 5, 4, 0.05, (0.06, -0.06, 0), 0.6, 0.04))
    parts.append(remains.skull((-0.80, 0.0, 1.27), 0.23, (-14, 10, 22), False, 200, seed=71))
    parts += remains.chain([(0.62, -0.04, 1.0), (0.84, -0.10, 0.76), (1.06, -0.04, 1.0)], 0.075, 72)
    ivy = [pole([(x, -0.03, 0.0), (x + 0.08, -0.05, 0.4), (x - 0.02, -0.03, 0.72), (x + 0.10, -0.05, high)], [0.016, 0.013, 0.010, 0.003], "bark", 3, 1, 80 + index, rough=0.1, ends=(False, False)) for index, (x, high) in enumerate(((-1.18, 1.10), (1.12, 0.9), (-1.42, 1.2)))]
    parts += [*ivy, sculpted([ball((0.27, -0.02, -0.03), (0.42, 0.20, 0.11), CLAY, "soil"), ball((-0.6, 0.02, -0.05), (0.5, 0.16, 0.10), CLAY, "soil", melt=0.06)], 0.05, 70, seed=84)]
    return Prop(parts, 512, mud=0.35, moss=0.6, shade_reach=0.25, stains=(Stain("blood", (0.28, -0.06, 0.60), (0.16, 0.1, 0.30)), Stain("blood", (-0.80, -0.03, 1.05), (0.06, 0.08, 0.16))))


def lamp_post() -> Prop:
    """A gibbet that does for a street lamp: a caged fire at its head, and nothing pleasant at its foot."""
    parts = [
        beam((0, 0.10, 0.42), (0, 0.09, 3.06), 0.115, 0.115, "dark_wood", 1, cuts=3, bend=0.008, ends=("sawn", "sharp")),
        lathe([(0.25, 0.0), (0.25, 0.10), (0.19, 0.16), (0.17, 0.38), (0.20, 0.44), (0.10, 0.50)], "rock", 8, (0, 0.03, 0), seed=2, rough=0.05, smooth_skin=False),
        *[band(0.090, (0, 0.10, high), 0.05, 0.010, sides=6, seed=3) for high in (0.60, 1.30, 2.30)],
        pole([(0, 0.10, 2.86), (0, -0.04, 3.02), (0, -0.14, 3.02)], [0.022, 0.022, 0.018], "iron", 5, 2, 5),
        pole([(0, 0.10, 2.40), (0, -0.01, 2.62), (0, 0.05, 2.86)], [0.014, 0.014, 0.014], "iron", 4, 2, 6),
    ]
    x, y = 0.0, -0.13
    parts += [lathe([(0.0, 2.985), (0.03, 2.97), (0.06, 2.93), (0.155, 2.86), (0.150, 2.845)], "iron", 6, (x, y, 0), seed=7, smooth_skin=False), lathe([(0.115, 2.49), (0.135, 2.51), (0.12, 2.54), (0.0, 2.55)], "iron", 6, (x, y, 0), seed=8, smooth_skin=False), lathe([(0.0, 2.41), (0.03, 2.44), (0.115, 2.49)], "iron", 6, (x, y, 0), seed=9, smooth_skin=False)]
    parts += [lathe([(0.075, 2.55), (0.105, 2.62), (0.095, 2.72), (0.045, 2.80), (0.0, 2.84)], "ember", 6, (x, y, 0), seed=10)]
    parts += [pole([(x + np.cos(turn) * 0.125, y + np.sin(turn) * 0.125, 2.52), (x + np.cos(turn) * 0.145, y + np.sin(turn) * 0.145, 2.70), (x + np.cos(turn) * 0.140, y + np.sin(turn) * 0.140, 2.86)], [0.009] * 3, "iron", 3, seed=11 + index, ends=(False, False)) for index, turn in enumerate(np.arange(6) * np.pi / 3)]
    parts += [remains.skull((0.02, -0.075, 1.78), 0.24, (-8, 0, 10), True, 260, seed=20), pole([(0.02, 0.06, 1.80), (0.02, -0.20, 1.86)], [0.012, 0.011], "iron", 4, seed=21)]
    parts += remains.parchment((0.0, 0.035, 1.24), FRONT, 0.17, 0.26, 22)
    parts += remains.chain([(-0.05, 0.03, 2.30), (-0.10, -0.02, 1.95), (-0.08, 0.02, 1.62)], 0.07, 23)
    parts += remains.candle((0.10, -0.12, 0.42), 0.12, 0.028, 1) + remains.candle((-0.12, -0.08, 0.42), 0.08, 0.028, 2)
    parts += [remains.skull((-0.13, -0.17, 0.11), 0.21, (-6, 12, -24), False, 170, seed=24)]
    return Prop(parts, 512, mud=0.35, moss=0.4, shade_reach=0.25, stains=(Stain("blood", (0.02, 0.0, 1.52), (0.09, 0.12, 0.22)), Stain("soot", (0, -0.1, 2.95), (0.2, 0.2, 0.14))))


def notice_board() -> Prop:
    """A board of warrants, prayers and prices on heads, with a hand nailed up for a signature."""
    parts = [beam((side * 0.90, 0.06, 0), (side * 0.88, 0.05, 1.96), 0.14, 0.13, "dark_wood", 1 + side, cuts=2, bend=0.015) for side in (-1, 1)]
    parts += [beam((-0.86, -0.01, 0.80 + row * 0.215), (0.52 if row == 1 else 0.86, -0.01, 0.81 + row * 0.21), 0.205, 0.035, "wood", 5 + row, cuts=1, bend=0.004, ends=("sawn", "broken" if row == 1 else "sawn")) for row in range(5)]
    for side in (-1, 1):
        ends = (-1.05, 1.05) if side < 0 else (1.05, -1.05)
        parts += shingled(tuple((x, 0.05, 2.22) for x in ends), tuple((x, 0.05 + side * 0.32, 1.96) for x in ends), 2, "shingle", 12 + side, 0.04, 8, ((1, 5),) if side < 0 else ())
    parts.append(beam((-1.05, 0.05, 2.22), (1.05, 0.05, 2.20), 0.10, 0.06, "dark_wood", 15, (0, 0, 1), cuts=2))
    pages = ((-0.66, 1.74, 0.26, 0.40), (-0.34, 1.66, 0.24, 0.34), (0.02, 1.76, 0.32, 0.46), (0.40, 1.70, 0.22, 0.30), (0.68, 1.76, 0.24, 0.42), (-0.60, 1.24, 0.24, 0.30), (-0.24, 1.18, 0.22, 0.28), (0.12, 1.20, 0.26, 0.30), (0.62, 1.22, 0.22, 0.26))
    parts += [part for index, (x, z, wide, tall) in enumerate(pages) for part in remains.parchment((x, -0.030 - 0.004 * (index % 2), z), FRONT, wide, tall, 20 + index, curl=0.12)]
    parts += remains.claw((0.36, -0.06, 1.02), 0.21, (0, 14, 0), 0.6, 40)
    parts.append(pole([(0.385, 0.0, 1.08), (0.385, -0.13, 1.10)], [0.012, 0.015], "iron", 4, seed=41))
    parts += remains.beast_skull((0.0, -0.24, 2.14), 0.46, (-36, 0, 0), 320, 42)
    parts += [remains.rope([(-0.90, -0.04, 1.86), (-0.93, -0.08, 1.60), (-0.93, -0.08, 1.42)], 0.010, 1, 43, sides=3), remains.skull((-0.93, -0.10, 1.32), 0.20, (0, 0, -10), False, 170, seed=44)]
    parts += [remains.skull((0.78, -0.12, 0.11), 0.24, (-10, 8, -20), True, 200, seed=45)]
    return Prop(parts, 512, crooked((0.02, 0.0), 0.05, (1.8, 2.2), 1.1, 0.02, 11), mud=0.35, moss=0.4, shade_reach=0.25, stains=(Stain("blood", (0.38, -0.03, 0.95), (0.08, 0.08, 0.26)), Stain("blood", (0.02, -0.03, 1.62), (0.13, 0.06, 0.10))))


def stocks() -> Prop:
    """A pillory nobody came back to: its last guest is still in it, and what was thrown at him."""
    parts = [*boards((-0.86, 0.50, 0.17), (1.72, 0, 0), (0, -1.0, 0), 7, 0.045, "wood", 1, 0.03, 0.08, broken=(5,)), *[beam((x, -0.46, 0.07), (x, 0.46, 0.07), 0.13, 0.14, "dark_wood", 10 + index, (0, 0, 1), cuts=0) for index, x in enumerate((-0.66, 0.0, 0.66))]]
    parts += [beam((side * 0.70, 0.10, 0.18), (side * 0.69, 0.09, 1.86), 0.13, 0.12, "dark_wood", 14 + side, cuts=1, ends=("sawn", "sharp")) for side in (-1, 1)]
    holes = ((-0.42, 0.075), (0.0, 0.155), (0.42, 0.075))

    def plank(up: bool) -> list[tuple[float, float]]:
        """One of the two boards that close round a neck and two wrists: half of each hole is cut in its edge."""
        edge = [(-0.80, 0.0)]
        for x, radius in holes:
            edge += [(x + radius * np.cos(turn), radius * np.sin(turn) * (1 if up else -1)) for turn in np.linspace(np.pi, 0, 6)]
        edge.append((0.80, 0.0))
        return edge + [(0.80, 0.25), (-0.80, 0.27)] if up else [(-0.80, -0.25), (0.80, -0.26), *edge[::-1]]

    parts += [panel(plank(False), 0.07, "wood", (0, 0.0, 1.32), None, 20, 0.008), panel(plank(True), 0.07, "wood", (0, 0.0, 1.345), np.stack([(1, 0, 0.012), (-0.012, 0, 1), (0, -1, 0)], -1).astype(np.float32), 21, 0.008)]
    parts += [beam((x, -0.045, 1.12), (x, -0.045, 1.56), 0.06, 0.015, "iron", 22 + index, cuts=0) for index, x in enumerate((-0.66, 0.66))]
    parts += [remains.nail((x, -0.055, z), FRONT, 0.016, 24) for x in (-0.66, 0.66) for z in (1.16, 1.27, 1.42, 1.53)]
    parts.append(remains.skull((0.0, -0.16, 1.29), 0.27, (24, 8, -12), True, 300, seed=30))
    parts += [pole([(0, 0.02, 1.33), (0.01, 0.26, 1.25), (0.02, 0.38, 1.02), (0.0, 0.36, 0.80)], [0.032, 0.036, 0.036, 0.034], "bone", 5, 1, 31, rough=0.25)] + remains.ribs((0.01, 0.34, 0.98), 0.40, (38, 0, 0), 4, 32)
    parts += remains.claw((-0.42, -0.07, 1.33), 0.18, (64, 0, 8), 1.4, 33) + remains.claw((0.42, -0.07, 1.33), 0.18, (80, 0, -12), 1.4, 34)
    parts += remains.parchment((0.0, -0.045, 1.12), FRONT, 0.30, 0.24, 35)
    parts += [remains.skull((-0.42, -0.34, 0.29), 0.21, (-10, 20, 36), False, 170, seed=36), sculpted([ball((0, 0, 0), (0.075, 0.07, 0.062), CLAY, "meat"), ball((0.05, -0.03, 0.03), (0.04, 0.04, 0.03), CLAY, "meat", melt=0.02)], 0.022, 70, (0.30, -0.36, 0.245), seed=37), remains.bone((0.02, -0.40, 0.215), (0.24, -0.22, 0.215), 0.018, 38)]
    parts += [part for side in (-1, 1) for part in remains.chain([(side * 0.74, -0.02, 1.62), (side * 0.80, -0.06, 1.35), (side * 0.77, -0.04, 1.10)], 0.07, 40 + side)]
    return Prop(parts, 1024, crooked((0.0, 0.02), 0.0, (0.0, 1.0), 1.0, 0.025, 13), mud=0.3, moss=0.35, shade_reach=0.35, stains=(Stain("blood", (0.0, -0.06, 1.14), (0.16, 0.12, 0.24)), Stain("blood", (0.0, -0.18, 0.2), (0.34, 0.24, 0.08)), Stain("blood", (0.42, -0.05, 1.2), (0.08, 0.1, 0.16))))
