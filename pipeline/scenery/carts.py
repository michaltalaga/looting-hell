"""What was wheeled in and never wheeled out: a corpse cart, a wreck, and a butcher's stall."""
import numpy as np

import remains
from forms import ball, limb
from goods import cleaver
from part import Part, Prop, Stain, all_moved, lathe, moved, pole, sheet, turned
from sculpted import sculpted
from timber import band, beam, boards, lid, staves, wheel
from walls import crooked

FRONT = (0, -1, 0)
CLAY = ("prop",)


def bed(seed: int, lost: tuple[int, ...] = ()) -> list[Part]:
    """A cart's bed about its own middle: 1.05 m wide, 1.9 long, its planks at 0; its sides stand up with stakes."""
    parts = boards((-0.50, -0.95, 0.0), (1.0, 0, 0), (0, 1.90, 0), 6, 0.045, "wood", seed, 0.02, 0.06, lost)
    parts += [beam((-0.56, y, -0.06), (0.56, y, -0.06), 0.09, 0.08, "dark_wood", seed + 1 + index, (0, 0, 1), cuts=0) for index, y in enumerate((-0.80, 0.0, 0.80))]
    for side in (-1, 1):
        parts += [beam((side * 0.53, -0.96, 0.15 + row * 0.19), (side * (0.55 + 0.02 * row), 0.96, 0.15 + row * 0.19), 0.15, 0.032, "wood", seed + 10 + row + 3 * side, (side, 0, 0), 0.004, 0.06, 0, ("sawn", "broken" if (row, side) == (1, 1) else "sawn")) for row in range(2)]
        parts += [beam((side * 0.565, y, -0.08), (side * 0.61, y, 0.47), 0.065, 0.055, "dark_wood", seed + 20 + index + 4 * side, (side, 0, 0), cuts=0, ends=("sawn", "sharp")) for index, y in enumerate((-0.80, 0.0, 0.80))]
    parts += [beam((-0.52, 0.95, 0.15 + row * 0.19), (0.52, 0.95, 0.15 + row * 0.19), 0.15, 0.032, "wood", seed + 30 + row, (0, 1, 0), 0.004, 0.06, 0) for row in range(2)]
    return parts


def cart() -> Prop:
    """The cart that comes for the dead, full, with a bell to say so."""
    axle, high = 0.42, 0.72
    parts = all_moved(bed(1), (0, 0.42, high))
    parts += [part for side in (-1, 1) for part in wheel((side * 0.74, axle, 0.55), 0.55, (side, 0, 0.04 * side), 8, 0.085, 40 + side, broken=(3,) if side > 0 else (), lost=())]
    parts.append(beam((-0.80, axle, 0.55), (0.80, axle, 0.55), 0.11, 0.11, "dark_wood", 45, (0, 0, 1), cuts=0))
    parts += [beam((side * 0.40, 0.2, high - 0.09), (side * 0.36, -1.98, 0.52), 0.085, 0.080, "dark_wood", 46 + side, (0, 0, 1), cuts=3, bend=0.01, narrow=0.75) for side in (-1, 1)]
    parts += [beam((-0.42, -1.58, 0.60), (0.42, -1.58, 0.60), 0.07, 0.06, "dark_wood", 49, (0, 0, 1), cuts=0), beam((0.30, -0.62, 0.60), (0.34, -0.72, 0.0), 0.06, 0.055, "wood", 50, cuts=0)]
    # Its load: wound in sheets, thrown on as they came.
    parts += remains.shrouded((-0.26, 1.30, high + 0.17), (-0.20, -0.42, high + 0.14), 0.20, 60)
    parts += remains.shrouded((0.24, -0.46, high + 0.16), (0.26, 1.26, high + 0.15), 0.20, 61)
    parts += remains.shrouded((0.10, 1.22, high + 0.42), (-0.10, -0.62, high + 0.38), 0.19, 62)
    parts += remains.claw((0.60, 0.62, high + 0.34), 0.21, (0, 128, 0), 1.7, 63)
    parts += [remains.skull((-0.34, -0.40, high + 0.40), 0.23, (-16, 12, -20), True, 220, seed=64)]
    parts += [beam((-0.56, 1.34, high), (-0.58, 1.36, high + 0.98), 0.055, 0.05, "dark_wood", 65, cuts=1, ends=("sawn", "sharp")), beam((-0.58, 1.36, high + 0.90), (-0.22, 1.36, high + 0.93), 0.045, 0.04, "dark_wood", 66, cuts=0)]
    parts += [lathe([(0.0, 0.17), (0.035, 0.16), (0.055, 0.11), (0.065, 0.04), (0.090, 0.0), (0.075, 0.005)], "bronze", 9, (-0.28, 1.36, high + 0.70), seed=67), pole([(-0.28, 1.36, high + 0.68), (-0.28, 1.36, high + 0.92)], [0.014, 0.008], "iron", 4, seed=68)]
    parts += remains.chain([(-0.40, -1.90, 0.52), (-0.10, -1.92, 0.34), (0.20, -1.92, 0.36), (0.38, -1.90, 0.52)], 0.085, 69)
    parts += [lathe([(0.075, 0.0), (0.085, 0.10), (0.07, 0.17), (0.03, 0.20)], "iron", 6, (0.62, -0.50, high + 0.02), seed=70), *remains.candle((0.62, -0.50, high + 0.20), 0.05, 0.022, 71)]
    stains = (Stain("blood", (0.20, 1.35, high + 0.1), (0.4, 0.2, 0.34)), Stain("blood", (0.58, 0.6, high + 0.10), (0.12, 0.30, 0.30)), Stain("blood", (0.0, 1.1, high + 0.45), (0.2, 0.2, 0.2)))
    return Prop(parts, 1024, mud=0.55, moss=0.15, shade_reach=0.4, stains=stains)


def broken_cart() -> Prop:
    """A cart thrown on its side, its horse left in the traces long ago."""
    tilt = turned((0, 0, 90)) @ turned((0, 58, 0))
    spot = np.array((0.15, 0.30, 0.62), np.float32)
    parts = [moved(part, spot, tilt) for part in bed(3, (2,))]
    parts += [moved(part, spot, tilt) for part in wheel((-0.72, 0.0, -0.18), 0.55, (-1, 0, 0), 8, 0.085, 40, broken=(1, 2), lost=(1,))]
    parts += [moved(beam((-0.80, 0, -0.18), (0.66, 0, -0.18), 0.11, 0.11, "dark_wood", 45, (0, 0, 1), cuts=0, ends=("sawn", "broken")), spot, tilt)]
    parts += wheel((-1.18, -0.52, 0.09), 0.52, (0.10, 0.05, 1), 8, 0.085, 50, broken=(4,), lost=(4, 5))
    parts += [beam((0.95, y, z), (1.95, y - 0.12, 0.05), 0.08, 0.075, "dark_wood", 52 + index, (0, 0, 1), cuts=2, ends=("sawn", "broken" if index else "sawn")) for index, (y, z) in enumerate(((-0.15, 0.22), (0.55, 0.85)))]
    # The horse: ribs, spine and skull, half sunk in the mud.
    parts += remains.ribs((1.32, -0.42, 0.24), 0.92, (-84, 0, 78), 6, 60)
    head = remains.beast_skull((0, 0, 0), 0.62, (0, 0, 0), 380, 61)
    parts += [moved(part, (1.72, -0.82, 0.18), turned((-74, 0, 40))) for part in head]
    parts += [remains.bone((0.75, -0.80, 0.06), (1.15, -0.92, 0.05), 0.032, 62), remains.bone((0.86, -0.98, 0.05), (1.28, -0.70, 0.08), 0.030, 63)]
    parts += [moved(part, (-0.28, -0.62, 0.22), turned((92, 0, 24))) for part in (*staves(((0.17, -0.30), (0.215, 0.0), (0.17, 0.30)), 10, 0.024, "wood", 64, lost=(3,), broken=(4, 7)), band(0.225, (0, 0, 0.14), 0.04, 0.008, sides=10), band(0.225, (0, 0, -0.14), 0.04, 0.008, sides=10), lathe([(0.19, 0.0), (0.15, 0.29), (0.0, 0.29)], "pit", 9, seed=65), lathe([(0.0, -0.29), (0.15, -0.29), (0.19, 0.0)], "pit", 9, seed=66))]
    parts += [remains.skull((-0.62, -0.86, 0.12), 0.23, (-12, 14, -24), True, 200, seed=67), remains.skull((0.16, -0.86, 0.10), 0.22, (24, -30, 20), False, 180, seed=68), remains.skull((-0.02, -0.98, 0.10), 0.22, (-20, 60, 40), False, 180, seed=69)]
    parts.append(sheet_over(70))
    stains = (Stain("blood", (-0.2, -0.75, 0.05), (0.5, 0.35, 0.18)), Stain("blood", (0.3, 0.0, 0.62), (0.5, 0.4, 0.25)))
    return Prop(parts, 1024, mud=0.45, moss=0.5, shade_reach=0.45, stains=stains)


def sheet_over(seed: int) -> Part:
    """The wreck's torn cover, sliding off its upper side."""
    return remains.rag(((-0.62, 0.02, 1.36), (0.42, 0.0, 1.38)), 0.92, "cloth", seed, 9, 5, 0.05, (0.05, -0.42, 0), 0.5, 0.06)


def market_stall() -> Prop:
    """A stall still selling meat, under an awning made of flags, though nobody should ask of what."""
    parts = [beam((x, y, 0), (x + 0.02, y, high), 0.085, 0.085, "dark_wood", 1 + index, cuts=2, bend=0.012, ends=("sawn", "sharp")) for index, (x, y, high) in enumerate(((-1.16, -0.58, 1.98), (1.16, -0.58, 1.94), (-1.16, 0.60, 2.36), (1.16, 0.60, 2.34)))]
    parts += [beam((-1.24, -0.58, 1.88), (1.24, -0.58, 1.86), 0.07, 0.07, "dark_wood", 6, cuts=2), beam((-1.24, 0.60, 2.26), (1.24, 0.60, 2.24), 0.07, 0.07, "dark_wood", 7, cuts=2)]
    parts += [beam((x, -0.62, 1.86), (x, 0.64, 2.26), 0.06, 0.06, "dark_wood", 8 + index, (0, 0, 1), cuts=0) for index, x in enumerate((-1.16, 0.0, 1.16))]
    parts += boards((-1.22, -0.70, 0.84), (0, 0.62, 0), (2.44, 0, 0), 3, 0.05, "wood", 12, 0.01, 0.05)
    parts += boards((-1.16, -0.66, 0.05), (2.32, 0, 0), (0, 0, 0.78), 11, 0.03, "wood", 16, 0.05, 0.10, lost=(7,), broken=(3,))
    parts += [beam((side * 1.16, -0.62, 0.45), (side * 1.16, 0.62, 0.45), 0.09, 0.05, "dark_wood", 30 + side, (side, 0, 0), cuts=0) for side in (-1, 1)]
    parts += awning()
    # What is for sale: a flank and a leg on hooks, heads by the piece, and today's special.
    leg = [limb([(0, 0, 0.0), (0.01, 0, -0.20), (0, -0.01, -0.42), (0.02, 0, -0.60)], [(0.06, 0.05), (0.115, 0.10), (0.085, 0.075), (0.045, 0.045)], CLAY, "meat"), limb([(0.02, 0, -0.56), (0.03, 0, -0.72)], [0.024, 0.026], CLAY, "bone", melt=0.01)]
    parts.append(sculpted(leg, 0.022, 200, (-0.84, -0.50, 1.66), seed=31))
    parts += remains.ribs((-0.36, -0.46, 1.42), 0.56, (0, 0, 30), 5, 32)
    parts.append(sculpted([limb([(0, 0, 0.22), (0.02, 0.05, 0.0), (0, 0.03, -0.24)], [(0.10, 0.05), (0.17, 0.06), (0.12, 0.05)], CLAY, "meat")], 0.028, 150, (-0.36, -0.42, 1.42), turned((0, 0, 30)), seed=33))
    parts += [remains.rope([(x, -0.54, 1.86), (x, -0.50, 1.86 - long)], 0.010, 1, seed, "iron", 3) for x, long, seed in ((-0.84, 0.18, 34), (-0.36, 0.16, 36), (0.86, 0.34, 38))]
    parts.append(remains.skull((0.86, -0.50, 1.40), 0.25, (4, 0, -14), True, 240, seed=39))
    parts += [remains.skull((x, y, 0.985), 0.23, turn, jaw, 200, seed=40 + index) for index, (x, y, turn, jaw) in enumerate(((0.96, -0.34, (-4, 0, -14), True), (0.70, -0.36, (-4, 0, 4), True), (0.83, -0.12, (-4, 0, -6), True)))]
    joint = [ball((0, 0, 0), (0.15, 0.10, 0.075), CLAY, "meat"), ball((0.13, 0.02, 0.0), (0.08, 0.07, 0.055), CLAY, "meat", melt=0.03), ball((-0.15, 0, 0.0), (0.035, 0.035, 0.03), CLAY, "bone", melt=0.01)]
    parts += [sculpted(joint, 0.024, 130, (-0.52, -0.44, 0.93), turned((0, 0, 20)), seed=44), sculpted(joint, 0.024, 110, (-0.26, -0.26, 0.93), turned((0, 10, 130)), 0.8, seed=45)]
    parts += remains.claw((0.22, -0.40, 0.885), 0.20, (-78, 0, 20), 0.5, 46)
    blade, back = np.array((0.94, -0.30, 0.16)), np.array((-0.12, 0.13, 0.98))
    parts += cleaver((-0.86, -0.40, 0.87), np.stack([blade, back, np.cross(blade, back)], -1).astype(np.float32), 60)
    parts += remains.candle((1.14, -0.58, 0.865), 0.10, 0.026, 47) + remains.candle((-1.12, -0.24, 0.865), 0.13, 0.026, 48)
    parts += remains.parchment((0.52, -0.69, 0.74), FRONT, 0.26, 0.34, 49)
    parts += [moved(part, (0.96, 0.36, 0.0)) for part in (*staves(((0.17, 0.0), (0.21, 0.25), (0.18, 0.50)), 10, 0.024, "wood", 50), band(0.212, (0, 0, 0.12), 0.04, 0.008, sides=10), band(0.218, (0, 0, 0.38), 0.04, 0.008, sides=10), lathe([(0.17, 0.44), (0.0, 0.45)], "gore", 10, seed=51))]
    parts += [moved(part, (-0.62, 0.34, 0.0)) for part in lid((0, 0, 0.03), 0.24, 0.03, 4, None, "dark_wood", 52)]
    stains = (Stain("blood", (-0.55, -0.45, 0.88), (0.48, 0.30, 0.08)), Stain("blood", (-0.50, -0.70, 0.60), (0.42, 0.10, 0.36)), Stain("blood", (0.25, -0.45, 0.88), (0.18, 0.2, 0.06)), Stain("blood", (0.86, -0.5, 1.24), (0.12, 0.12, 0.12)))
    return Prop(parts, 1024, crooked((0.012, -0.01), 0.0, (0.0, 1.0), 1.2, 0.03, 15), mud=0.35, moss=0.1, shade_reach=0.4, stains=stains)


def awning() -> list[Part]:
    """Striped cloth sagging over the stall between its poles, torn through and patched, its hem in tatters."""
    columns, rows = 12, 5
    xs = np.linspace(-1.27, 1.27, columns + 1)
    made = []
    for stripe in range(columns):
        surface, flat = np.zeros((rows + 1, 2, 3), np.float32), np.zeros((rows + 1, 2, 3), np.float32)
        for row in range(rows + 1):
            for end in range(2):
                x = xs[stripe + end]
                down = row / (rows - 1)
                if row == rows:
                    # The hem hangs over the front.
                    tear = np.random.default_rng(900 + stripe + end).uniform(0.12, 0.34)
                    surface[row, end] = (x, -0.70, 1.90 - tear)
                else:
                    sag = 0.13 * np.sin(np.pi * down) * (0.55 + 0.45 * np.sin(np.pi * ((x + 1.27) % 1.27) / 1.27))
                    surface[row, end] = (x, 0.68 - 1.36 * down, 2.36 - 0.42 * down - sag)
                flat[row, end] = (row * 0.30, x, 0)
        kept = np.ones((rows, 1), bool)
        if stripe in (3, 8):
            kept[2] = False
        if stripe == 9:
            kept[1:3] = False
        made.append(sheet(surface[:, ::-1], flat[:, ::-1], "red_cloth" if stripe % 2 else "cloth", seed=70 + stripe, kept=kept))
    return made
