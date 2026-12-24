"""What fire made, or left: a burnt house and an oven."""

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, lathe, panel, pole, turned
from sculpted import sculpted
from timber import beam
from walls import BACK, FRONT, LEFT, RIGHT, crooked, facing, jagged


def ruin() -> Prop:
    """What fire left of a house: walls like broken teeth, black beams, embers that won't go out, and the family."""
    wide, deep = 2.28, 1.58
    parts = [beam((-wide - 0.12, 0, 0.03), (wide + 0.12, 0, 0.03), 0.14, 2 * deep + 0.24, "masonry", 1, bend=0, rough=0.02), beam((-wide + 0.1, 0, 0.11), (wide - 0.1, 0, 0.11), 2 * deep - 0.2, 0.05, "ashes", 2, (0, 0, 1), 0, 0.02, 1)]
    parts += [
        panel(jagged(wide, 0.05, (1.62, 1.30, 1.42, 1.86, 2.10, 1.72, 2.30, 2.18)), 0.28, "masonry", (0, deep, 0), facing(BACK), 3),
        panel(jagged(deep, 0.05, (1.05, 0.72, 0.95, 1.34, 1.72)), 0.28, "masonry", (-wide, 0, 0), facing(LEFT), 4),
        panel(jagged(deep, 0.05, (1.60, 1.15, 0.62, 0.40, 0.52)), 0.28, "masonry", (wide, 0, 0), facing(RIGHT), 5),
        panel([(-wide, 0.05), (-0.55, 0.05), (-0.55, 0.62), (-0.95, 0.98), (-1.30, 0.80), (-1.75, 1.18), (-wide, 1.02)], 0.28, "masonry", (0, -deep, 0), facing(FRONT), 6),
        panel([(0.55, 0.05), (wide, 0.05), (wide, 0.50), (1.70, 0.66), (1.30, 0.42), (0.55, 0.70)], 0.28, "masonry", (0, -deep, 0), facing(FRONT), 7),
    ]
    posts = ((-0.62, -deep, 1.75, 0.05), (0.62, -deep, 1.25, -0.04), (-wide, -deep, 1.80, 0.06), (wide, deep, 2.45, -0.05), (0.2, deep - 0.06, 2.55, 0.03), (-wide, deep, 2.62, 0.05))
    parts += [beam((x, y, 0.05), (x + lean, y + 0.02, high), 0.20, 0.19, "charred", 10 + index, cuts=2, bend=0.02, rough=0.12, ends=("sawn", "broken")) for index, (x, y, high, lean) in enumerate(posts)]
    parts += [
        beam((-wide + 0.05, deep - 0.15, 2.36), (1.05, -0.70, 0.22), 0.20, 0.18, "charred", 20, (0, 0, 1), 0.02, 0.12, 2, ("sawn", "broken")),
        beam((0.24, deep - 0.1, 2.30), (wide + 0.02, deep - 0.05, 2.18), 0.18, 0.17, "charred", 21, (0, -1, 0), 0.02, 0.12, 1, ("broken", "sawn")),
        beam((1.95, 1.15, 0.20), (0.20, -1.20, 0.24), 0.18, 0.16, "charred", 22, (0, 0, 1), 0.02, 0.12, 2, ("broken", "broken")),
        beam((-1.85, -1.05, 0.18), (-0.35, 0.55, 0.62), 0.16, 0.15, "charred", 23, (0, 0, 1), 0.02, 0.12, 1, ("broken", "broken")),
        beam((-0.62, -deep - 0.02, 1.62), (0.40, -deep - 0.05, 1.18), 0.18, 0.17, "charred", 24, cuts=1, ends=("sawn", "broken")),
    ]
    ember = [ball((0, 0, 0), (0.62, 0.46, 0.20), ("prop",), "coals"), ball((0.5, 0.2, -0.02), (0.34, 0.30, 0.15), ("prop",), "coals", melt=0.1), ball((-0.55, 0.15, -0.02), (0.36, 0.28, 0.15), ("prop",), "coals", melt=0.1)]
    parts += [sculpted(ember, 0.07, 160, (0.55, 0.45, 0.12), seed=30), sculpted(ember, 0.07, 90, (-1.35, -0.30, 0.10), turned((0, 0, 50)), 0.6, seed=31)]
    parts += remains.ribs((-0.25, -0.62, 0.36), 0.62, (-60, 0, 20), 5, 32)
    parts += [remains.skull((-0.02, -1.02, 0.28), 0.27, (-24, 0, 14), True, 260, seed=33), remains.skull((0.72, -0.95, 0.24), 0.21, (-10, 20, -20), True, 200, seed=34), remains.skull((1.52, -0.80, 0.24), 0.26, (-14, -14, 20), False, 200, seed=35)]
    parts += remains.claw((0.34, -1.24, 0.24), 0.24, (-20, 0, 10), 1.0, 36) + remains.claw((1.10, -0.40, 0.24), 0.22, (-10, 14, -30), 1.2, 37)
    parts += [remains.bone((-0.7, -1.0, 0.18), (-0.35, -1.2, 0.17), 0.026, 38), remains.bone((0.9, -1.25, 0.17), (1.3, -1.15, 0.18), 0.024, 39)]
    parts += [sculpted([slab((0, 0, 0), size, ("prop",), "rock", turned(turn), 0.03)], 0.035, 50, at, seed=40 + index) for index, (at, size, turn) in enumerate((((-1.1, -1.72, 0.08), (0.18, 0.13, 0.11), (10, 12, 30)), ((1.2, -1.70, 0.07), (0.15, 0.12, 0.10), (-12, 8, 70)), ((1.75, 0.10, 0.20), (0.20, 0.15, 0.11), (6, -14, 10)), ((-1.75, 0.95, 0.20), (0.22, 0.16, 0.12), (12, 10, -30)), ((0.15, -1.62, 0.07), (0.13, 0.12, 0.08), (0, 14, 20))))]
    parts += lancet_hole(-0.95, deep, 1.15)
    stains = (Stain("soot", (-0.9, deep, 1.7), (0.7, 0.4, 0.7)), Stain("soot", (0.5, 0.4, 0.2), (1.6, 1.2, 0.35)), Stain("soot", (1.4, deep, 1.4), (0.9, 0.4, 0.8)), Stain("soot", (-wide, 0.2, 1.0), (0.4, 1.0, 0.7)), Stain("soot", (-1.4, -deep, 0.9), (0.6, 0.3, 0.4)))
    return Prop(parts, 1024, crooked((0.0, 0.0), 0.0, (0.0, 1.0), 2.5, 0.05, 41), mud=0.3, moss=0.35, shade_reach=0.6, stains=stains)


def lancet_hole(x: float, y: float, z: float) -> list[Part]:
    """A window without its glass in the back wall, the dark outside showing through its iron."""
    parts = [panel([(-0.30, -0.45), (0.30, -0.45), (0.30, 0.15), (0, 0.55), (-0.30, 0.15)], 0.30, "pit", (x, y, z), facing(FRONT), 60)]
    return parts + [pole([(x + dx, y - 0.17, z - 0.45), (x + dx * 1.2, y - 0.19, z + 0.2)], [0.016, 0.014], "iron", 4, seed=61, ends=(False, False)) for dx in (-0.15, 0.02, 0.17)]


def bread_oven() -> Prop:
    """A baker's oven built as a mouth of hell, and still hot; what it bakes had teeth."""
    clay = ("prop",)
    dome = [
        ball((0, 0.20, 0.72), (0.92, 0.88, 0.98), clay, "cob"),
        slab((0, 0.18, 0.18), (0.98, 0.92, 0.24), clay, "cob", rounding=0.08, melt=0.10),
        # A brow, cheeks and a nose over the mouth it is fed through.
        limb([(-0.62, -0.40, 1.02), (-0.34, -0.66, 1.26), (0, -0.62, 1.10), (0.34, -0.66, 1.26), (0.62, -0.40, 1.02)], [0.11, 0.14, 0.10, 0.14, 0.11], clay, "cob", melt=0.08),
        limb([(0, -0.62, 1.12), (0, -0.80, 0.98)], [0.09, 0.12], clay, "cob", melt=0.06),
        *[ball((side * 0.30, -0.66, 1.06), (0.14, 0.18, 0.085), clay, "hollow", turned((0, side * 20, 0)), melt=0.02, cut=True) for side in (-1, 1)],
        limb([(-0.48, -0.70, 0.30), (-0.44, -0.78, 0.66), (0, -0.84, 0.90), (0.44, -0.78, 0.66), (0.48, -0.70, 0.30)], [0.12, 0.12, 0.11, 0.12, 0.12], clay, "cob", melt=0.06),
        ball((0, -0.86, 0.50), (0.36, 0.62, 0.33), clay, "hollow", melt=0.03, cut=True),
        *[limb([(side * 0.62, -0.10, 1.32), (side * 0.86, -0.22, 1.62), (side * 0.84, -0.34, 1.95)], [0.13, 0.085, 0.012], clay, "horn", melt=0.05) for side in (-1, 1)],
    ]
    parts = [sculpted(dome, 0.045, 1500, seed=1)]
    parts.append(beam((-0.36, -0.56, 0.27), (0.36, -0.56, 0.27), 0.52, 0.06, "coals", 2, (0, 0, 1), 0, 0.02, 0))
    parts += [lathe([(0.052, 0.0), (0.045, 0.06), (0.0, long)], "bone", 5, (x, -0.92 + 0.12 * abs(x), z), turned((180 if up else 0, 0, 0)) @ turned((tilt, 0, 0)), 3 + index, 0.08) for index, (x, z, up, long, tilt) in enumerate(((-0.27, 0.72, True, 0.17, 0), (-0.10, 0.80, True, 0.13, 0), (0.09, 0.80, True, 0.15, 0), (0.26, 0.72, True, 0.18, 0), (-0.25, 0.25, False, 0.17, 0), (-0.06, 0.23, False, 0.12, 0), (0.12, 0.23, False, 0.14, 0), (0.28, 0.26, False, 0.17, 0)))]
    parts += [beam((-0.72, -0.98, 0.13), (0.72, -0.98, 0.13), 0.36, 0.26, "rock", 12, (0, 0, 1), rough=0.05, cuts=1)]
    parts += [beam((0.05, 0.50, 1.45), (0.07, 0.52, 2.46), 0.46, 0.44, "brick", 13, cuts=1, rough=0.05, narrow=0.82), beam((-0.18, 0.52, 2.48), (0.32, 0.52, 2.50), 0.50, 0.09, "rock", 14, (0, 0, 1), rough=0.06), beam((-0.06, 0.52, 2.55), (0.20, 0.52, 2.55), 0.24, 0.03, "coals", 15, (0, 0, 1), 0, 0, 0)]
    # Its peel, its firewood, and today's bake.
    parts += [pole([(1.02, -0.62, 0.02), (0.96, -0.20, 1.10), (0.92, 0.02, 1.62)], [0.022, 0.022, 0.022], "pale_wood", 5, seed=16), panel([(-0.13, 0.0), (0.13, 0.0), (0.12, 0.30), (0.0, 0.38), (-0.12, 0.30)], 0.02, "wood", (0.92, 0.02, 1.60), turned((-20, 0, 40)) @ facing(FRONT), 17)]
    parts += [beam((-0.98 + 0.03 * index, y, 0.09 + 0.13 * row), (-0.55 + 0.02 * index, y + 0.03, 0.10 + 0.13 * row), 0.11, 0.10, "charred" if (row + index) % 3 == 0 else "bark", 20 + row * 4 + index, (0, 0, 1), ends=("broken", "sawn"), cuts=0) for row in range(2) for index, y in enumerate((-0.98, -0.85, -0.72)[: 3 - row])]
    parts += [remains.skull((-0.42, -1.02, 0.35), 0.22, (-6, 0, -16), True, 220, seed=30), *remains.claw((0.36, -1.02, 0.29), 0.20, (-70, 0, -24), 0.8, 31), *remains.candle((0.60, -1.04, 0.26), 0.10, 0.026, 32)]
    stains = (Stain("soot", (0, -0.75, 1.0), (0.75, 0.55, 0.60)), Stain("soot", (0, 0.2, 1.75), (0.8, 0.7, 0.4)), Stain("soot", (0.06, 0.5, 2.4), (0.45, 0.45, 0.6)), Stain("blood", (0.30, -1.05, 0.26), (0.3, 0.2, 0.08)))
    return Prop(parts, 1024, mud=0.3, moss=0.25, shade_reach=0.4, stains=stains)
