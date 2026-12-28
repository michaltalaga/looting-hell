"""The city of Dis: iron-red brick, black slate, red windows, and the offices Hell runs its souls through."""
import numpy as np

import remains
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from roofs import ridge_spikes, roof
from things import lantern
from timber import beam, boards, shingled
from walls import BACK, FRONT, LEFT, RIGHT, crooked, facing, gothic, lancet

from infernal.bits import arm, beast_paw, coal_bed, ring, rubble, screaming, spikes
from infernal.chapel import running
from infernal.fair import horned


def walls_of(half: float, deep: float, low: float, high: float, thick: float, paint: str, seed: int) -> list[Part]:
    """Four walls round a room this large, `half` and `deep` half its size."""
    made = [panel([(-half, low), (half, low), (half, high), (-half, high)], thick, paint, (0, side * (deep - thick / 2), 0), facing((0, side, 0)), seed + side) for side in (-1, 1)]
    return made + [panel([(-deep, low), (deep, low), (deep, high), (-deep, high)], thick, paint, (side * (half - thick / 2), 0, 0), facing((side, 0, 0)), seed + 3 + side) for side in (-1, 1)]


def doorway(x: float, y: float, foot: float, wide: float, tall: float, seed: int) -> list[Part]:
    """A pointed door of black boards in a frame of stone, bound with iron, a face to knock at."""
    outline = [(across, up + tall / 2 + foot) for across, up in gothic(wide, -tall / 2, tall * 0.12, tall / 2)]
    frame = [(x + across * 1.14, y - 0.06, (up - foot) * 1.04 + foot) for across, up in (*outline[1:], outline[0])]
    made = [panel(outline, 0.06, "charred", (x, y, 0), facing(FRONT), seed), pole(frame, [0.095] * len(frame), "cave_stone", 6, seed=seed + 1, rough=0.10)]
    for index in range(4):
        across = -wide / 2 + wide * (index + 0.5) / 4
        made.append(beam((x + across, y - 0.05, foot), (x + across, y - 0.05, foot + tall * (0.97 - abs(across) / wide * 1.0)), wide / 4 * 0.93, 0.05, "dark_wood", seed + 2 + index, cuts=1))
    made += [beam((x - wide * 0.46, y - 0.085, foot + tall * share), (x + wide * 0.42, y - 0.085, foot + tall * share), 0.075, 0.022, "iron", seed + 8 + index, cuts=0) for index, share in enumerate((0.16, 0.52))]
    return made + [screaming((x, y - 0.10, foot + tall * 0.36), wide * 0.42, (0, 0, 0), "black_iron", seed + 12, 240, 0.8), ring((x, y - 0.21, foot + tall * 0.27), wide * 0.10, 0.013, (76, 0, 0), "iron", 9, seed + 13)]


def dis_house() -> Prop:
    """A narrow house of iron-red brick under black slates, red light in its pointed windows, spikes along its ridge."""
    parts = [beam((-2.15, 0, 0.22), (2.15, 0, 0.22), 0.52, 3.72, "dis_blocks", 1, bend=0, rough=0.012, cuts=3)]
    parts += walls_of(2.0, 1.70, 0.44, 3.66, 0.22, "dis_brick", 4) + [panel([(-1.70, 3.60), (1.70, 3.60), (0, 6.08)], 0.22, "dis_brick", (side * 1.89, 0, 0), facing((side, 0, 0)), 10 + side) for side in (-1, 1)]
    parts += [beam((-2.18, side * 1.78, 2.06), (2.18, side * 1.78, 2.06), 0.26, 0.24, "charred", 14 + side, (0, side, 0), cuts=3) for side in (-1, 1)] + [beam((side * 2.08, -1.84, 2.06), (side * 2.08, 1.84, 2.06), 0.26, 0.24, "charred", 17 + side, (side, 0, 0), cuts=2) for side in (-1, 1)] + [beam((side * 1.98, end * 1.70, 0.46), (side * 1.98, end * 1.70, 3.64), 0.27, 0.26, "cave_stone", 20 + side + 3 * end, (0, end, 0), cuts=2, rough=0.03) for side in (-1, 1) for end in (-1, 1)]
    parts += roof(2.30, 1.98, 3.42, 6.12, 8, "slate", 30, holes=((4, 8), (4, 9), (5, 8), (2, 3)), columns=12) + ridge_spikes((-2.24, 0, 6.16), (0.85, 0, 6.16), 8, 0.42, 40)
    # A room under the hole in the roof that is lit.
    parts += [beam((-1.7, -0.70, 4.42), (0.2, -0.70, 4.42), 0.9, 0.05, "coals", 48, (0, 0, 1), 0, 0, 0)]
    parts += doorway(0.0, -1.72, 0.44, 0.92, 1.56, 50)
    windows = [(-1.28, -1.71, 1.32, FRONT, 0.54, 1.00), (1.28, -1.71, 1.32, FRONT, 0.54, 1.00), (-1.10, -1.71, 2.86, FRONT, 0.56, 1.04), (1.10, -1.71, 2.86, FRONT, 0.56, 1.04), (2.01, 0.20, 2.86, RIGHT, 0.56, 1.04), (-2.01, 0.20, 2.86, LEFT, 0.56, 1.04), (2.01, 0.0, 4.60, RIGHT, 0.46, 0.90), (-2.01, 0.0, 4.60, LEFT, 0.46, 0.90), (-0.9, 1.71, 2.86, BACK, 0.56, 1.04), (0.9, 1.71, 1.30, BACK, 0.56, 1.00)]
    parts += [part for index, (x, y, z, out, wide, tall) in enumerate(windows) for part in lancet((x, y, z), out, wide, tall, 70 + index * 6, "ember")]
    parts += [screaming((x, -1.86, 2.08), 0.36, (0, 0, 0), "charred", 140 + index, 200, 0.7) for index, x in enumerate((-1.75, -0.62, 0.62, 1.75))] + all_moved(horned((0, 0, 0), 0.40, 146), (0, -1.86, 2.28))
    parts += [beam((1.35, 0.70, 4.30), (1.35, 0.70, 6.56), 0.62, 0.60, "dis_round", 150, cuts=2, rough=0.03, narrow=0.92), beam((1.02, 0.70, 6.52), (1.68, 0.70, 6.52), 0.70, 0.17, "cave_stone", 151, (0, 0, 1), cuts=0, rough=0.05), coal_bed((1.35, 0.70, 6.58), 0.23, 0.08, 152)]
    # The one who came to the wrong door, and what is left out for the night.
    parts += [arm((-1.32, -1.74, 1.28), (40, 0, 8), 0.44, 160, triangles=240, grip=1.2), remains.skull((0.72, -1.87, 0.34), 0.27, (-12, 0, 16), True, 240, seed=161), *remains.candle((-0.70, -1.84, 0.48), 0.15, 0.040, 162), *remains.candle((-0.56, -1.86, 0.48), 0.09, 0.036, 164), *lantern((1.98, -1.90, 1.92), 166, 0.80), *remains.parchment((0.66, -1.75, 1.26), FRONT, 0.20, 0.34, 172)]
    parts += running([(-1.32, -1.80, 0.86, 0.36), (1.18, -1.74, 2.34, 0.22)], 174)
    stains = (Stain("soot", (-1.1, -1.7, 3.45), (0.40, 0.3, 0.35)), Stain("soot", (1.1, -1.7, 3.45), (0.40, 0.3, 0.35)), Stain("soot", (1.35, 0.7, 6.4), (0.5, 0.5, 0.5)), Stain("blood", (-1.3, -1.75, 0.95), (0.25, 0.15, 0.4)))
    return Prop(parts, 2048, crooked((0.016, -0.010), 0.18, (3.4, 6.2), 2.3, 0.05, 5), mud=0.3, moss=0.0, shade_reach=0.6, stains=stains)


def dis_tower() -> Prop:
    """A round watch tower with a crown of battlements, its beacon in an iron basket on top."""
    parts = [lathe([(1.74, 0.0), (1.70, 0.30), (1.58, 0.84), (1.46, 0.90)], "dis_round_blocks", 20, seed=1, rough=0.015, smooth_skin=False), lathe([(1.49, 0.78), (1.42, 2.86), (1.33, 5.20), (1.36, 5.36)], "dis_round", 20, seed=2, rough=0.012, smooth_skin=False), lathe([(1.36, 5.26), (1.54, 5.46), (1.68, 5.60), (1.68, 6.00), (1.40, 6.02), (1.38, 5.86), (0.0, 5.84)], "dis_round", 20, seed=3, rough=0.012, smooth_skin=False)]
    parts += [ring((0, 0, 2.92), 1.43, 0.085, (0, 0, 0), "cave_stone", 20, 5, 6), ring((0, 0, 5.62), 1.67, 0.075, (0, 0, 0), "cave_stone", 20, 6, 6)]
    for step in range(8):
        a = 2 * np.pi * (step + 0.5) / 8
        x, y = 1.51 * np.cos(a), 1.51 * np.sin(a)
        parts += [beam((x, y, 5.96), (x, y, 6.58 - (0.26 if step == 6 else 0)), 0.60, 0.36, "dis_round", 10 + step, (np.cos(a), np.sin(a), 0), cuts=1, rough=0.04)]
        parts += [screaming((1.62 * np.cos(a + 0.39), 1.62 * np.sin(a + 0.39), 5.44), 0.46, (0, 0, float(np.degrees(a + 0.39)) + 90), "cave_stone", 20 + step, 200, 0.8)]
    # The beacon.
    parts += [pole([(0.62 * np.cos(a), 0.62 * np.sin(a), 5.84), (0.20 * np.cos(a), 0.20 * np.sin(a), 6.14), (0.30 * np.cos(a), 0.30 * np.sin(a), 6.36)], [0.040, 0.036, 0.034], "iron", 5, seed=30 + index) for index, a in enumerate(np.radians((30, 150, 270)))] + [lathe([(0.0, 6.28), (0.40, 6.36), (0.60, 6.60), (0.62, 6.70), (0.54, 6.68), (0.44, 6.54), (0.0, 6.52)], "black_iron", 14, seed=34), coal_bed((0, 0, 6.56), 0.50, 0.14, 35)] + spikes([((0.61 * np.cos(a), 0.61 * np.sin(a), 6.66), (0.68 * np.cos(a), 0.68 * np.sin(a), 6.90)) for a in np.linspace(0, 2 * np.pi, 9, endpoint=False)], 0.028, 40)
    for index, (turn, z) in enumerate(((-90, 3.90), (-150, 2.02), (-30, 2.16), (30, 4.10), (150, 3.90), (90, 2.30))):
        a = np.radians(turn)
        out = 1.49 - 0.032 * z
        parts += lancet((out * np.cos(a), out * np.sin(a), z), (np.cos(a), np.sin(a), 0.0), 0.42, 0.98, 50 + index * 6, "ember")
    parts += doorway(0.0, -1.56, 0.14, 0.88, 1.62, 100) + [beam((-0.62, -1.62, 0.07), (0.62, -1.62, 0.07), 0.26, 0.15, "cave_stone", 116, (0, 0, 1), cuts=1)] + all_moved(horned((0, 0, 0), 0.42, 118), (0, -1.66, 2.16))
    # Hung out as a warning, and what he was hung out for.
    parts += [beam((0.98, -1.02, 5.42), (1.18, -1.24, 5.44), 0.14, 0.14, "dark_wood", 122, (0, 0, 1), cuts=0), *remains.chain([(1.13, -1.17, 5.36), (1.13, -1.17, 4.60)], 0.12, 124), *remains.shackle((1.13, -1.17, 4.50), 0.075, 0.018, (90, 0, 40), 128), remains.bone((1.13, -1.17, 4.44), (1.10, -1.20, 4.12), 0.030, 130), *remains.claw((1.10, -1.20, 4.02), 0.20, (176, 0, 40), 0.3, 131)]
    parts += [remains.rag(((-0.40, -1.44, 5.28), (0.40, -1.44, 5.28)), 1.30, "red_cloth", 134, 8, 7, 0.06, ragged=0.6, fold=0.05), *remains.candle((-0.70, -1.52, 0.10), 0.15, 0.040, 136), remains.skull((0.78, -1.60, 0.14), 0.26, (-12, 0, 20), True, 240, seed=138)]
    stains = (Stain("soot", (0, 0, 6.5), (1.0, 1.0, 0.4)), Stain("blood", (1.1, -1.05, 3.6), (0.2, 0.25, 0.6)), Stain("soot", (0, -1.4, 4.5), (0.3, 0.3, 0.35)))
    return Prop(parts, 2048, mud=0.3, moss=0.0, shade_reach=0.6, stains=stains)


def dis_gate() -> Prop:
    """The way in, all hope to be left at it: two squat towers, a pointed arch between, its portcullis half down."""
    parts = []
    for side in (-1, 1):
        x = side * 1.95
        parts += [beam((x, 0, 0.50), (x, 0, 4.02), 1.20, 1.28, "dis_round", 10 + side, bend=0, cuts=5, rough=0.015), beam((x, 0, 0.0), (x, 0, 0.62), 1.40, 1.44, "dis_blocks", 13 + side, (0, -1, 0), 0, cuts=1, rough=0.02), beam((x - 0.72, 0, 4.10), (x + 0.72, 0, 4.10), 1.62, 0.27, "cave_stone", 16 + side, (0, 0, 1), cuts=2, rough=0.03)]
        point = np.array((x, 0.0, 5.42))
        for index, (start, end) in enumerate((((-0.68, -0.80), (0.68, -0.80)), ((0.68, -0.80), (0.68, 0.80)), ((0.68, 0.80), (-0.68, 0.80)), ((-0.68, 0.80), (-0.68, -0.80)))):
            first, last = np.array((x + start[0], start[1], 4.20)), np.array((x + end[0], end[1], 4.20))
            parts += shingled((tuple(point + (first - (x, 0, 4.20)) * 0.06), tuple(point + (last - (x, 0, 4.20)) * 0.06)), (tuple(first), tuple(last)), 5, "slate", 20 + index * 7 + 30 * (side > 0), 0.05, 6)
        parts += spikes([((x, 0, 5.30), (x, 0, 5.52))], 0.045, 80 + side) + lancet((x, -0.65, 2.86), FRONT, 0.34, 1.00, 84 + side * 4, "ember") + lancet((x, 0.65, 2.86), BACK, 0.34, 1.00, 94 + side * 4, "ember") + all_moved(horned((0, 0, 0), 0.52, 100 + side * 4), (x, -0.76, 1.72))
        parts += [ring((x, -0.70, 0.86), 0.12, 0.020, (90, 0, 0), "iron", 10, 108 + side), *remains.chain([(x, -0.73, 0.75), (x - side * 0.30, -0.80, 0.24), (x - side * 0.62, -0.66, 0.04)], 0.11, 110 + side)]
    # The arch between them, and all who wrote on it.
    curve = [(1.34 * np.cos(a), 2.18 + 1.02 * np.sin(a) ** 0.92) for a in np.linspace(0.0, np.pi, 9)]
    parts += [panel([(low[0], low[1]), (low[0], 4.04), (high[0], 4.04), (high[0], high[1])], 0.86, "dis_brick", (0, 0, 0), facing(FRONT), 120 + index) for index, (low, high) in enumerate(zip(curve, curve[1:]))]
    parts += [pole([(x, y, z) for x, z in curve], [0.105] * 9, "cave_stone", 6, seed=132 + int(y > 0), rough=0.10) for y in (-0.44, 0.44)] + [beam((-1.42, 0, 4.13), (1.42, 0, 4.13), 1.06, 0.20, "cave_stone", 134, (0, 0, 1), cuts=3, rough=0.03)] + spikes([((x, 0, 4.20), (x * 1.02, -0.02, 4.78)) for x in (-1.0, -0.6, -0.2, 0.2, 0.6, 1.0)], 0.036, 136)
    parts += [beam((-0.98, -0.47, 3.66), (0.98, -0.47, 3.66), 0.46, 0.06, "old_bronze", 144, cuts=1, rough=0.02), *[screaming((x, -0.52, 3.66), 0.40, (0, 0, 0), "old_bronze", 145 + index, 220, 0.9) for index, x in enumerate((-0.72, -0.36, 0.0, 0.36, 0.72))]]
    parts += [pole([(x, 0, 3.30), (x, 0, 1.76), (x, 0, 1.42)], [0.042, 0.046, 0.005], "iron", 5, seed=150 + index, rough=0.04) for index, x in enumerate((-1.05, -0.63, -0.21, 0.21, 0.63, 1.05))] + [beam((-1.34, -0.04, z), (1.34, -0.04, z), 0.10, 0.035, "iron", 158 + index, cuts=1) for index, z in enumerate((1.95, 2.45))]
    parts += [remains.skull((0.63, 0, 1.46), 0.27, (-10, 0, 8), True, 250, seed=162), remains.skull((-1.05, -0.70, 0.16), 0.26, (-12, 0, -20), True, 230, "old_bone", 163), *remains.claw((-0.21, -0.03, 2.06), 0.20, (0, 0, 0), 0.6, 164, "dead_skin", 1.6), *remains.parchment((1.62, -0.67, 1.96), FRONT, 0.24, 0.40, 168), *remains.candle((1.46, -0.66, 0.62), 0.14, 0.038, 170), *remains.candle((-1.50, -0.65, 0.62), 0.10, 0.036, 172)]
    stains = (Stain("soot", (-1.95, -0.7, 3.55), (0.3, 0.2, 0.35)), Stain("soot", (1.95, -0.7, 3.55), (0.3, 0.2, 0.35)), Stain("blood", (0, 0, 1.7), (1.1, 0.15, 0.3)))
    return Prop(parts, 2048, mud=0.35, moss=0.0, shade_reach=0.55, stains=stains)


def skull_lamp() -> Prop:
    """A street lamp: a horned skull on an iron post, a soul burning green in it."""
    parts = [lathe([(0.0, 0.0), (0.24, 0.02), (0.22, 0.10), (0.11, 0.20), (0.075, 0.34), (0.055, 0.60), (0.050, 1.34), (0.080, 1.38), (0.080, 1.44), (0.048, 1.48), (0.046, 2.02), (0.0, 2.04)], "iron", 9, seed=10, rough=0.02)] + [beast_paw((0.15 * np.sin(a), -0.15 * np.cos(a), 0.0), float(np.degrees(a)), 0.12, 12 + index, "iron", 70) for index, a in enumerate((0.0, 2.1, 4.2))]
    parts += [pole([(0.05 * np.cos(a), 0.05 * np.sin(a), 1.90 - 0.06 * step) for step, a in enumerate(np.linspace(0, 4 * np.pi, 15))], [0.012] * 15, "iron", 4, seed=16), lathe([(0.03, 2.00), (0.14, 2.04), (0.27, 2.15), (0.25, 2.17), (0.0, 2.12)], "black_iron", 10, seed=18)] + spikes([((0.25 * np.cos(a), 0.25 * np.sin(a), 2.14), (0.29 * np.cos(a), 0.29 * np.sin(a), 2.24)) for a in np.linspace(0, 2 * np.pi, 8, endpoint=False)], 0.014, 20)
    parts += [remains.skull((0, 0.0, 2.38), 0.45, (0, 0, 0), True, 460, seed=30)] + [pole([(side * 0.13, 0.02, 2.52), (side * 0.27, 0.0, 2.60), (side * 0.315, -0.01, 2.90)], [0.050, 0.038, 0.005], "goat_horn", 6, 2, 31 + side) for side in (-1, 1)]
    parts += [lathe([(0.0, -0.040), (0.034, -0.026), (0.046, 0.0), (0.034, 0.026), (0.0, 0.040)], "soul", 8, (side * 0.070, -0.148, 2.42), seed=34 + side) for side in (-1, 1)] + [lathe([(0.0, -0.03), (0.070, 0.0), (0.0, 0.03)], "soul", 6, (0, -0.120, 2.225), seed=37)]
    parts += remains.chain([(0.20, -0.10, 2.10), (0.22, -0.14, 1.80), (0.06, -0.08, 1.44)], 0.055, 40) + remains.parchment((0, -0.052, 1.20), FRONT, 0.12, 0.20, 44)
    return Prop(parts, 512, mud=0.3, moss=0.0, shade_reach=0.2)


def spiked_wall() -> Prop:
    """A stretch of the city's wall, spikes along its coping, a chain slung along it; somebody nearly got over."""
    parts = [beam((-1.99, 0, 1.04), (1.99, 0, 1.04), 1.62, 0.52, "dis_brick", 10, bend=0, cuts=5, rough=0.015), beam((-2.01, 0, 0.17), (2.01, 0, 0.17), 0.36, 0.72, "dis_blocks", 11, bend=0, cuts=5, rough=0.02)]
    parts += [beam((-2.0 + 1.0 * index + 0.01, 0, 1.92), (-1.0 + 1.0 * index - 0.01, 0, 1.92), 0.72, 0.17, "cave_stone", 12 + index, (0, 0, 1), cuts=1, rough=0.04) for index in range(4)]
    parts += [pole([(x, 0, 1.96), (x, 0, 2.20), (x + (0.05 if index % 3 == 1 else -0.01), -0.02, 2.48)], [0.060, 0.040, 0.004], "iron", 5, seed=18 + index) for index, x in enumerate(np.linspace(-1.8, 1.8, 9)) if index != 5]
    parts += [screaming((x, -0.24, 1.16), 0.56, (0, 0, 0), "cave_stone", 30 + index, 360, 0.9) for index, x in enumerate((-1.35, 0.0, 1.35))]
    parts += [part for index, x in enumerate((-1.35, 0.0, 1.35)) for part in (ring((x, -0.34, 1.58), 0.085, 0.018, (90, 0, 0), "iron", 9, 34 + index), remains.nail((x, -0.31, 1.68), FRONT, 0.040, 37 + index))] + remains.chain([(-1.35, -0.35, 1.50), (-0.68, -0.35, 1.28), (0.0, -0.35, 1.50)], 0.13, 40) + remains.chain([(0.0, -0.35, 1.50), (0.68, -0.35, 1.24), (1.35, -0.35, 1.50)], 0.13, 44)
    parts += [arm((0.62, 0.12, 1.98), (30, 0, 6), 0.55, 50, triangles=280, grip=1.3), remains.skull((0.45, -0.02, 2.32), 0.28, (12, 0, -10), True, 260, seed=51), remains.skull((-0.45, -0.02, 2.30), 0.25, (4, 0, 14), False, 200, "old_bone", 52), *remains.shackle((0.68, -0.35, 1.12), 0.075, 0.018, (90, 0, 0), 53), *remains.parchment((-0.68, -0.27, 0.98), FRONT, 0.24, 0.38, 55), *remains.candle((1.0, -0.31, 0.35), 0.13, 0.036, 57)]
    # Its other side is seen as often.
    parts += [screaming((x, 0.24, 1.16), 0.56, (0, 0, 180), "cave_stone", 60 + index, 300, 0.9) for index, x in enumerate((-0.68, 0.68))] + running([(0.62, -0.30, 1.72, 0.44), (0.70, -0.30, 1.66, 0.30)], 66)
    return Prop(parts, 1024, mud=0.35, moss=0.0, shade_reach=0.4, stains=(Stain("blood", (0.60, -0.25, 1.7), (0.25, 0.2, 0.4)), Stain("soot", (1.0, -0.3, 0.7), (0.2, 0.15, 0.3))))


def lava_channel() -> Prop:
    """A gutter of lava between kerbs, to lay end to end, closed at both ends so that it holds its lava wherever the row stops."""
    parts = [beam((-1.95, 0, 0.09), (1.95, 0, 0.09), 1.56, 0.08, "lava", 10, (0, 0, 1), 0, 0.0, 3)]
    for side in (-1, 1):
        parts += [beam((-2.0 + 0.8 * index + 0.01, side * 0.90, 0.16), (-1.2 + 0.8 * index - 0.01, side * 0.90, 0.16 + 0.015 * (index % 2)), 0.30, 0.32, "basalt", 12 + index + 6 * (side > 0), (0, 0, 1), cuts=1, rough=0.06) for index in range(5)]
    parts += [beam((end * 1.89, -0.76, 0.16), (end * 1.89, 0.76, 0.16), 0.21, 0.31, "basalt", 24 + end, (0, 0, 1), cuts=1, rough=0.06) for end in (-1, 1)]
    parts += [part for index, x in enumerate((-1.20, 0.05, 1.22)) for part in (beam((x, -1.04, 0.345), (x, 1.04, 0.345), 0.15, 0.035, "black_iron", 28 + index, (0, 0, 1), cuts=1), *[remains.nail((x, side * 0.94, 0.36), (0, 0, 1), 0.034, 32 + index) for side in (-1, 1)])]
    parts += [arm((0.62, 0.10, 0.02), (56, 0, -30), 0.40, 40, "charred", 220, 0.8), remains.skull((-0.56, -0.20, 0.18), 0.27, (-30, 0, -16), True, 240, "charred", 41), *remains.claw((-1.20, -0.30, 0.31), 0.19, (24, 0, 80), 0.6, 42, "bone", 1.5), *rubble([(1.62, -0.18, 0.10, 0.18), (-1.52, 0.32, 0.10, 0.20)], 45, "lava_rock")]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.25, stains=(Stain("soot", (0, 0.8, 0.3), (2.0, 0.2, 0.1)), Stain("soot", (0, -0.8, 0.3), (2.0, 0.2, 0.1))))


def toll_booth() -> Prop:
    """Where a soul pays before it goes on: a booth in stripes, a barrier, and a bowl for the coin."""
    x0 = -0.75
    parts = [beam((x0 - 0.76, 0, 0.09), (x0 + 0.76, 0, 0.09), 1.42, 0.19, "cave_stone", 10, (0, 0, 1), cuts=2, rough=0.03)]
    for index, (out, half) in enumerate(((FRONT, 0.62), (BACK, 0.62), (LEFT, 0.56), (RIGHT, 0.56))):
        axes, away = facing(out), 0.56 if out in (FRONT, BACK) else 0.62
        middle = np.array((x0, 0.0, 0.0)) + np.array(out) * away
        for board in range(7):
            across = -half + 2 * half * (board + 0.5) / 7
            parts.append(beam(tuple(middle + axes @ (across, 0.19, 0)), tuple(middle + axes @ (across, 1.08, 0)), 2 * half / 7 * 0.94, 0.045, "red_boards" if board % 2 else "pale_wood", 12 + index * 8 + board, out, cuts=0, rough=0.05))
    parts += [beam((x0 + sx * 0.61, sy * 0.56, 0.10), (x0 + sx * 0.61, sy * 0.56, 2.22), 0.14, 0.14, "dark_wood", 50 + sx + 2 * sy, (0, sy, 0), cuts=2) for sx in (-1, 1) for sy in (-1, 1)] + [beam((x0 - 0.78, -0.62, 1.12), (x0 + 0.78, -0.62, 1.12), 0.42, 0.09, "wood", 56, (0, 0, 1), cuts=1), *[beam((x0 - 0.66, y, 2.18), (x0 + 0.66, y, 2.18), 0.15, 0.14, "dark_wood", 57 + index, cuts=0) for index, y in enumerate((-0.56, 0.56))], beam((x0 - 0.56, 0.50, 1.14), (x0 - 0.56, 0.50, 2.16), 0.02, 0.02, "charred", 59, cuts=0)]
    parts += boards((x0 - 0.58, 0.52, 1.10), (1.16, 0, 0), (0, 0, 1.06), 6, 0.04, "charred", 60, 0.0, 0.03)
    # Who takes the coin: a robe with nobody in it but bones.
    parts += [remains.rag(((x0 - 0.30, -0.02, 1.82), (x0 + 0.30, -0.02, 1.82)), 0.80, "black_cloth", 70, 8, 5, 0.03, ragged=0.4, fold=0.08), remains.skull((x0, -0.06, 1.90), 0.29, (6, 0, 8), True, 280, seed=71), *remains.claw((x0 - 0.02, -0.62, 1.22), 0.21, (-92, 0, 6), 1.6, 72)]
    parts += [lathe([(0.0, 0.0), (0.10, 0.0), (0.06, 0.03), (0.15, 0.08), (0.20, 0.15), (0.17, 0.14), (0.0, 0.09)], "old_bronze", 11, (x0 + 0.34, -0.66, 1.165), seed=76), *[lathe([(0.045, 0.0), (0.05, 0.010), (0.0, 0.014)], "old_gold", 8, (x0 + 0.34 + x, -0.66 + y, z), turned((lean, lean, 0)), 78 + index) for index, (x, y, z, lean) in enumerate(((0.0, 0.0, 1.27, 0), (0.05, 0.05, 1.28, 14), (-0.06, 0.03, 1.28, -10), (0.18, 0.12, 1.168, 0), (0.24, -0.02, 1.168, 0)))]]
    top = np.array((x0, 0.0, 2.92))
    corners = [(-0.84, -0.80), (0.84, -0.80), (0.84, 0.80), (-0.84, 0.80)]
    for index, (start, end) in enumerate(zip(corners, corners[1:] + corners[:1])):
        first, last = np.array((*start, 0.0)), np.array((*end, 0.0))
        parts += shingled((tuple(top + first * 0.07), tuple(top + last * 0.07)), (tuple(first + (x0, 0, 2.20)), tuple(last + (x0, 0, 2.20))), 4, "slate", 90 + index * 6, 0.05, 6)
    parts += [remains.skull((x0, 0, 2.98), 0.27, (0, 0, 0), True, 250, "old_bone", 116), *remains.parchment((x0 + 0.02, -0.60, 0.92), FRONT, 0.36, 0.50, 118), *lantern((x0 - 0.66, -0.76, 2.10), 120, 0.74)]
    # The barrier, counted off in the same red.
    parts += [beam((0.20, -0.10, 0.0), (0.20, -0.10, 1.02), 0.34, 0.34, "cave_stone", 130, cuts=2, rough=0.05), remains.skull((0.20, -0.12, 1.14), 0.26, (0, 0, 6), True, 230, seed=131), beam((2.02, -0.10, 0.0), (2.02, -0.10, 0.98), 0.14, 0.13, "dark_wood", 132, cuts=1), pole([(2.02, -0.10, 0.90), (2.02, -0.10, 1.0), (2.08, -0.10, 1.10)], [0.05, 0.04, 0.03], "iron", 5, seed=133)]
    ends = np.linspace(0.30, 2.08, 8)
    parts += [pole([(low, -0.10, 0.92), (high, -0.10, 0.92)], [0.062, 0.060], "red_boards" if index % 2 else "pale_wood", 7, seed=134 + index, rough=0.04) for index, (low, high) in enumerate(zip(ends, ends[1:]))] + spikes([((x, -0.10, 0.96), (x, -0.10, 1.14)) for x in (0.62, 0.98, 1.34, 1.70)], 0.022, 144)
    parts += [*remains.claw((1.14, -0.16, 0.94), 0.20, (0, 0, 0), 0.9, 150, "dead_skin", 1.8), remains.rag(((0.84, -0.17, 0.92), (1.02, -0.17, 0.92)), 0.55, "sacking", 153, 4, 5, 0.02, ragged=0.7)]
    return Prop(parts, 1024, mud=0.4, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (1.14, -0.15, 0.85), (0.15, 0.12, 0.25)), Stain("blood", (x0 + 0.1, -0.7, 1.12), (0.3, 0.2, 0.08))))


SHAPES = {
    "grim_dis_gate": dis_gate,
    "grim_dis_house": dis_house,
    "grim_dis_tower": dis_tower,
    "grim_lava_channel": lava_channel,
    "grim_skull_lamp": skull_lamp,
    "grim_spiked_wall": spiked_wall,
    "grim_toll_booth": toll_booth,
}
