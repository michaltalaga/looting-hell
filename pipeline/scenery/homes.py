"""Where people used to live: a cottage, houses, what is left of one, and an oven."""
import numpy as np

import remains
from noise import cloudy
from part import Part, Prop, Stain, along, lathe, panel, pole
from straw import thatched, verge
from timber import beam, boards

FRONT, BACK, LEFT, RIGHT = (0, -1, 0), (0, 1, 0), (-1, 0, 0), (1, 0, 0)


def crooked(lean: tuple[float, float] = (0.0, 0.0), sag: float = 0.0, ridge: tuple[float, float] = (0.0, 1.0), half: float = 3.0, wander: float = 0.05, seed: int = 0):
    """Bends a building: it leans by so many metres for each metre up, its roof sags in the middle between two heights, and nothing in it is quite straight. `half` is half its length."""

    def bend(points: np.ndarray) -> np.ndarray:
        height = np.maximum(points[:, 2:], 0)
        drop = sag * np.clip((height - ridge[0]) / (ridge[1] - ridge[0]), 0, 1) * np.clip(1 - (points[:, :1] / half) ** 2, 0, 1)
        off = np.stack([cloudy(points.astype(np.float32), 1.7, 501 + seed + axis, 2) - 0.5 for axis in range(3)], -1) * wander * 2 * np.clip(height / 0.6, 0, 1)
        return points + np.concatenate([height * lean[0], height * lean[1], -drop], 1) + off

    return bend


def barred_window(x: float, y: float, z: float, wide: float, tall: float, out: tuple[float, float, float], seed: int, planks: int = 2, light: str = "ember") -> list[Part]:
    """A window with a sick light in it, iron bars, a rough frame, and planks nailed over it; its middle at a place on a wall that looks `out`."""
    middle, way = np.array((x, y, z), np.float32), np.array(out, np.float32)
    side = np.cross((0, 0, 1), way)
    up = np.array((0, 0, 1), np.float32)

    def at(across: float, high: float, off: float) -> np.ndarray:
        return middle + side * across + up * high + way * off

    made = [beam(at(-wide / 2, 0, 0.01), at(wide / 2, 0, 0.01), tall, 0.04, light, seed, out, 0, 0, 0)]
    made += [beam(at(-wide / 2 - 0.10, sign * tall / 2, 0.05), at(wide / 2 + 0.10, sign * tall / 2, 0.05), 0.12, 0.14, "dark_wood", seed + 3 + sign, out) for sign in (-1, 1)]
    made += [beam(at(sign * wide / 2, -tall / 2, 0.045), at(sign * wide / 2, tall / 2, 0.045), 0.10, 0.12, "dark_wood", seed + 6 + sign, out) for sign in (-1, 1)]
    made += [pole([at(share * wide, -tall / 2, 0.05), at(share * wide, tall / 2, 0.05)], [0.014, 0.014], "iron", 4, seed=seed + 9, ends=(False, False)) for share in (-0.25, 0.0, 0.25)]
    rng = np.random.default_rng(seed)
    for index in range(planks):
        high = (index - (planks - 1) / 2) * tall * 0.46 + rng.uniform(-0.04, 0.04)
        lean = rng.uniform(-0.12, 0.12)
        made.append(beam(at(-wide * 0.72, high - lean, 0.14), at(wide * 0.72, high + lean, 0.14), 0.15, 0.03, "pale_wood", seed + 20 + index, out, 0.004, ends=("broken", "sawn")))
        made += [remains.nail(at(sign * wide * 0.56, high + sign * lean * 0.8, 0.155), out, 0.018, seed + index) for sign in (-1, 1)]
    return made


def old_door(x: float, y: float, foot: float, wide: float, tall: float, seed: int) -> list[Part]:
    """A plank door in the front wall, bound with iron, a warrant nailed to it."""
    made = boards((x - wide / 2, y - 0.03, foot), (wide, 0, 0), (0, 0, tall), 5, 0.05, "wood", seed, 0.015, 0.05)
    for high in (0.22, 0.74):
        made.append(beam((x - wide / 2, y - 0.075, foot + tall * high), (x + wide * 0.36, y - 0.075, foot + tall * high), 0.075, 0.022, "iron", seed + int(high * 50), narrow=0.45))
        made += [remains.nail((x + wide * share, y - 0.088, foot + tall * high), FRONT, 0.020, seed) for share in (-0.40, -0.14, 0.12)]
    made += [beam((x + sign * (wide / 2 + 0.08), y - 0.05, foot - 0.02), (x + sign * (wide / 2 + 0.08), y - 0.05, foot + tall + 0.05), 0.17, 0.18, "dark_wood", seed + 12 + sign, cuts=1) for sign in (-1, 1)]
    made.append(beam((x - wide / 2 - 0.28, y - 0.07, foot + tall + 0.10), (x + wide / 2 + 0.28, y - 0.07, foot + tall + 0.08), 0.22, 0.22, "dark_wood", seed + 15, cuts=1))
    made += remains.parchment((x + 0.02, y - 0.065, foot + tall * 0.66), FRONT, 0.24, 0.36, seed)
    return made


def cottage() -> Prop:
    """A thatched hovel sinking at the ridge, its windows boarded over a sick light, an ox's skull above its door."""
    wide, deep, foot, high, top = 2.22, 1.72, 0.42, 2.35, 4.15
    parts = [
        beam((-wide - 0.12, 0, foot / 2), (wide + 0.12, 0, foot / 2), foot, 2 * deep + 0.24, "masonry", 1, bend=0, rough=0.03),
        *[panel([(-wide, foot), (wide, foot), (wide, high), (-wide, high)], 0.16, "plaster", (0, side * deep, 0), along((-side, 0, 0), (0, side, 0))[:, [0, 1, 2]], 3 + side) for side in (-1, 1)],
        *[panel([(-deep, foot), (deep, foot), (deep, high), (0, top), (-deep, high)], 0.16, "plaster", (side * wide, 0, 0), np.stack([(0, side, 0), (0, 0, 1), (side, 0, 0)], -1).astype(np.float32), 6 + side) for side in (-1, 1)],
    ]
    parts += frame(wide, deep, foot, high, top)
    parts += thatch_roof(2.70, 2.10, 2.16, 4.42)
    parts.append(beam((-0.1, -0.75, 2.42), (1.7, -0.75, 2.42), 1.1, 0.05, "coals", 62, (0, 0, 1), 0, 0, 0))
    parts += chimney(-1.35, 0.62)
    parts += old_door(0.42, -deep - 0.08, 0.12, 0.92, 1.72, 40)
    parts += [beam((-0.2, -deep - 0.36, 0.07), (1.05, -deep - 0.36, 0.06), 0.46, 0.15, "rock", 60, (0, 0, 1), 0, 0.12)]
    parts += remains.beast_skull((0.42, -deep - 0.62, 2.42), 0.80, (-24, 0, 0))
    parts += [part for x, seed in ((-1.32, 70), (1.62, 90)) for part in barred_window(x, -deep - 0.085, 1.42, 0.58, 0.62, FRONT, seed)]
    parts += [part for side, seed in ((LEFT, 110), (RIGHT, 130)) for part in barred_window(side[0] * (wide + 0.085), 0.1, 1.45, 0.58, 0.60, side, seed, 1)]
    parts += barred_window(0.75, deep + 0.085, 1.45, 0.62, 0.60, BACK, 150, 3)
    parts += [candle for x, tall, seed in ((-0.10, 0.17, 1), (0.02, 0.10, 2), (0.98, 0.14, 3)) for candle in remains.candle((x, -deep - 0.42, 0.145), tall, 0.030, seed)]
    parts += charms(-0.62, -deep - 0.44, 2.10)
    parts += [remains.skull((-1.92, -deep - 0.24, 0.13), 0.27, (12, 8, 24)), remains.skull((-1.66, -deep - 0.30, 0.10), 0.24, (-20, 30, -40), jaw=False, seed=2)]
    stains = (Stain("soot", (-1.35, 0.62, 4.9), (0.7, 0.7, 0.9)), Stain("blood", (0.55, -deep - 0.1, 0.75), (0.42, 0.30, 0.70)), Stain("soot", (1.62, -deep, 1.95), (0.42, 0.3, 0.55)), Stain("soot", (-1.32, -deep, 1.95), (0.38, 0.3, 0.5)))
    return Prop(parts, 2048, crooked((0.020, -0.012), 0.30, (2.4, 4.4), 2.7, 0.07, 1), mud=0.45, moss=0.55, shade_reach=0.7, stains=stains)


def frame(wide: float, deep: float, foot: float, high: float, top: float) -> list[Part]:
    """The timbers that hold a cottage up: posts, rails, braces and gable struts."""
    made = []
    for side in (-1, 1):
        y, out = side * (deep + 0.05), (0, side, 0)
        made += [beam((x, y, foot - 0.03), (x, y, high), 0.20, 0.20, "dark_wood", 200 + index + side * 10, out) for index, x in enumerate((-wide, -0.42 if side < 0 else -0.6, wide))]
        made += [beam((-wide - 0.06, y, z), (wide + 0.06, y, z), 0.18, 0.18, "dark_wood", 220 + index + side * 10, out, cuts=2) for index, z in enumerate((foot + 0.06, high - 0.06))]
        made += [beam((-wide + 0.10, y, foot + 0.15), (-wide + 0.62, y, high - 0.12), 0.15, 0.15, "dark_wood", 240 + side, out), beam((wide - 0.08, y, high - 0.75), (wide - 0.55, y, high - 0.12), 0.14, 0.15, "dark_wood", 244 + side, out)]
        x, out = side * (wide + 0.05), (side, 0, 0)
        made += [
            beam((x, -deep, high - 0.05), (x, deep, high - 0.05), 0.20, 0.18, "dark_wood", 250 + side, out, cuts=1),
            beam((x, -deep, foot + 0.06), (x, deep, foot + 0.06), 0.18, 0.18, "dark_wood", 254 + side, out, cuts=1),
            beam((x, 0, high), (x, 0, top - 0.12), 0.17, 0.16, "dark_wood", 258 + side, out),
            *[beam((x, part * (deep - 0.05), high + 0.02), (x, part * 0.10, top - 0.10), 0.16, 0.16, "dark_wood", 262 + side + 3 * part, out) for part in (-1, 1)],
            *[beam((x, part * 0.95, high + 0.02), (x, part * 0.10, high + 0.85), 0.12, 0.14, "dark_wood", 270 + side + 3 * part, out) for part in (-1, 1)],
        ]
    return made


def thatch_roof(wide: float, deep: float, eave: float, ridge: float) -> list[Part]:
    """Both slopes of a thatched roof, the ends of it, and the ridge pegged down with crossed sticks."""
    made = []
    for side in (-1, 1):
        # Seen from outside, its left end first.
        ends = (-wide, wide) if side < 0 else (wide, -wide)
        tops, feet = tuple((x, side * 0.02, ridge) for x in ends), tuple((x, side * deep, eave) for x in ends)
        made += thatched(tops, feet, 0.30, seed=300 + side, holes=((1, 11), (1, 12), (2, 11), (2, 12), (2, 13), (1, 13)) if side < 0 else ())
        slope = np.array((0, side * (ridge - eave), deep), np.float32)
        made += [verge((x, 0, ridge), (x, side * deep, eave), 0.30, slope / np.linalg.norm(slope), 310 + side) for x in (-wide, wide)]
        made += [beam((x, side * 0.05, ridge - 0.05), (x + 0.03, side * (deep - 0.12), eave + 0.05), 0.11, 0.09, "charred", 320 + index, (0, 0, 1), ends=("sawn", "broken")) for index, x in enumerate((0.45, 0.85, 1.25))] if side < 0 else []
    made.append(pole([(x, 0, ridge + 0.20) for x in np.linspace(-wide - 0.03, wide + 0.03, 8)], [0.21, 0.24, 0.22, 0.25, 0.21, 0.23, 0.25, 0.20], "thatch", 7, seed=330, rough=0.16))
    for index, x in enumerate(np.linspace(-wide + 0.35, wide - 0.35, 6)):
        made += [beam((x + side * 0.16, side * 0.40, ridge - 0.02), (x - side * 0.14, -side * 0.26, ridge + 0.70), 0.075, 0.065, "pale_wood", 340 + index * 2 + side, (1, 0, 0), ends=("sawn", "sharp"), cuts=0) for side in (-1, 1)]
    return made


def chimney(x: float, y: float) -> list[Part]:
    return [
        beam((x, y, 2.6), (x + 0.03, y, 5.05), 0.74, 0.70, "masonry_up", 350, rough=0.06, cuts=2, narrow=0.86),
        *[beam((x - 0.42, y + side * 0.32, 5.06), (x + 0.46, y + side * 0.32, 5.08), 0.18, 0.13, "rock", 352 + side, (0, 0, 1)) for side in (-1, 1)],
        beam((x - 0.30, y - 0.1, 5.02), (x + 0.3, y + 0.1, 5.02), 0.5, 0.05, "pit", 356, (0, 0, 1), 0, 0, 0),
        pole([(x + 0.12, y, 5.0), (x + 0.16, y + 0.02, 5.42)], [0.12, 0.10], "rock", 7, seed=357, rough=0.10),
    ]


def charms(x: float, y: float, high: float) -> list[Part]:
    """Bones hung under the eave to keep worse things off."""
    made = []
    for index, (off, long) in enumerate(((0.0, 0.42), (0.17, 0.60), (0.33, 0.36))):
        made.append(remains.rope([(x + off, y, high + 0.2), (x + off + 0.01, y - 0.01, high - long)], 0.010, 1, 360 + index, sides=3))
        made.append(remains.bone((x + off - 0.10, y - 0.02, high - long - 0.05), (x + off + 0.11, y - 0.02, high - long + 0.05), 0.020, 364 + index))
    return made
