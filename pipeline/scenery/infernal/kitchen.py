"""Hell's kitchen, where cooks do to sinners what sinners did to geese."""
import numpy as np

import remains
from forms import ball, limb, slab
from goods import cleaver
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from sculpted import sculpted
from things import ham
from timber import band, beam, boards, staves

from infernal.bits import CLAY, bones, coal_bed, logs, ring, rubble


def spit() -> Prop:
    """A spit over a bed of coals, long enough to roast a sinner on; its crank is worn by many hands."""
    parts = [*rubble([(x, side * 0.30, 0.09, 0.15) for x in (-0.92, -0.62, -0.31, 0.02, 0.33, 0.65, 0.95) for side in (-1, 1)] + [(side * 1.02, 0.02, 0.10, 0.18) for side in (-1, 1)], 10, "rock")]
    parts += [coal_bed((0, 0, 0), 0.36, 0.27, 40, 2.6), *(pole([(x, -0.26, 0.20), (x + lean, 0.24, 0.27)], [0.065, 0.055], "charred", 6, seed=41 + index, rough=0.12) for index, (x, lean) in enumerate(((-0.72, 0.18), (-0.20, -0.16), (0.12, 0.22), (0.70, -0.12))))]
    parts += [pole([(-1.42, 0, 1.20), (-0.4, 0, 1.17), (1.35, 0, 1.20)], [0.040, 0.038, 0.040], "iron", 6, seed=50, rough=0.05), pole([(-1.40, 0, 1.20), (-1.70, 0, 1.21)], [0.045, 0.003], "iron", 6, seed=51)]
    # Two forks along it hold what is roasted, and there is room for a man between them.
    for x, way in ((-0.92, 1), (0.92, -1)):
        parts += [ring((x, 0, 1.19), 0.060, 0.022, (0, 90, 0), seed=52)] + [pole([(x, 0, 1.19), (x + way * 0.04, side * 0.11, 1.19 + side * 0.05), (x + way * 0.30, side * 0.12, 1.19 + side * 0.055)], [0.020, 0.018, 0.003], "iron", 4, seed=53 + side) for side in (-1, 1)]
    for side in (-1, 1):
        x = side * 1.20
        parts += [pole([(x + side * 0.02, lean * 0.44, 0.0), (x, lean * 0.10, 0.92), (x - side * 0.02, -lean * 0.09, 1.36)], [0.050, 0.044, 0.034], "iron", 6, seed=56 + side + 5 * lean, rough=0.08) for lean in (-1, 1)]
        parts += [remains.lashing((x, 0, 1.10), (0, 0, 1), 0.075, 0.09, 62 + side), remains.skull((x + side * 0.02, -0.02, 1.47), 0.24, (-6, 0, side * 14), side > 0, 220, "old_bone", 64 + side)]
    parts += [pole([(1.35, 0, 1.20), (1.40, 0, 1.20), (1.40, 0, 1.58)], [0.035, 0.036, 0.030], "iron", 6, seed=70), pole([(1.38, 0, 1.56), (1.63, 0, 1.57)], [0.032, 0.040], "pale_wood", 6, seed=71)]
    parts += bones([((-0.95, -0.38, 0.27), (-0.60, -0.30, 0.31)), ((0.30, 0.12, 0.33), (0.58, -0.05, 0.33))], 0.020, 74) + remains.ribs((-0.32, 0.02, 0.38), 0.34, (86, 0, 70), 4, 76, "old_bone")
    parts += remains.shackle((0.55, 0, 1.18), 0.055, 0.012, (0, 90, 0), 78) + remains.chain([(0.55, -0.02, 1.11), (0.52, -0.04, 0.80)], 0.075, 79)
    return Prop(parts, 512, mud=0.12, moss=0, shade_reach=0.35, stains=(Stain("soot", (0, 0, 0.9), (1.3, 0.35, 0.5)), Stain("blood", (0.0, 0, 1.2), (0.7, 0.2, 0.12)), Stain("soot", (0, 0, 0.1), (1.2, 0.6, 0.12))))


PAN = [(0.0, 0.56), (0.93, 0.55), (1.04, 0.70), (1.12, 0.91), (1.08, 0.93), (1.00, 0.76), (0.90, 0.67), (0.0, 0.66)]


def frying_pan() -> Prop:
    """A pan the size of a cart on a brick hearth, grease and what is left of somebody in it, its handle out for two cooks."""
    parts = [beam((0.62 * np.cos(turn), 0.62 * np.sin(turn), 0), (0.58 * np.cos(turn), 0.58 * np.sin(turn), 0.56), 0.36, 0.36, "dis_brick", 10 + index, (np.cos(turn), np.sin(turn), 0), cuts=1, rough=0.05) for index, turn in enumerate(np.radians((45, 135, 225, 315)))]
    parts += [coal_bed((0, 0, 0), 0.72, 0.26, 20), *logs((0, 0, 0.02), 0.86, 0.15, 7, 0.065, 21, 0.14)]
    parts += [lathe(PAN, "iron", 22, seed=30, rough=0.02), lathe([(0.96, 0.725), (0.5, 0.735), (0.0, 0.73)], "sulphur", 18, seed=31, rough=0.01)]
    parts += [pole([(0.76, -0.72, 0.78), (1.10, -1.06, 0.92), (1.75, -1.75, 1.03)], [0.075, 0.060, 0.055], "iron", 6, seed=32, rough=0.05), ring((1.765, -1.765, 1.05), 0.060, 0.018, (90, 0, 45), seed=33)]
    parts += [remains.lashing((1.42, -1.40, 0.975), (0.70, -0.70, 0.12), 0.078, 0.36, 34, 7)] + [remains.nail((0.86 + dx, -0.80 + dy, 0.90), (0.5, -0.5, 0.6), 0.032, 35 + index) for index, (dx, dy) in enumerate(((0.05, 0.02), (-0.04, -0.07), (0.10, -0.06)))]
    parts += egg((-0.30, 0.24, 0.745)) + sausages()
    parts += [remains.skull((0.42, 0.42, 0.84), 0.27, (-32, 10, 28), True, 260, "old_bone", 50), *remains.claw((-0.70, -0.50, 0.76), 0.24, (22, -30, 30), 0.6, 51, "dead_skin", 0.7)]
    parts += [pole([(-0.52, -0.22, 0.79), (-0.95, -0.52, 0.96), (-1.10, -0.60, 1.14)], [0.020, 0.018, 0.022], "iron", 5, seed=54), panel([(-0.13, 0), (0.13, 0), (0.15, 0.26), (-0.15, 0.26)], 0.012, "iron", (-0.30, -0.02, 0.76), turned((0, 0, 124)), 55)]
    parts += rubble([(0.98, 0.52, 0.06, 0.13), (-0.92, 0.62, 0.07, 0.14), (-0.98, -0.60, 0.06, 0.12)], 56)
    return Prop(parts, 1024, mud=0.15, moss=0, shade_reach=0.4, stains=(Stain("soot", (0, 0, 0.5), (1.15, 1.15, 0.22)), Stain("soot", (0, 0, 0.0), (1.2, 1.2, 0.15)), Stain("blood", (0.35, -0.2, 0.75), (0.4, 0.35, 0.06))))


def egg(at: tuple[float, float, float]) -> list[Part]:
    """What was laid by something as large as a horse."""
    white = [ball((0, 0, 0), (0.36, 0.28, 0.035), CLAY, "wax"), ball((-0.26, 0.12, 0), (0.16, 0.18, 0.030), CLAY, "wax", melt=0.05), ball((0.24, -0.14, 0), (0.19, 0.14, 0.032), CLAY, "wax", melt=0.05), ball((0.05, 0.02, 0.05), (0.155, 0.155, 0.105), CLAY, "sulphur", melt=0.01)]
    return [sculpted(white, 0.028, 340, at, seed=40)]


def sausages() -> list[Part]:
    """Two sausages with a knot at each end, and fingers in one."""
    made = []
    for index, (x, y, turn) in enumerate(((0.30, -0.36, 38), (0.52, -0.10, 62))):
        forms = [limb([(-0.20, 0.03, 0), (0, -0.02, 0), (0.20, 0.03, 0)], [0.050, 0.068, 0.050], CLAY, "meat"), limb([(-0.20, 0.03, 0), (-0.26, 0.04, 0.02)], [0.030, 0.014], CLAY, "meat", melt=0.02), limb([(0.20, 0.03, 0), (0.26, 0.04, 0.02)], [0.030, 0.014], CLAY, "meat", melt=0.02)]
        made.append(sculpted(forms, 0.024, 110, (x, y, 0.79), turned((0, 0, turn)), seed=44 + index))
    return made


def meat_rack() -> Prop:
    """A butcher's rail with hooks: a ham, a side with its ribs, sausages, and one leg that is no beast's."""
    parts = [pole([(side * 1.18, y, 0.0), (side * 1.13, y * 0.4, 1.2), (side * 1.10, -y * 0.10, 2.13)], [0.062, 0.056, 0.048], "bark" if side > 0 else "dark_wood", 7, seed=10 + side + int(y * 10), rough=0.10) for side in (-1, 1) for y in (-0.40, 0.40)]
    parts += [pole([(-1.25, 0, 2.05), (0, 0, 2.02), (1.25, 0, 2.06)], [0.050, 0.045, 0.050], "dark_wood", 7, seed=16, rough=0.10)] + [remains.lashing((side * 1.11, 0, 2.05), (1, 0, 0), 0.075, 0.13, 17 + side) for side in (-1, 1)]
    parts += [beam((side * 1.16, -0.33, 0.42), (side * 1.16, 0.33, 0.45), 0.08, 0.06, "dark_wood", 20 + side, (1, 0, 0), cuts=0) for side in (-1, 1)]
    for index, x in enumerate((-0.82, -0.28, 0.28, 0.80)):
        parts += remains.chain([(x, 0, 2.03), (x + 0.01, -0.01, 1.76)], 0.085, 24 + index) + [pole([(x + 0.01, -0.01, 1.78), (x + 0.01, -0.01, 1.70), (x + 0.045, -0.02, 1.64), (x + 0.01, -0.04, 1.60), (x - 0.03, -0.05, 1.64)], [0.012, 0.012, 0.012, 0.011, 0.003], "iron", 4, seed=28 + index)]
    parts += all_moved(ham(32, 1.45), (-0.81, -0.02, 1.70), turned((4, 0, 20))) + side_of_meat((-0.28, -0.01, 1.28)) + links((0.29, -0.02, 1.66)) + leg((0.81, -0.02, 1.68))
    parts += all_moved(staves([(0.19, 0.0), (0.22, 0.17), (0.255, 0.34)], 9, 0.022, "dark_wood", 50) + [band(0.243, (0, 0, 0.26), 0.035, 0.008, sides=9, seed=51), band(0.215, (0, 0, 0.09), 0.035, 0.008, sides=9, seed=52), lathe([(0.23, 0.29), (0, 0.30)], "gore", 9, seed=53)], (-0.28, 0.0, 0))
    parts += [remains.skull((0.52, 0.16, 0.12), 0.24, (-20, 14, -24), False, 200, seed=54), *bones([((0.70, -0.20, 0.03), (1.02, -0.05, 0.03)), ((-0.92, 0.18, 0.03), (-0.62, 0.28, 0.03))], 0.019, 55)]
    stains = (Stain("blood", (-0.28, 0, 0.1), (0.42, 0.42, 0.12)), Stain("blood", (0.8, 0, 0.02), (0.35, 0.3, 0.05)), Stain("blood", (0.8, -0.02, 1.6), (0.12, 0.12, 0.12)))
    return Prop(parts, 512, mud=0.3, moss=0.15, shade_reach=0.35, stains=stains)


def side_of_meat(at: tuple[float, float, float]) -> list[Part]:
    """Half of something sawn along its backbone, its ribs showing at the front."""
    half = [slab((0, 0.02, 0), (0.17, 0.045, 0.40), CLAY, "meat", rounding=0.04), ball((0.02, 0.02, -0.34), (0.19, 0.075, 0.15), CLAY, "meat", melt=0.06), ball((-0.02, 0.03, 0.30), (0.15, 0.06, 0.13), CLAY, "meat", melt=0.06)]
    half += [limb([(-0.17, -0.02, 0.24 - 0.105 * index), (-0.03, -0.055, 0.215 - 0.105 * index), (0.16, -0.025, 0.17 - 0.105 * index)], [0.016, 0.018, 0.013], CLAY, "bone", melt=0.006) for index in range(5)]
    half += [limb([(-0.17, 0, 0.36), (-0.175, 0, -0.30)], [0.032, 0.032], CLAY, "bone", melt=0.01)]
    return [sculpted(half, 0.026, 460, at, turned((0, 0, -8)), seed=34)]


def links(at: tuple[float, float, float]) -> list[Part]:
    """A string of sausages hung over a hook, one side longer than the other."""
    x, y, z = at
    forms = []
    for index, (dx, dz, tilt) in enumerate(((-0.055, -0.10, 12), (-0.075, -0.30, -8), (-0.050, -0.50, 10), (-0.070, -0.70, -6), (0.060, -0.11, -10), (0.075, -0.31, 8))):
        lean = np.sin(np.radians(tilt)) * 0.085
        forms.append(limb([(dx - lean, 0, dz + 0.088), (dx, -0.012, dz), (dx + lean, 0, dz - 0.088)], [0.020, 0.056, 0.020], CLAY, "meat", melt=0.012 if index else 0.0))
    return [sculpted(forms, 0.022, 300, (x, y, z), seed=36)]


def leg(at: tuple[float, float, float]) -> list[Part]:
    """A man's leg hung by its thigh, foot down, dead for some time."""
    forms = [limb([(0, 0, 0.0), (0, 0, -0.10), (0.01, 0, -0.38), (0, -0.01, -0.46), (0, 0.03, -0.60), (0, 0.01, -0.84)], [0.075, 0.098, 0.072, 0.062, 0.070, 0.042], CLAY, "dead_skin"), limb([(0, 0.05, -0.88), (0, -0.05, -0.90), (0, -0.17, -0.93)], [0.045, 0.048, 0.034], CLAY, "dead_skin", wide=(1, 0, 0), melt=0.03), ball((0, 0, 0.02), (0.075, 0.075, 0.035), CLAY, "meat", melt=0.01), limb([(0, 0, 0.0), (0, 0, 0.09)], [0.026, 0.030], CLAY, "bone", melt=0.004)]
    return [sculpted(forms, 0.025, 300, at, turned((0, 0, 16)), seed=38)]


def butcher_table() -> Prop:
    """A heavy block of a table with a cleaver standing in it and work half done."""
    parts = boards((-0.95, -0.49, 0.86), (0, 0.98, 0), (1.90, 0, 0), 4, 0.15, "wood", 10, 0.02, 0.03)
    parts += [beam((side * 0.78, y, 0.0), (side * 0.74, y * 0.92, 0.80), 0.18, 0.18, "dark_wood", 16 + side + int(y * 4), cuts=1, rough=0.10) for side in (-1, 1) for y in (-0.36, 0.36)]
    parts += [beam((-0.80, y, 0.70), (0.80, y, 0.70), 0.11, 0.07, "dark_wood", 22 + index, cuts=1) for index, y in enumerate((-0.38, 0.38))] + [beam((-0.74, 0, 0.22), (0.74, 0, 0.22), 0.14, 0.06, "dark_wood", 25, (0, 0, 1), cuts=1), beam((0.955, -0.50, 0.86), (0.955, 0.50, 0.86), 0.10, 0.012, "iron", 26, (1, 0, 0), cuts=0)]
    parts += cleaver((0.46, -0.04, 0.93), turned((10, -14, -58)), 30)
    parts += trunk((-0.36, 0.06, 1.05)) + remains.claw((-0.04, -0.30, 0.955), 0.23, (-84, 0, 24), 1.0, 40, "dead_skin", 0.7)
    parts += [remains.skull((-0.76, -0.24, 1.07), 0.25, (-8, 0, -22), True, 280, "bone", 42), *bones([((0.18, 0.26, 0.96), (0.52, 0.32, 0.97)), ((0.60, 0.18, 0.96), (0.78, -0.16, 0.96))], 0.020, 43)]
    parts += [remains.shackle((x, -0.44, 0.955), 0.055, 0.013, (0, 0, 90), 46 + index)[0] for index, x in enumerate((0.72, -0.40))] + all_moved(ham(48, 0.8), (-0.66, -0.45, 0.74), turned((0, 0, 10)))
    parts += [lathe([(0.16, 0.0), (0.21, 0.22), (0.19, 0.22), (0.17, 0.15), (0, 0.15)], "dark_wood", 9, (0.28, -0.06, 0.25), seed=50), lathe([(0.185, 0.17), (0, 0.18)], "gore", 9, (0.28, -0.06, 0.25), seed=51), *remains.candle((0.84, 0.36, 0.93), 0.16, 0.034, 52)]
    parts += [pole([(0.0, -0.49, 0.62), (0.10, -0.47, 0.58), (0.24, -0.49, 0.62)], [0.012, 0.012, 0.012], "iron", 4, seed=53)]
    stains = (Stain("blood", (-0.35, -0.05, 0.95), (0.55, 0.45, 0.10)), Stain("blood", (-0.30, -0.50, 0.75), (0.30, 0.12, 0.30)), Stain("blood", (0.42, -0.02, 0.94), (0.2, 0.2, 0.06)), Stain("blood", (0.25, -0.05, 0.4), (0.25, 0.25, 0.15)))
    return Prop(parts, 512, mud=0.3, moss=0.1, shade_reach=0.35, stains=stains)


def trunk(at: tuple[float, float, float]) -> list[Part]:
    """What is left of somebody on the block: a chest with the ribs opened."""
    forms = [ball((0, 0, 0), (0.27, 0.19, 0.115), CLAY, "dead_skin"), ball((-0.20, 0, 0.0), (0.13, 0.21, 0.09), CLAY, "dead_skin", melt=0.06), ball((0.26, 0, -0.01), (0.10, 0.15, 0.09), CLAY, "meat", melt=0.03), ball((0.06, -0.05, 0.10), (0.17, 0.10, 0.085), CLAY, "gore", melt=0.02, cut=True, lined=True), limb([(-0.27, 0, 0.01), (-0.36, 0, 0.02)], [0.062, 0.058], CLAY, "meat", melt=0.03)]
    forms += [limb([(-0.06 + 0.075 * index, 0.09, 0.09), (-0.05 + 0.075 * index, 0.0, 0.155), (-0.04 + 0.075 * index, -0.05, 0.150)], [0.013, 0.014, 0.008], CLAY, "bone", melt=0.004) for index in range(4)]
    return [sculpted(forms, 0.026, 520, at, turned((0, 0, 12)), seed=34)]


KEG = [(0.265, 0.0), (0.315, 0.24), (0.325, 0.45), (0.312, 0.66), (0.275, 0.90)]


def blood_barrel() -> Prop:
    """An open barrel of blood, filled so often that it has run down its staves; a ladle hangs ready."""
    parts = staves(KEG, 13, 0.030, "dark_wood", 10, broken=(4,)) + [band(radius, (0, 0, high), 0.055, 0.010, sides=13, seed=24 + index) for index, (radius, high) in enumerate(((0.297, 0.13), (0.328, 0.36), (0.322, 0.60), (0.291, 0.82)))]
    parts += [lathe([(0.262, 0.815), (0.0, 0.815)], "gore", 13, seed=28)] + [remains.nail((0.30 * np.cos(turn), 0.30 * np.sin(turn), high), (np.cos(turn), np.sin(turn), 0), 0.018, 30 + index) for index, (turn, high) in enumerate(((-1.2, 0.36), (-2.1, 0.60), (-0.6, 0.60)))]
    parts += remains.claw((0.10, -0.24, 0.86), 0.17, (-46, 0, 14), 0.5, 40, "dead_skin", 0.9)
    parts += [pole([(-0.18, 0.10, 0.80), (-0.25, 0.17, 0.96)], [0.014, 0.012], "bone", 5, seed=43)]
    return Prop(parts, 512, mud=0.25, moss=0.15, shade_reach=0.25, stains=(Stain("blood", (0.02, -0.30, 0.62), (0.16, 0.12, 0.42)), Stain("blood", (-0.24, -0.16, 0.76), (0.10, 0.12, 0.24)), Stain("blood", (0, 0, 0.88), (0.36, 0.36, 0.08)), Stain("blood", (0.05, -0.3, 0.02), (0.25, 0.2, 0.05))))


VAT = [(0.0, 0.40), (0.34, 0.41), (0.58, 0.50), (0.655, 0.78), (0.62, 1.00), (0.675, 1.09), (0.655, 1.13), (0.585, 1.08), (0.585, 0.98), (0.0, 0.98)]


def oil_vat() -> Prop:
    """A vat of boiling pitch on clawed legs over coals, a ladle in it, for whoever stands under the wall."""
    parts = [lathe(VAT, "iron", 18, seed=10, rough=0.02), band(0.668, (0, 0, 0.76), 0.07, 0.014, sides=18, seed=11), lathe([(0.60, 0.985), (0, 0.99)], "ink", 16, seed=12)]
    parts += [remains.nail((0.675 * np.cos(turn), 0.675 * np.sin(turn), 0.76), (np.cos(turn), np.sin(turn), 0), 0.024, 13 + index) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 12, endpoint=False))]
    for index, turn in enumerate(np.radians((45, 135, 225, 315))):
        way = np.array((np.cos(turn), np.sin(turn)))
        parts.append(pole([(*(way * 0.50), 0.62), (*(way * 0.66), 0.42), (*(way * 0.56), 0.18), (*(way * 0.66), 0.0)], [0.062, 0.055, 0.040, 0.062], "iron", 6, 2, 30 + index, 0.05))
    parts += [coal_bed((0, 0, 0), 0.50, 0.24, 36), *logs((0, 0, 0.0), 0.60, 0.06, 5, 0.058, 37, 0.16)]
    parts += [pole([(0.10, 0.06, 1.02), (0.44, 0.33, 1.38), (0.75, 0.56, 1.76)], [0.022, 0.024, 0.026], "pale_wood", 6, seed=44), remains.lashing((0.63, 0.47, 1.62), (0.6, 0.45, 0.72), 0.034, 0.16, 45)]
    parts += [ring((-0.70, 0, 0.82), 0.085, 0.020, (0, 90, 0), seed=46), remains.skull((-0.02, -0.66, 0.92), 0.21, (-4, 0, 0), False, 220, "iron", 47)]
    parts += remains.chain([(-0.70, 0, 0.74), (-0.72, -0.02, 0.44)], 0.09, 48)
    return Prop(parts, 512, mud=0.15, moss=0, shade_reach=0.35, stains=(Stain("soot", (0, 0, 0.45), (0.75, 0.75, 0.28)), Stain("soot", (0.10, -0.66, 0.82), (0.16, 0.12, 0.40)), Stain("soot", (-0.45, -0.46, 0.9), (0.14, 0.16, 0.36)), Stain("soot", (0, 0, 0), (0.9, 0.9, 0.12))))


SHAPES = {
    "grim_spit": spit,
    "grim_frying_pan": frying_pan,
    "grim_meat_rack": meat_rack,
    "grim_butcher_table": butcher_table,
    "grim_blood_barrel": blood_barrel,
    "grim_oil_vat": oil_vat,
}
