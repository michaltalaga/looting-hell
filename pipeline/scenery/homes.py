"""Where people used to live: a cottage, a butcher's house and a tall one in town."""
import numpy as np

import remains
from part import Part, Prop, Stain, along, panel, pole
from roofs import chimney, dormer, ridge_spikes, roof, thatch_roof
from timber import beam
from walls import BACK, FRONT, LEFT, RIGHT, barred_window, crooked, facing, lancet, old_door, planked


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
    return Prop(parts, 2048, crooked((0.020, -0.012), 0.30, (2.4, 4.4), 2.7, 0.07, 1), mud=0.45, moss=0.3, shade_reach=0.7, stains=stains)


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


def charms(x: float, y: float, high: float) -> list[Part]:
    """Bones hung under the eave to keep worse things off."""
    made = []
    for index, (off, long) in enumerate(((0.0, 0.42), (0.17, 0.60), (0.33, 0.36))):
        made.append(remains.rope([(x + off, y, high + 0.2), (x + off + 0.01, y - 0.01, high - long)], 0.010, 1, 360 + index, sides=3))
        made.append(remains.bone((x + off - 0.10, y - 0.02, high - long - 0.05), (x + off + 0.11, y - 0.02, high - long + 0.05), 0.020, 364 + index))
    return made


def house() -> Prop:
    """A butcher's house of black planks over stone, spiked along its ridge, a red light behind every pane."""
    wide, deep, stone, eave, top = 2.55, 1.95, 1.75, 2.75, 5.10
    front = -deep - 0.02
    parts = [beam((-wide - 0.10, 0, 0.18), (wide + 0.10, 0, 0.18), 0.40, 2 * deep + 0.36, "masonry", 1, bend=0, rough=0.02)]
    for out, spot, half in ((FRONT, (0, front, 0), wide), (BACK, (0, deep, 0), wide), (LEFT, (-wide, 0, 0), deep), (RIGHT, (wide, 0, 0), deep)):
        parts.append(panel([(-half, 0.30), (half, 0.30), (half, stone), (-half, stone)], 0.24, "masonry", spot, facing(out), 2))
        ends = out in (LEFT, RIGHT)
        parts += planked(spot, out, 2 * half + (0.20 if ends else 0.24), stone, eave, top - 0.12 if ends else eave, 10 if ends else 13, 10 + int(10 * out[0] + 3 * out[1]), "dark_wood")
        axes = facing(out)
        parts.append(beam(np.array(spot) + axes @ (-half - 0.15, stone, 0.10), np.array(spot) + axes @ (half + 0.15, stone, 0.10), 0.22, 0.20, "dark_wood", 30 + int(out[0] * 2 + out[1]), out, cuts=2))
    parts += [beam((x * (wide + 0.02), y * (deep + 0.02), 0.32), (x * (wide + 0.04), y * (deep + 0.04), eave + 0.05), 0.24, 0.24, "dark_wood", 35 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
    parts += roof(wide + 0.36, deep + 0.42, eave - 0.18, top, 7, "shingle", 40, ((2, 8), (3, 8), (3, 9)))
    parts.append(beam((1.55, -1.1, 3.45), (2.45, -1.1, 3.45), 1.0, 0.05, "coals", 49, (0, 0, 1), 0, 0, 0))
    parts += ridge_spikes((-wide - 0.36, 0, top + 0.05), (wide + 0.36, 0, top + 0.05), 15, 0.42, 50)
    parts += old_door(-0.55, front - 0.10, 0.30, 1.05, 1.85, 60)
    parts += [beam((-1.15, front - 0.42, 0.20), (0.10, front - 0.42, 0.19), 0.50, 0.16, "rock", 70, (0, 0, 1), rough=0.08), beam((-1.30, front - 0.66, 0.06), (0.25, front - 0.66, 0.07), 0.44, 0.14, "rock", 71, (0, 0, 1), rough=0.08)]
    parts += lancet((1.35, front - 0.13, 1.02), FRONT, 0.66, 0.98, 80, "blood_glass") + lancet((-2.0, front - 0.13, 1.10), FRONT, 0.42, 0.80, 84, "blood_glass")
    parts += [part for side, seed in ((LEFT, 90), (RIGHT, 100)) for part in lancet((side[0] * (wide + 0.13), 0.0, 3.35), side, 0.62, 1.10, seed, "blood_glass")]
    parts += barred_window(-(wide + 0.13), 0.55, 1.08, 0.60, 0.62, LEFT, 110, 2) + barred_window(wide + 0.13, -0.50, 1.08, 0.60, 0.62, RIGHT, 120, 1) + barred_window(0.4, deep + 0.13, 1.10, 0.70, 0.62, BACK, 130, 3)
    parts += dormer(-0.55, 3.10, 140)
    # Hooks along the front, and what hangs on them.
    parts += [part for x, seed in ((0.42, 150), (2.22, 152)) for part in (remains.rope([(x, front - 0.46, 2.52), (x, front - 0.46, 2.18)], 0.012, 1, seed, "iron", 3), remains.skull((x, front - 0.46, 2.05), 0.25, (0, 0, 20 - 14 * x), x > 1, 200, seed=seed))]
    parts += remains.beast_skull((-0.55, front - 0.66, 2.50), 0.80, (-16, 0, 0), 420, 156)
    parts += [beam((1.72, 1.02, 3.2), (1.70, 1.02, 5.72), 0.70, 0.66, "masonry_up", 160, cuts=2, rough=0.05, narrow=0.84), *[pole([(1.70 + dx, 1.02 + dy, 5.62), (1.70 + dx * 1.3, 1.02 + dy * 1.3, 5.98)], [0.035, 0.004], "iron", 4, seed=162, ends=(False, False)) for dx in (-0.22, 0.22) for dy in (-0.2, 0.2)], beam((1.50, 1.02, 5.72), (1.90, 1.02, 5.72), 0.36, 0.04, "coals", 163, (0, 0, 1), 0, 0, 0)]
    parts += [remains.skull((0.25, front - 0.55, 0.38), 0.26, (-8, 0, 24), True, 200, seed=170), remains.skull((-1.45, front - 0.40, 0.13), 0.26, (-8, 10, -24), False, 200, seed=171)] + remains.candle((0.02, front - 0.40, 0.28), 0.16, 0.034, 172) + remains.candle((-1.08, front - 0.38, 0.28), 0.10, 0.034, 173)
    stains = (Stain("blood", (-0.45, front - 0.1, 0.95), (0.45, 0.3, 0.75)), Stain("blood", (-0.5, front - 0.6, 0.2), (0.5, 0.35, 0.14)), Stain("soot", (1.7, 1.0, 5.6), (0.6, 0.6, 0.7)), Stain("soot", (1.35, front, 1.85), (0.5, 0.3, 0.5)), Stain("blood", (2.0, front - 0.1, 1.4), (0.3, 0.2, 0.5)))
    return Prop(parts, 2048, crooked((0.014, -0.016), 0.26, (2.8, 5.2), 2.9, 0.07, 21), mud=0.5, moss=0.45, shade_reach=0.8, stains=stains)


def tall_house() -> Prop:
    """A town house three floors high, each leaning out over the one below, red light in its windows and a cage where its sign should be."""
    parts = [beam((-2.10, 0, 0.16), (2.10, 0, 0.16), 0.36, 4.2, "masonry", 1, bend=0, rough=0.02)]
    floors = ((0.0, 2.55, 1.86, 1.86, "masonry"), (2.55, 4.70, 2.06, 2.06, "plaster"), (4.70, 6.30, 2.22, 2.22, "plaster"))
    for level, (low, high, wide, deep, paint) in enumerate(floors):
        for index, (out, spot, half) in enumerate(((FRONT, (0, -deep, 0), wide), (BACK, (0, deep, 0), wide), (LEFT, (-wide, 0, 0), deep), (RIGHT, (wide, 0, 0), deep))):
            axes, foot, seed = facing(out), np.array(spot, np.float32), 10 + level * 40 + index * 10
            gabled = level == 2 and out in (LEFT, RIGHT)
            outline = [(-half, low), (half, low), (half, high), *([(0, 8.25)] if gabled else []), (-half, high)]
            parts.append(panel(outline, 0.20, paint, spot, axes, seed))
            if level:
                parts += [beam(foot + axes @ (-half - 0.10, z, 0.09), foot + axes @ (half + 0.10, z, 0.09), 0.22, 0.20, "dark_wood", seed + 1 + n, out, cuts=2) for n, z in enumerate((low + 0.08, high - 0.06))]
                parts += [beam(foot + axes @ (x, low + 0.1, 0.09), foot + axes @ (x, high - 0.1, 0.09), 0.17, 0.16, "dark_wood", seed + 4 + n, out) for n, x in enumerate((-half * 0.36, half * 0.36))]
                parts += [beam(foot + axes @ (sign * half * 0.95, low + 0.18, 0.09), foot + axes @ (sign * half * 0.42, high - 0.18, 0.09), 0.14, 0.15, "dark_wood", seed + 6 + sign, out) for sign in (-1, 1)]
            if gabled:
                parts += [beam(foot + axes @ (0, high, 0.09), foot + axes @ (0, 8.05, 0.09), 0.17, 0.16, "dark_wood", seed + 8, out), *[beam(foot + axes @ (sign * half, high, 0.09), foot + axes @ (sign * 0.08, 8.15, 0.09), 0.18, 0.17, "dark_wood", seed + 9, out) for sign in (-1, 1)]]
        if level:
            parts += [beam((x * (wide + 0.02), y * (deep + 0.02), low - 0.02), (x * (wide + 0.02), y * (deep + 0.02), high + 0.04), 0.24, 0.24, "dark_wood", 150 + level * 5 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
            # The joists the floor above rests on, their ends carved to points.
            parts += [beam((x, -deep + 0.4, low - 0.08), (x, -deep - 0.20, low - 0.10), 0.16, 0.17, "dark_wood", 170 + level * 10 + n, (0, 0, 1), cuts=0, ends=("sawn", "sharp")) for n, x in enumerate(np.linspace(-1.7, 1.7, 6))]
    parts += roof(2.46, 2.56, 6.02, 8.42, 8, "slate", 200, ((2, 2), (3, 2), (3, 3)), 10)
    parts += ridge_spikes((-2.46, 0, 8.46), (2.46, 0, 8.46), 11, 0.34, 210)
    door = -1.86
    parts += old_door(-0.75, door - 0.12, 0.24, 1.05, 1.80, 220)
    parts += [beam((-1.40, door - 0.44, 0.12), (-0.10, door - 0.44, 0.12), 0.50, 0.22, "rock", 230, (0, 0, 1), rough=0.08)]
    parts += lancet((0.95, door - 0.11, 1.32), FRONT, 0.72, 1.20, 240, "blood_glass")
    parts += [part for index, x in enumerate((-1.22, 0.0, 1.22)) for part in lancet((x, -2.06 - 0.11, 3.62), FRONT, 0.50, 1.18, 250 + index * 4, "blood_glass")]
    parts += lancet((0.0, -2.22 - 0.11, 5.50), FRONT, 0.62, 0.98, 264, "blood_glass")
    parts += barred_window(1.45, -2.22 - 0.10, 5.45, 0.5, 0.56, FRONT, 270, 2) + barred_window(-1.45, -2.22 - 0.10, 5.45, 0.5, 0.56, FRONT, 280, 1)
    for side, seed in ((LEFT, 300), (RIGHT, 330)):
        parts += barred_window(side[0] * 1.97, 0.5, 1.45, 0.60, 0.66, side, seed, 2)
        parts += lancet((side[0] * 2.17, 0.0, 3.62), side, 0.52, 1.16, seed + 14, "blood_glass") + lancet((side[0] * 2.33, 0.0, 5.50), side, 0.52, 0.96, seed + 18, "blood_glass")
    parts += barred_window(0.0, 2.17, 3.62, 0.62, 0.70, BACK, 350, 2)
    # The sign: a bracket off the first floor, a cage on it.
    parts += [beam((1.52, -2.0, 4.52), (1.56, -2.42, 4.56), 0.14, 0.14, "dark_wood", 360, (0, 0, 1), cuts=0, ends=("sawn", "sharp")), beam((1.52, -2.12, 3.95), (1.55, -2.34, 4.48), 0.10, 0.10, "dark_wood", 361, (1, 0, 0), cuts=0)]
    parts += remains.cage((1.56, -2.44, 4.10), 1.35, 0.62, 370)
    parts += [remains.rag(((-1.05, -2.36, 4.66), (-0.40, -2.36, 4.66)), 1.75, "red_cloth", 380, 5, 6, 0.02, (0.03, -0.06, 0), 0.35, 0.04)]
    parts += remains.beast_skull((-0.75, door - 0.66, 2.32), 0.66, (-20, 0, 0), 400, 390)
    parts += [beam((-1.42, 1.0, 6.6), (-1.44, 1.0, 8.75), 0.62, 0.60, "brick", 395, cuts=2, rough=0.05, narrow=0.86), beam((-1.64, 1.0, 8.76), (-1.24, 1.0, 8.76), 0.34, 0.04, "coals", 396, (0, 0, 1), 0, 0, 0)]
    parts += [remains.skull((0.05, door - 0.34, 0.14), 0.27, (-8, 0, 24), True, 200, seed=400), remains.skull((-1.60, door - 0.30, 0.13), 0.26, (-8, 10, -24), False, 200, seed=401)] + remains.candle((-0.22, door - 0.42, 0.23), 0.16, 0.036, 402) + remains.candle((-1.30, door - 0.42, 0.23), 0.11, 0.036, 403)
    stains = (Stain("blood", (-0.7, door - 0.2, 0.9), (0.45, 0.4, 0.8)), Stain("soot", (-1.4, 1.0, 8.6), (0.6, 0.6, 0.8)), Stain("soot", (0.0, -2.2, 4.4), (0.5, 0.3, 0.5)), Stain("soot", (-1.22, -2.2, 4.4), (0.4, 0.3, 0.5)), Stain("blood", (1.56, -2.2, 2.7), (0.3, 0.6, 0.6)))
    return Prop(parts, 2048, crooked((-0.012, -0.010), 0.24, (6.2, 8.5), 2.4, 0.08, 31), mud=0.55, moss=0.4, shade_reach=0.9, stains=stains)
