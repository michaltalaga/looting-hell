"""Things Hieronymus Bosch saw first: his tree-man, his egg, the ears with their knife, and the music of Hell."""
import numpy as np

import remains
from forms import ball, cut_off, limb, slab
from part import Prop, Stain, lathe, moved, panel, pole, turned
from sculpted import sculpted
from tents import pennant
from things import lantern
from timber import beam
from treasure import goblet
from walls import FRONT, facing
from woods import face_of, grown

from infernal.bits import CLAY, arm, boulder, put, ring, screaming, spikes
from infernal.chapel import running
from infernal.flesh import eye


def pipes(root: np.ndarray, way: np.ndarray, long: float, thick: float, seed: int) -> list:
    """A drone of a bagpipe: turned black wood in three joints, ringed with bone, a bell at its end."""
    way = way / np.linalg.norm(way)
    ends = [root + way * long * share for share in (0.0, 0.34, 0.68, 1.0)]
    made = [pole([tuple(low), tuple(low * 0.5 + high * 0.5), tuple(high)], [thick * wide, thick * wide * 0.80, thick * wide * 0.92], "charred", 8, seed=seed + index, rough=0.03) for index, (low, high, wide) in enumerate(zip(ends, ends[1:], (1.0, 0.86, 0.74)))]
    made += [pole([tuple(at - way * 0.045), tuple(at + way * 0.045)], [thick * 1.22, thick * 1.18], "bone", 8, seed=seed + 4 + index, rough=0.05) for index, at in enumerate(ends[:3])]
    return made + [pole([tuple(ends[3] - way * 0.05), tuple(ends[3] + way * 0.08), tuple(ends[3] + way * 0.16)], [thick * 0.80, thick * 1.15, thick * 1.55], "charred", 9, seed=seed + 8, rough=0.03), pole([tuple(ends[3] + way * 0.158), tuple(ends[3] + way * 0.165)], [thick * 1.25, thick * 1.20], "pit", 8, seed=seed + 9)]


def bagpipe() -> Prop:
    """A bagpipe as big as a cow on a millstone; the bag was somebody, and it is he who does the wailing."""
    parts = [lathe([(0.0, 0.0), (0.83, 0.02), (0.84, 0.10), (0.82, 0.32), (0.84, 0.36), (0.80, 0.42), (0.24, 0.40), (0.22, 0.30), (0.0, 0.30)], "cave_stone", 20, seed=10, rough=0.02)] + [beam((0.24 * np.cos(a), 0.24 * np.sin(a), 0.415), (0.76 * np.cos(a + 0.18), 0.76 * np.sin(a + 0.18), 0.405), 0.045, 0.02, "pit", 11 + index, (0, 0, 1), cuts=0) for index, a in enumerate(np.linspace(0, 2 * np.pi, 10, endpoint=False))]
    skin = "dead_skin"
    bag = [ball((-0.04, 0.02, 1.02), (0.66, 0.60, 0.62), CLAY, skin), ball((0.26, 0.04, 0.80), (0.50, 0.54, 0.42), CLAY, skin, melt=0.14), limb([(-0.26, 0.02, 1.34), (-0.50, 0.0, 1.62), (-0.66, -0.06, 1.72)], [0.34, 0.19, 0.10], CLAY, skin, melt=0.12)]
    # The face, stretched by what is blown into it, and the hands it pushed out with.
    bag += put(face_of(skin), (-0.04, -0.46, 1.02), 0.80, (-10, 0, 0))
    for side in (-1, 1):
        x, z = -0.04 + side * 0.46, 0.74
        bag += [limb([(x, -0.40, z - 0.10), (x + side * 0.02, -0.46, z + 0.10)], [0.075, 0.075], CLAY, skin, melt=0.06)] + [limb([(x + dx, -0.45, z + 0.12), (x + dx * 1.5, -0.42, z + 0.32)], [0.026, 0.020], CLAY, skin, melt=0.03) for dx in (-0.065, -0.02, 0.025, 0.07)]
    parts.append(sculpted(bag, 0.040, 2500, seed=20))
    # Its seam, sewn with a thong.
    seam = [(0.05 + 0.60 * np.sin(a), 0.06 + 0.55 * np.cos(a) * 0.35, 1.02 + 0.61 * np.cos(a)) for a in np.linspace(-0.5, 1.9, 9)]
    parts += [pole([tuple(np.array(at) + (-0.05, -0.05, 0.03)), tuple(np.array(at) + (0.02, 0.0, 0.05)), tuple(np.array(at) + (0.07, 0.05, 0.0))], [0.016] * 3, "strap", 4, seed=30 + index) for index, at in enumerate(seam)]
    parts += pipes(np.array((-0.06, 0.08, 1.56)), np.array((-0.06, 0.02, 1.0)), 0.66, 0.082, 40) + pipes(np.array((0.36, 0.06, 1.40)), np.array((0.55, 0.05, 0.80)), 0.60, 0.070, 52) + pipes(np.array((0.52, 0.04, 1.18)), np.array((0.95, -0.02, 0.62)), 0.36, 0.060, 64)
    parts += [remains.lashing((-0.06, 0.08, 1.60), (0, 0, 1), 0.10, 0.09, 76), remains.lashing((0.38, 0.06, 1.44), (0.55, 0.05, 0.8), 0.09, 0.08, 77), pole([(-0.62, -0.05, 1.70), (-0.80, -0.10, 1.78), (-0.90, -0.14, 1.80)], [0.050, 0.036, 0.055], "bone", 7, seed=78), remains.lashing((-0.65, -0.06, 1.715), (-0.7, -0.2, 0.3), 0.075, 0.08, 79)]
    parts += [remains.rope([(0.46, 0.05, 2.02), (0.20, 0.0, 1.90), (-0.09, 0.08, 2.12)], 0.016, 4, 80), remains.skull((0.50, -0.62, 0.52), 0.25, (-10, 0, 18), True, 240, seed=82), *remains.candle((-0.58, -0.56, 0.41), 0.15, 0.040, 83), *remains.candle((-0.44, -0.66, 0.41), 0.09, 0.034, 85), *remains.parchment((0.05, -0.835, 0.22), FRONT, 0.22, 0.24, 87)]
    return Prop(parts, 1024, mud=0.35, moss=0.15, shade_reach=0.35, stains=(Stain("blood", (-0.04, -0.55, 0.72), (0.16, 0.15, 0.25)),))


def egg_house() -> Prop:
    """An egg that hatched long ago and is let as rooms; there is always a light in it and always a place free."""
    middle = np.array((0.0, 0.42, 1.52))
    shell = [ball(tuple(middle), (1.13, 1.10, 1.50), CLAY, "eggshell"), ball(tuple(middle), (1.02, 0.99, 1.38), CLAY, "hide", cut=True, lined=True)]
    # Broken open from within: a ragged way in, and a hole in the crown.
    for index, a in enumerate(np.linspace(0, 2 * np.pi, 9, endpoint=False)):
        reach = 0.34 if index % 2 else 0.20
        shell.append(slab((0.04 + reach * np.cos(a), -0.72, 1.72 + reach * 1.15 * np.sin(a)), (0.25, 0.62, 0.17), CLAY, "eggshell", turned((0, -float(np.degrees(a)) + 18 * (-1) ** index, 0)), 0.01, cut=True))
    shell += [limb([(-0.40, -0.60, 2.10), (-0.62, -0.40, 2.42), (-0.52, -0.18, 2.74), (-0.66, 0.10, 2.92)], [0.020, 0.024, 0.018, 0.008], CLAY, "pit", cut=True, lined=True), limb([(0.46, -0.56, 1.44), (0.72, -0.34, 1.12), (0.70, -0.26, 0.74)], [0.022, 0.020, 0.008], CLAY, "pit", cut=True, lined=True)]
    parts = [sculpted(shell, 0.050, 3000, seed=20)]
    # What is in it: a floor, a table laid for one, a lantern, and the glow of a stove.
    parts += [beam((-0.80, 0.42, 1.10), (0.80, 0.42, 1.10), 1.40, 0.07, "dark_wood", 30, (0, 0, 1), cuts=1), beam((-0.62, 0.92, 1.50), (0.62, 0.92, 1.50), 0.62, 0.05, "coals", 31, bend=0, rough=0, cuts=0), beam((-0.28, 0.12, 1.40), (0.28, 0.12, 1.40), 0.38, 0.05, "wood", 32, (0, 0, 1), cuts=0), beam((0, 0.14, 1.12), (0, 0.14, 1.40), 0.10, 0.10, "dark_wood", 33, cuts=0), goblet((0.14, 0.04, 1.43), 34), remains.skull((-0.10, 0.06, 1.52), 0.21, (-4, 0, -12), True, 220, seed=35), *lantern((0.10, -0.30, 2.24), 36, 0.85)]
    # The ladder up to it, and a tenant who left by it head first.
    foot, top = np.array((0.10, -1.42, 0.02)), np.array((0.08, -0.60, 1.44))
    parts += [beam(tuple(foot + (side * 0.24, 0, 0)), tuple(top + (side * 0.21, -0.02, 0.10)), 0.075, 0.065, "dark_wood", 44 + side, (0, -0.8, 0.5), cuts=1) for side in (-1, 1)] + [beam(tuple(foot + (top - foot) * share + (-0.27, -0.03, 0)), tuple(foot + (top - foot) * share + (0.27, -0.03, 0.02 * (-1) ** index)), 0.05, 0.045, "wood", 47 + index, cuts=0) for index, share in enumerate((0.13, 0.31, 0.49, 0.67, 0.85))]
    parts += [arm((-0.30, -0.60, 1.44), (118, 0, -6), 0.58, 54, triangles=260, grip=0.6), remains.rag(((-0.44, -0.66, 1.38), (-0.16, -0.70, 1.38)), 0.60, "sacking", 55, 5, 6, 0.03, ragged=0.7)]
    # The nest it was laid in.
    rng = np.random.default_rng(7)
    for index in range(26):
        a, tilt = rng.uniform(0, 2 * np.pi), rng.uniform(-0.5, 0.5)
        if -2.05 < a - 2 * np.pi * (a > np.pi) < -1.1:
            a += 1.3
        out, across = np.array((np.cos(a), np.sin(a), 0.0)), np.array((-np.sin(a), np.cos(a), 0.0))
        spot = middle * (1, 1, 0) + out * rng.uniform(0.72, 1.02) + (0, 0, rng.uniform(0.06, 0.42))
        parts.append(pole([tuple(spot - across * 0.42 - out * 0.05 - (0, 0, tilt * 0.12)), tuple(spot + out * 0.05), tuple(spot + across * 0.44 - out * 0.06 + (0, 0, tilt * 0.16))], [0.034, 0.040, 0.012], "bark", 4, seed=60 + index, rough=0.1))
    parts += [pole([(0.05, 0.42, 2.94), (0.06, 0.42, 3.38)], [0.026, 0.018], "dark_wood", 5, seed=90), *pennant((0.06, 0.42, 3.36), 0.78, 91), *remains.candle((0.62, -1.06, 0.0), 0.16, 0.044, 92), remains.skull((-0.52, -1.10, 0.13), 0.27, (-14, 0, 14), True, 250, "old_bone", 94), *[boulder((x, y, 0.05), (0.13, 0.10, 0.03), "eggshell", 95 + index, 40, 1) for index, (x, y) in enumerate(((-0.72, -0.86), (0.46, -1.30), (-0.30, -1.24)))]]
    parts += running([(-0.30, -0.64, 1.30, 0.30)], 98)
    stains = (Stain("soot", (0.05, -0.50, 2.45), (0.45, 0.35, 0.40)), Stain("blood", (-0.28, -0.70, 1.15), (0.22, 0.25, 0.35)))
    return Prop(parts, 2048, mud=0.4, moss=0.15, shade_reach=0.5, stains=stains)


def fish_head() -> Prop:
    """The big fish that eats the small ones, thrown up on dry land with its last meal still going down."""
    skin = "scales"
    body = [ball((0.05, 0.20, 0.92), (1.10, 1.00, 0.86), CLAY, skin), ball((0.0, -0.50, 0.80), (0.92, 0.62, 0.70), CLAY, skin, melt=0.20), limb([(0.30, 0.80, 0.80), (0.74, 1.04, 0.70), (1.10, 1.02, 0.78)], [0.55, 0.32, 0.20], CLAY, skin, melt=0.16)]
    # Its belly on the ground, folded by its own weight.
    body += [ball((0.0, -0.10, 0.36), (1.02, 1.00, 0.36), CLAY, "dead_skin", melt=0.12)]
    body += [ball((0.0, -0.95, 0.72), (0.66, 0.66, 0.46), CLAY, "gore", melt=0.05, cut=True, lined=True)]
    body += [limb([(0.72 * np.cos(a), -0.98 - 0.08 * abs(np.sin(a)), 0.72 + 0.50 * np.sin(a)) for a in np.linspace(low, high, 7)], [0.125, 0.15, 0.17, 0.175, 0.17, 0.15, 0.125], CLAY, "flesh", melt=0.05) for low, high in ((0.0, np.pi), (np.pi, 2 * np.pi))]
    # Gills, and fins that never were for this.
    for side in (-1, 1):
        body += [limb([(side * (0.86 + 0.06 * index), -0.26 + 0.17 * index, 1.18), (side * (1.05 + 0.03 * index), -0.18 + 0.17 * index, 0.82), (side * (0.92 + 0.04 * index), -0.22 + 0.17 * index, 0.46)], [0.030, 0.045, 0.026], CLAY, "pit", melt=0.02, cut=True, lined=True) for index in range(3)]
        body += [limb([(side * 0.96, 0.32, 0.52), (side * 1.28, 0.42 + dy, 0.34), (side * 1.50, 0.50 + 2 * dy, 0.10)], [(0.09, 0.05), (0.10, 0.035), (0.05, 0.016)], CLAY, skin, (0, 1, 0), melt=0.03) for dy in (-0.16, 0.0, 0.16)]
        body += [ball((side * 0.62, -0.62, 1.24), (0.24, 0.22, 0.22), CLAY, skin, melt=0.08)]
    body += [limb([(0.02 + 0.10 * index, 0.0 + 0.24 * index, 1.70 - 0.02 * index), (0.05 + 0.13 * index, 0.14 + 0.26 * index, 1.94 - 0.07 * index)], [(0.10, 0.045), (0.016, 0.012)], CLAY, skin, (0, 1, 0), melt=0.05) for index in range(5)] + [limb([(1.06, 1.02, 0.80), (1.36, 1.02, 0.80 + dz * 0.6), (1.54, 0.96, 0.80 + dz)], [0.12, (0.10, 0.045), (0.03, 0.014)], CLAY, skin, (0, 0, 1), melt=0.05) for dz in (-0.52, -0.16, 0.24, 0.62)]
    parts = [sculpted(body, 0.050, 4000, seed=20)] + [part for side in (-1, 1) for part in eye((side * 0.68, -0.70, 1.27), 0.185, (-4, 0, side * 42), 22 + side * 3, "sulphur")]
    parts += [pole([(0.62 * np.cos(a), -1.02, 0.72 + 0.41 * np.sin(a)), (0.56 * np.cos(a), -1.05, 0.72 + (0.41 - 0.17) * np.sin(a))], [0.042, 0.005], "bone", 5, seed=30 + index) for index, a in enumerate(np.radians((30, 52, 74, 98, 122, 146, 208, 232, 256, 282, 306, 330)))]
    # The meal: a smaller fish, and in that one the legs of whoever caught it.
    small = [limb([(-0.16, -0.60, 0.62), (-0.22, -0.98, 0.56), (-0.26, -1.22, 0.44)], [0.24, 0.235, 0.17], CLAY, skin), ball((-0.27, -1.32, 0.42), (0.10, 0.12, 0.085), CLAY, "gore", cut=True, lined=True), limb([(-0.22, -0.98, 0.78), (-0.20, -0.86, 0.94)], [(0.07, 0.03), 0.010], CLAY, skin, (0, 1, 0), melt=0.03)]
    parts += [sculpted(small, 0.034, 620, seed=44), *eye((-0.40, -1.12, 0.58), 0.050, (0, 0, -52), 45, "sulphur"), *eye((-0.10, -1.16, 0.57), 0.050, (0, 0, 40), 48, "sulphur"), *remains.claw((-0.28, -1.36, 0.36), 0.16, (-130, 0, 0), 0.5, 51, "dead_skin", 1.4)]
    parts += [sculpted([limb([(0.30, -0.70, 0.54), (0.34, -1.12, 0.62), (0.36, -1.34, 0.30)], [0.105, 0.085, 0.052], CLAY, "dead_skin"), limb([(0.36, -1.32, 0.26), (0.36, -1.42, 0.18)], [0.046, 0.030], CLAY, "dead_skin", melt=0.03)], 0.030, 260, seed=54)]
    # Who tried to kill it, and with what.
    parts += [beam((-0.14, 0.24, 1.60), (-0.24, 0.14, 2.00), 0.075, 0.020, "iron", 60, (0, 1, 0), cuts=0), beam((-0.34, 0.12, 1.84), (-0.08, 0.16, 1.88), 0.045, 0.045, "iron", 61, (0, 0, 1), cuts=0), remains.rag(((0.46, 0.0, 1.66), (0.72, 0.10, 1.58)), 0.50, "weed", 62, 6, 6, 0.06, ragged=0.8), remains.skull((0.78, -1.20, 0.13), 0.24, (-18, 0, 20), True, 230, seed=63)]
    parts += running([(-0.18, 0.05, 1.74, 0.24)], 64)
    stains = (Stain("blood", (0, -1.05, 0.40), (0.6, 0.35, 0.30)), Stain("blood", (-0.18, 0.15, 1.62), (0.25, 0.25, 0.25)))
    return Prop(parts, 2048, mud=0.35, moss=0.1, shade_reach=0.45, stains=stains)


def giant_ears() -> Prop:
    """Two ears as tall as a man with a knife between them, that roll over whoever wouldn't listen."""
    skin = "dead_skin"
    parts = []
    for side in (-1, 1):
        def spot(x: float, y: float, z: float, side: int = side) -> tuple[float, float, float]:
            return side * (0.70 + x), y, 1.12 + z

        ear = [limb([spot(-0.26, 0.02, -0.86), spot(-0.02, 0.02, -0.40), spot(0.12, 0.02, 0.10), spot(0.10, 0.02, 0.52)], [(0.18, 0.085), (0.42, 0.10), (0.50, 0.10), (0.44, 0.09)], CLAY, skin)]
        # The rim, rolled over; the ridge inside it; the hollow; the flap before it.
        ear += [limb([spot(-0.40, -0.02, 0.02), spot(-0.42, -0.06, 0.46), spot(-0.14, -0.07, 0.92), spot(0.34, -0.07, 0.86), spot(0.60, -0.07, 0.40), spot(0.54, -0.06, -0.10), spot(0.24, -0.04, -0.56)], [0.06, 0.085, 0.095, 0.10, 0.10, 0.085, 0.05], CLAY, skin, melt=0.05), limb([spot(-0.16, -0.05, 0.56), spot(0.16, -0.07, 0.58), spot(0.32, -0.08, 0.24), spot(0.20, -0.08, -0.16), spot(-0.06, -0.06, -0.36)], [0.045, 0.062, 0.070, 0.070, 0.05], CLAY, skin, melt=0.05)]
        ear += [ball(spot(-0.06, -0.10, 0.06), (0.21, 0.13, 0.26), CLAY, "gore", melt=0.05, cut=True, lined=True), ball(spot(-0.32, -0.08, -0.02), (0.085, 0.08, 0.14), CLAY, skin, melt=0.05), ball(spot(-0.24, 0.0, -0.80), (0.19, 0.10, 0.22), CLAY, skin, melt=0.07)]
        # Its back is ragged where it was cut off.
        ear += [limb([spot(-0.38, 0.10, 0.30), spot(-0.30, 0.13, -0.10), spot(-0.34, 0.11, -0.44)], [0.06, 0.085, 0.05], CLAY, "gore", melt=0.03)]
        parts += [sculpted(ear, 0.040, 1500, seed=20 + side)] + [ring((side * 0.44, -0.10, 0.30), 0.10, 0.020, (90, 0, side * 10), "old_gold", 12, 24 + side)]
        parts += [pole([spot(x, -0.10, z), spot(x + 0.02, -0.17, z - 0.02), spot(x + 0.05, -0.22, z - 0.10)], [0.012, 0.010, 0.003], "pit", 3, seed=26 + index + 10 * (side > 0)) for index, (x, z) in enumerate(((-0.10, 0.20), (0.0, 0.24), (0.06, 0.16), (-0.02, 0.10), (0.10, 0.06)))]
    # The knife, its maker's mark on it, and the arrow through both.
    blade = [(-0.16, 0.02), (0.12, 0.10), (0.17, 0.60), (0.18, 1.70), (0.05, 2.10), (-0.13, 1.72), (-0.17, 0.60)]
    parts += [moved(panel(blade, 0.045, "iron", (0, 0, 0), facing(FRONT), 50, 0.008), (0.0, -0.13, 0.0), turned((4, 6, 0))), moved(panel([(0.10, 0.14), (0.15, 0.60), (0.165, 1.70), (0.06, 2.06), (0.10, 1.66), (0.10, 0.60)], 0.052, "silver", (0, 0, 0), facing(FRONT), 51), (0.0, -0.13, 0.0), turned((4, 6, 0))), beam((-0.05, -0.185, 1.44), (0.13, -0.185, 1.46), 0.026, 0.012, "pit", 52, cuts=0), beam((0.05, -0.185, 1.36), (0.045, -0.185, 1.56), 0.026, 0.012, "pit", 53, cuts=0), ring((0.045, -0.18, 1.46), 0.075, 0.012, (90, 0, 0), "pit", 9, 54)]
    parts += [pole([(-1.36, -0.12, 1.66), (0, -0.05, 1.72), (1.30, -0.12, 1.78)], [0.022, 0.022, 0.022], "wood", 5, seed=56)] + spikes([((1.26, -0.12, 1.777), (1.39, -0.12, 1.785))], 0.050, 57) + [panel([(-1.36, 1.60), (-1.20, 1.655), (-1.20, 1.72), (-1.36, 1.75)], 0.012, "red_cloth", (0, -0.12, 0), facing(FRONT), 58)]
    parts += [beam((-0.62, -0.02, 0.09), (0.62, -0.02, 0.09), 0.16, 0.16, "dark_wood", 60, cuts=1), arm((0.10, -0.20, 0.06), (80, 0, 80), 0.34, 61, triangles=220, grip=0.8), remains.skull((-0.30, -0.22, 0.11), 0.19, (-16, 0, -20), True, 220, seed=62)]
    parts += running([(0.02, -0.17, 1.10, 0.50), (-0.05, -0.18, 0.86, 0.40), (0.09, -0.17, 0.70, 0.34)], 64) + running([(-0.66, -0.16, 0.98, 0.30), (0.62, -0.16, 0.98, 0.36)], 68)
    return Prop(parts, 1024, mud=0.35, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (0, -0.15, 0.6), (0.22, 0.12, 0.6)), Stain("blood", (-0.66, -0.12, 0.85), (0.16, 0.15, 0.3)), Stain("blood", (0.62, -0.12, 0.85), (0.16, 0.15, 0.3))))


def lute() -> Prop:
    """A lute taller than two men, planted in the ground; its strings were tuned with somebody still between them."""
    outline = [(0.0, 0.02), (0.36, 0.10), (0.64, 0.34), (0.78, 0.70), (0.77, 1.04), (0.62, 1.42), (0.38, 1.76), (0.15, 2.02)]
    outline = outline + [(-x, z) for x, z in reversed(outline[1:])]
    back = [ball((0, 0.02, 0.80), (0.80, 0.46, 0.80), CLAY, "dark_wood"), limb([(0, 0.02, 0.86), (0, 0.02, 1.52), (0, 0.02, 2.10)], [(0.76, 0.44), (0.52, 0.32), (0.10, 0.10)], CLAY, "dark_wood", melt=0.05), cut_off((0, -0.06, 1.0), (0, -1, 0), 2.6, CLAY, "dark_wood"), cut_off((0, 0, 0.02), (0, 0, -1), 1.0, CLAY, "dark_wood")]
    parts = [sculpted(back, 0.055, 700, seed=10), panel(outline, 0.045, "pale_wood", (0, -0.085, 0), facing(FRONT), 11), pole([(x, -0.10, z) for x, z in (*outline, outline[0])], [0.036] * (len(outline) + 1), "dark_wood", 5, seed=12, rough=0.06)]
    # Its ribs, bent over its back.
    parts += [pole([(0.0, 0.10, 0.06), (0.62 * np.sin(a), 0.02 + 0.42 * np.cos(a), 0.52), (0.80 * np.sin(a), 0.02 + 0.47 * np.cos(a), 0.86), (0.52 * np.sin(a), 0.02 + 0.33 * np.cos(a), 1.56), (0.08 * np.sin(a), 0.10, 2.04)], [0.018, 0.024, 0.026, 0.022, 0.016], "bone", 4, 2, 13 + index) for index, a in enumerate(np.radians((-66, -33, 0, 33, 66)))]
    # The rose: a mouth behind bars, that sings when it is played.
    parts += [lathe([(0.0, 0.0), (0.225, 0.0), (0.0, 0.008)], "pit", 16, (0, -0.110, 1.10), turned((90, 0, 0)), 20), ring((0, -0.115, 1.10), 0.235, 0.032, (90, 0, 0), "charred", 18, 21), screaming((0, -0.115, 1.09), 0.40, (0, 0, 0), "dead_skin", 22, 340, 0.8)]
    parts += [beam((0, 0.0, 1.72), (0, 0.02, 2.98), 0.21, 0.16, "charred", 24, cuts=2, rough=0.02), *[beam((-0.115, -0.085 + 0.018 * (z - 1.9), z), (0.115, -0.085 + 0.018 * (z - 1.9), z), 0.026, 0.024, "bone", 25 + index, cuts=0) for index, z in enumerate((2.00, 2.22, 2.42, 2.60, 2.76))]]
    parts += [beam((0, 0.0, 2.94), (0, 0.40, 3.30), 0.23, 0.13, "charred", 31, (0, -0.7, 0.7), cuts=1), *remains.beast_skull((0, 0.26, 3.32), 0.30, (-20, 0, 0), 260, 32)]
    parts += [pole([(side * 0.10, 0.06 + 0.12 * index, 3.03 + 0.10 * index), (side * 0.25, 0.05 + 0.12 * index, 3.05 + 0.10 * index)], [0.020, 0.034], "bone", 5, seed=36 + index * 2 + (side > 0)) for side in (-1, 1) for index in range(3)]
    # The bridge is a jaw, the strings gut.
    parts += [beam((-0.27, -0.135, 0.46), (0.27, -0.135, 0.46), 0.10, 0.07, "bone", 44, cuts=1, rough=0.06)] + [pole([(-0.21 + 0.07 * index, -0.175, 0.47), (-0.105 + 0.035 * index, -0.155, 1.90), (-0.075 + 0.025 * index, -0.085, 2.95)], [0.0085] * 3, "bone" if index % 3 else "gore", 3, seed=46 + index) for index in range(7) if index != 5]
    parts += [pole([(0.14, -0.175, 0.47), (0.24, -0.26, 0.66), (0.38, -0.22, 0.60), (0.42, -0.24, 0.34)], [0.0085] * 4, "gore", 3, 2, 54)]
    parts += [arm((-0.40, -0.20, 1.42), (6, 74, 0), 0.52, 60, triangles=260, grip=1.6), *remains.claw((0.10, -0.22, 0.86), 0.19, (0, -20, 10), 1.5, 61, "dead_skin", 1.4), remains.rope([(-0.40, -0.12, 1.36), (-0.42, -0.24, 1.44), (-0.40, -0.12, 1.52)], 0.018, 4, 63)]
    parts += [boulder((0.46, -0.20, 0.10), (0.30, 0.22, 0.19), "soil", 66, 70, 3), boulder((-0.40, -0.16, 0.08), (0.34, 0.24, 0.17), "soil", 67, 70, 3), boulder((0.0, 0.30, 0.08), (0.44, 0.22, 0.16), "soil", 68, 70, 3), remains.skull((0.40, -0.38, 0.22), 0.23, (-16, 0, 16), True, 230, seed=69), *remains.candle((-0.52, -0.34, 0.08), 0.14, 0.038, 70)]
    parts += running([(-0.12, -0.115, 1.36, 0.34), (0.05, -0.118, 0.84, 0.30)], 74)
    return Prop(parts, 1024, mud=0.4, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0, -0.1, 0.80), (0.20, 0.1, 0.25)), Stain("blood", (-0.35, -0.12, 1.36), (0.25, 0.1, 0.16))))


def pig_abbess() -> Prop:
    """A sow in an abbess's veil carved in wood and painted, offering a deed to sign; she has wept blood since the third signature."""
    parts = [lathe([(0.84, 0.0), (0.85, 0.12), (0.78, 0.18), (0.76, 0.32), (0.80, 0.40), (0.0, 0.42)], "cave_stone", 18, seed=10, rough=0.015)]
    robe, veil, skin = "black_marble", "lime", "painted_skin"
    body = [limb([(0, 0.04, 0.42), (0, 0.04, 0.86), (0, 0.04, 1.42)], [(0.64, 0.56), (0.60, 0.52), (0.42, 0.36)], CLAY, robe)] + [limb([(0.32 * np.sin(a), 0.04 - 0.28 * np.cos(a), 1.40), (0.57 * np.sin(a + 0.06), 0.04 - 0.50 * np.cos(a + 0.06), 0.88), (0.64 * np.sin(a), 0.04 - 0.57 * np.cos(a), 0.41)], [0.030, 0.052, 0.066], CLAY, robe, melt=0.035) for a in np.linspace(0, 2 * np.pi, 15, endpoint=False)]
    body += [limb([(side * 0.42, 0.04, 1.34), (side * 0.56, -0.22, 1.06), (side * 0.24, -0.52, 1.10)], [0.17, 0.165, 0.13], CLAY, robe, melt=0.05) for side in (-1, 1)] + [limb([(side * 0.22, -0.52, 1.11), (side * 0.07, -0.63, 1.22)], [0.080, 0.060], CLAY, skin, melt=0.02) for side in (-1, 1)] + [ball((side * 0.045, -0.66, 1.27), (0.040, 0.050, 0.055), CLAY, "charred", melt=0.01) for side in (-1, 1)]
    head = [ball((0, -0.06, 1.74), (0.30, 0.30, 0.30), CLAY, skin, melt=0.03), ball((0, -0.20, 1.62), (0.27, 0.23, 0.18), CLAY, skin, melt=0.08), limb([(0, -0.28, 1.70), (0, -0.44, 1.68), (0, -0.52, 1.68)], [0.150, 0.118, 0.125], CLAY, skin, melt=0.04), ball((0, -0.58, 1.68), (0.090, 0.040, 0.070), CLAY, skin, cut=True), ball((0, -0.545, 1.68), (0.088, 0.036, 0.070), CLAY, skin)]
    head += [ball((side * 0.037, -0.585, 1.685), (0.021, 0.030, 0.030), CLAY, "hollow", cut=True, lined=True) for side in (-1, 1)] + [ball((side * 0.135, -0.325, 1.815), (0.034, 0.045, 0.020), CLAY, "hollow", turned((0, side * -16, 0)), cut=True, lined=True) for side in (-1, 1)] + [limb([(side * 0.05, -0.36, 1.86), (side * 0.13, -0.335, 1.865), (side * 0.21, -0.27, 1.84)], [0.022, 0.028, 0.020], CLAY, skin, melt=0.02) for side in (-1, 1)] + [limb([(-0.13, -0.42, 1.555), (0, -0.475, 1.535), (0.13, -0.42, 1.555)], [0.012, 0.016, 0.012], CLAY, "hollow", cut=True, lined=True)]
    head += [limb([(side * 0.18, -0.24, 1.95), (side * 0.29, -0.36, 1.92), (side * 0.33, -0.44, 1.80)], [(0.09, 0.035), (0.075, 0.025), 0.012], CLAY, skin, melt=0.02) for side in (-1, 1)]
    cloth = [ball((0, 0.04, 1.82), (0.38, 0.34, 0.38), CLAY, veil), limb([(0, 0.12, 1.86), (0, 0.28, 1.50), (0, 0.36, 1.10)], [(0.36, 0.22), (0.44, 0.17), (0.50, 0.10)], CLAY, veil, melt=0.08), *[limb([(side * 0.30, -0.06, 1.92), (side * 0.40, -0.10, 1.62), (side * 0.44, -0.12, 1.24)], [0.085, (0.09, 0.11), (0.05, 0.10)], CLAY, veil, melt=0.05) for side in (-1, 1)], ball((0, -0.24, 1.74), (0.275, 0.30, 0.33), CLAY, veil, cut=True)]
    cloth += [limb([(-0.27, -0.13, 1.60), (0, -0.21, 1.44), (0.27, -0.13, 1.60)], [(0.05, 0.10), (0.05, 0.13), (0.05, 0.10)], CLAY, veil, (0, 1, 0), melt=0.03)]
    parts += [sculpted(body, 0.040, 1900, seed=20), sculpted(head, 0.026, 1500, seed=21), sculpted(cloth, 0.034, 1000, seed=22)]
    parts += [pole([(side * 0.08, -0.485, 1.56), (side * 0.105, -0.535, 1.60), (side * 0.11, -0.55, 1.66)], [0.018, 0.015, 0.003], "bone", 5, seed=24 + side) for side in (-1, 1)]
    # Her beads, her deed, her ink.
    parts += [lathe([(0.0, -0.028), (0.028, 0.0), (0.0, 0.028)], "bone", 6, (0.24 * np.sin(a), -0.40 - 0.10 * np.cos(a), 1.16 - 0.30 * np.cos(a)), seed=30 + index) for index, a in enumerate(np.linspace(-1.9, 1.9, 13))] + [beam((0, -0.555, 0.80), (0, -0.565, 0.58), 0.034, 0.022, "old_gold", 44, cuts=0), beam((-0.065, -0.572, 0.645), (0.065, -0.572, 0.645), 0.034, 0.022, "old_gold", 45, cuts=0)]
    parts += [*remains.parchment((0.34, -0.62, 1.20), FRONT, 0.32, 0.50, 46), pole([(0.0, -0.70, 1.26), (-0.06, -0.72, 1.40), (-0.16, -0.70, 1.56)], [0.007, 0.010, 0.030], "bone", 4, seed=49)]
    parts += running([(-0.135, -0.352, 1.80, 0.17), (0.135, -0.352, 1.80, 0.13)], 52) + [*remains.candle((-0.58, -0.44, 0.41), 0.17, 0.042, 54), *remains.candle((-0.46, -0.58, 0.41), 0.10, 0.036, 56), *remains.candle((0.62, -0.40, 0.41), 0.13, 0.040, 58), remains.skull((0.34, -0.66, 0.52), 0.23, (-12, 0, 14), True, 230, seed=60)]
    parts += [ring((0, 0.06, 2.02), 0.30, 0.018, (20, 0, 0), "old_gold", 16, 62)] + spikes([((0.30 * np.cos(a), 0.06 + 0.28 * np.sin(a), 2.02 + 0.10 * np.sin(a)), (0.36 * np.cos(a), 0.07 + 0.35 * np.sin(a), 2.22 + 0.13 * np.sin(a))) for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)], 0.013, 63, "old_gold")
    return Prop(parts, 1024, mud=0.3, moss=0.3, shade_reach=0.35, stains=(Stain("blood", (0, -0.35, 1.62), (0.2, 0.2, 0.16)), Stain("soot", (-0.5, -0.45, 0.8), (0.2, 0.2, 0.35))))


def tree_man() -> Prop:
    """Bosch's tree-man: an egg for a body with an inn in it, two dead trees for legs, and a face that has understood."""
    rng = np.random.default_rng(17)
    parts = []
    middle = np.array((0.0, 0.10, 2.36))
    shell = [ball(tuple(middle), (1.16, 1.06, 0.98), CLAY, "eggshell"), ball(tuple(middle + (0, 0, 0.04)), (1.05, 0.95, 0.87), CLAY, "hide", cut=True, lined=True)]
    for index, a in enumerate(np.linspace(0, 2 * np.pi, 8, endpoint=False)):
        reach = 0.32 if index % 2 else 0.18
        shell.append(slab((0.10 + reach * 1.2 * np.cos(a), -0.86, 2.38 + reach * np.sin(a)), (0.24, 0.50, 0.15), CLAY, "eggshell", turned((0, -float(np.degrees(a)) + 16 * (-1) ** index, 0)), 0.01, cut=True))
    shell += [limb([(-0.52, -0.74, 2.62), (-0.76, -0.50, 2.80), (-0.70, -0.28, 3.04)], [0.022, 0.020, 0.008], CLAY, "pit", cut=True, lined=True), limb([(0.66, -0.66, 2.10), (0.86, -0.36, 1.90), (0.80, 0.0, 1.72)], [0.020, 0.022, 0.008], CLAY, "pit", cut=True, lined=True)]
    parts.append(sculpted(shell, 0.050, 2600, seed=20))
    # The legs, and branches of theirs that have grown through the shell.
    legs = []
    for side in (-1, 1):
        legs += [limb([(side * 0.54, 0.10, 0.10), (side * 0.60, 0.02, 0.62), (side * 0.50, 0.14, 1.12), (side * 0.56, 0.14, 1.78)], [0.30, 0.235, 0.225, 0.30], CLAY, "bark", melt=0.02)] + [limb([(side * 0.54 + 0.16 * np.cos(a), 0.10 + 0.16 * np.sin(a), 0.42), (side * 0.54 + 0.42 * np.cos(a), 0.10 + 0.42 * np.sin(a), 0.12), (side * 0.54 + 0.62 * np.cos(a), 0.10 + 0.60 * np.sin(a), 0.02)], [0.12, 0.085, 0.024], CLAY, "bark", melt=0.06) for a in rng.uniform(0, 0.5) + np.linspace(0, 2 * np.pi, 6, endpoint=False)]
        legs += [ball((side * 0.58, -0.14, 0.86), (0.075, 0.12, 0.11), CLAY, "hollow", melt=0.03, cut=True)]
    parts.append(sculpted(legs, 0.045, 1700, seed=22))
    for index, (start, way, long) in enumerate((((-0.78, 0.0, 1.66), (-0.30, -0.25, 0.95), 0.56), ((0.84, 0.10, 1.70), (0.28, -0.10, 0.95), 0.58), ((-0.62, 0.62, 1.70), (-0.20, 0.45, 0.90), 0.54), ((0.60, 0.68, 1.70), (0.20, 0.45, 0.90), 0.54))):
        parts += grown(np.array(start), np.array(way), long, 0.085, rng, 1, 30 + index * 20, "bark", 0.30, 0.6, 5)
    # The inn: a floor, a table, a lamp, a guest.
    parts += [beam((-0.86, 0.06, 1.92), (0.86, 0.06, 1.92), 1.40, 0.06, "dark_wood", 120, (0, 0, 1), cuts=1), beam((-0.62, 0.72, 2.30), (0.62, 0.72, 2.30), 0.60, 0.05, "coals", 121, bend=0, rough=0, cuts=0), beam((-0.30, -0.22, 2.20), (0.42, -0.22, 2.20), 0.30, 0.05, "wood", 122, (0, 0, 1), cuts=0), beam((0.06, -0.20, 1.94), (0.06, -0.20, 2.20), 0.10, 0.10, "dark_wood", 123, cuts=0), remains.skull((-0.14, -0.26, 2.32), 0.20, (-6, 0, -8), True, 220, seed=124), goblet((0.26, -0.28, 2.23), 125), *lantern((0.34, -0.62, 2.78), 126, 0.72)]
    # The head: it looks back at what it has become.
    head = [limb([(-0.10, -0.16, 3.10), (-0.12, -0.26, 3.40)], [0.24, 0.20], CLAY, "dead_skin"), ball((-0.12, -0.26, 3.66), (0.31, 0.35, 0.38), CLAY, "dead_skin", melt=0.05), *put(face_of("dead_skin"), (-0.13, -0.42, 3.60), 0.68, (0, 0, 6)), *[limb([(-0.12 + side * 0.30, -0.24, 3.70), (-0.12 + side * 0.35, -0.22, 3.62), (-0.12 + side * 0.30, -0.24, 3.52)], [0.04, 0.05, 0.035], CLAY, "dead_skin", melt=0.02) for side in (-1, 1)]]
    parts += [sculpted(head, 0.034, 1500, seed=130)]
    parts += [lathe([(0.0, 0.0), (0.70, 0.0), (0.74, 0.03), (0.73, 0.08), (0.0, 0.09)], "wood", 18, (-0.10, -0.20, 3.98), turned((-4, 3, 0)), 131, 0.02), ring((-0.10, -0.20, 4.03), 0.735, 0.024, (-4, 3, 0), "iron", 20, 132)]
    bag = [ball((-0.10, -0.18, 4.32), (0.31, 0.28, 0.27), CLAY, "flesh"), limb([(-0.24, -0.18, 4.44), (-0.38, -0.22, 4.52), (-0.46, -0.26, 4.52)], [0.13, 0.07, 0.04], CLAY, "flesh", melt=0.05), *put(face_of("flesh"), (-0.10, -0.40, 4.32), 0.34, (-6, 0, 0))]
    parts += [sculpted(bag, 0.030, 620, seed=134)] + [pole([(-0.10 + dx, -0.14, 4.50), (-0.10 + dx * 2.4, -0.10, 4.50 + long)], [0.036, 0.048], "charred", 6, seed=135 + index) for index, (dx, long) in enumerate(((0.0, 0.28), (0.12, 0.22)))]
    # Who dances on the brim, a ladder, a flag from the inn's window.
    parts += [remains.skull((0.38, -0.40, 4.16), 0.18, (-4, 0, 24), True, 200, seed=140), remains.skull((-0.58, -0.46, 4.16), 0.17, (-4, 0, -24), True, 200, "old_bone", 141), *remains.candle((0.10, -0.76, 4.06), 0.10, 0.030, 142)]
    foot, top = np.array((0.14, -1.34, 0.02)), np.array((0.12, -0.86, 1.98))
    parts += [beam(tuple(foot + (side * 0.20, 0, 0)), tuple(top + (side * 0.18, 0, 0.12)), 0.060, 0.055, "dark_wood", 150 + side, cuts=1) for side in (-1, 1)] + [beam(tuple(foot + (top - foot) * share + (-0.23, -0.03, 0)), tuple(foot + (top - foot) * share + (0.23, -0.03, 0.015 * (-1) ** index)), 0.045, 0.04, "wood", 153 + index, cuts=0) for index, share in enumerate((0.10, 0.25, 0.40, 0.55, 0.70, 0.85)) if index != 3]
    parts += [pole([(0.70, -0.70, 2.72), (0.96, -1.04, 2.96)], [0.020, 0.016], "dark_wood", 5, seed=160), remains.rag(((0.74, -0.76, 2.74), (0.96, -1.04, 2.95)), 0.46, "red_cloth", 161, 5, 5, 0.03, ragged=0.7), remains.skull((-0.18, -0.62, 0.14), 0.26, (-14, 0, -12), True, 240, seed=162), *remains.candle((0.92, -0.42, 0.10), 0.15, 0.042, 163)]
    parts += running([(-0.24, -0.70, 3.62, 0.24), (-0.02, -0.71, 3.61, 0.20)], 166)
    stains = (Stain("soot", (0.15, -0.8, 2.90), (0.4, 0.35, 0.35)), Stain("blood", (-0.12, -0.55, 3.35), (0.16, 0.2, 0.2)))
    return Prop(parts, 2048, mud=0.35, moss=0.25, shade_reach=0.5, stains=stains)


SHAPES = {
    "grim_bagpipe": bagpipe,
    "grim_egg_house": egg_house,
    "grim_fish_head": fish_head,
    "grim_giant_ears": giant_ears,
    "grim_lute": lute,
    "grim_pig_abbess": pig_abbess,
    "grim_tree_man": tree_man,
}
