"""The flayer demon for pixel art: burnt black with a few wide glowing cracks, a raw red belly, great pale horns and teeth,
goat's legs, a skull on its belt."""
import numpy as np
from draped import bell, within
from forms import Form, ball, both, facing, hoop, limb, slab, unit
from heads import HEAD, set_on
from paints import BLOOD, BONE, CLOTH, EMBER, FILTH, INSIDE, IRON, PALETTE, RUSTED, STRAP
from pixel_model import BACK, FRONT, Pixels, beads
from stand import Face, Mark, Sculpted, Stand

from stances import FLAYER_TAIL as TAIL

CHAR, RAW, FUR, FUR_DARK, HORN, HOOF = "char", "raw", "fur", "fur-dark", "horn", "hoof"
COLOURS = PALETTE | {CHAR: "#43302c", RAW: "#8e2a1e", FUR: "#5b4334", FUR_DARK: "#33251e", HORN: "#cdb483", HOOF: "#1d1614", BONE: "#e6d7b0", CLOTH: "#6b3a2b", EMBER: "#ff7a1e"}


def trunk(stand: Stand) -> list[Form]:
    spikes = [limb([stand.at("spine_03", 0, high, -0.115), stand.at("spine_03", 0, high + 0.055, -0.245)], stand.metres(0.036, 0.007), "spine_03", HORN) for high in (0.215, 0.100, -0.015)]
    return [
        ball(stand.at("spine_03", 0, 0.115, 0.0), stand.metres(0.205, 0.175, 0.140), "spine_03", CHAR),
        ball(stand.at("spine_02", 0, 0.0, 0.0), stand.metres(0.130, 0.190, 0.100), ("pelvis", "spine_01", "spine_02", "spine_03"), RAW, melt=0.03),
        ball(stand.at("pelvis", 0, 0.01, 0), stand.metres(0.165, 0.110, 0.125), "pelvis", FUR),
        limb([stand.at("spine_03", 0, 0.23, -0.02), stand.at("head", 0, 0.03, 0)], stand.metres(0.110, 0.085), ("spine_03", "neck_01", "head"), CHAR, melt=0.03),
        *spikes,
    ]


def arms(stand: Stand) -> list[Form]:
    grip = stand.bones["socket_hand_l"][0]
    arm = [
        ball(stand.at("upperarm_l", 0.0, 0.0), stand.metres(0.105, 0.100, 0.105), ("clavicle_l", "upperarm_l"), CHAR, melt=0.03),
        limb([stand.at("upperarm_l"), stand.between("upperarm_l", "lowerarm_l", 0.45), stand.at("lowerarm_l"), stand.between("lowerarm_l", "hand_l", 0.4), stand.at("hand_l")], stand.metres(0.090, 0.082, 0.060, 0.070, 0.052), ("upperarm_l", "lowerarm_l"), CHAR, melt=0.02),
        ball(0.7 * grip + 0.3 * stand.at("hand_l"), stand.metres(0.064, 0.064, 0.072), "hand_l", CHAR, melt=0.02),
        *[limb([stand.at("upperarm_l", 0.02, 0.07, z), stand.at("upperarm_l", 0.10, 0.20, 1.5 * z)], stand.metres(0.032, 0.007), ("clavicle_l", "upperarm_l"), HORN) for z in (-0.050, 0.045)],
    ]
    down = unit(stand.bones["hand_l"][1] - stand.bones["hand_l"][0])
    claws = [limb([grip + stand.size * (0.030 * down + (0, 0, z)), grip + stand.size * (0.125 * down + (-0.02, 0, 1.5 * z))], stand.metres(0.024, 0.006), "hand_l", HORN) for z in (-0.040, 0.0, 0.040)]
    return [*both(*arm), *claws]


def legs(stand: Stand) -> list[Form]:
    """A goat's: a great thigh, a hock that juts behind, a thin shank and a black hoof."""
    return both(
        limb([stand.at("thigh_l", 0, 0.03, 0), stand.between("thigh_l", "calf_l", 0.45, 0, 0, 0), stand.at("calf_l")], stand.metres(0.125, 0.118, 0.080), "thigh_l", FUR, melt=0.03),
        limb([stand.at("calf_l"), stand.between("calf_l", "foot_l", 0.45), stand.at("foot_l")], stand.metres(0.084, 0.070, 0.050), "calf_l", FUR, melt=0.02),
        limb([stand.at("foot_l"), stand.between("foot_l", "ball_l", 0.75)], stand.metres(0.050, 0.044), "foot_l", FUR_DARK, melt=0.01),
        limb([stand.between("foot_l", "ball_l", 0.72), (stand.at("ball_l", 0, 0, 0.02) * (1, 0, 1)) + (0, 0.020, 0)], stand.metres(0.052, 0.074), ("foot_l", "ball_l"), HOOF),
        limb([stand.between("thigh_l", "calf_l", 0.60, 0.02, 0, -0.08), stand.between("thigh_l", "calf_l", 1.0, 0.03, -0.05, -0.16)], stand.metres(0.055, 0.010), "thigh_l", FUR_DARK),
        limb([stand.at("foot_l", 0, 0.02, -0.02), stand.at("foot_l", 0, -0.07, -0.11)], stand.metres(0.045, 0.008), "foot_l", FUR_DARK),
    )


def tail(stand: Stand) -> list[Form]:
    line = [stand.bones[name][0] for name in TAIL.names] + [stand.bones[TAIL.names[-1]][1]]
    way = unit(line[-1] - line[-2])
    barb = limb([line[-1] - 0.03 * way, line[-1] + 0.03 * way, line[-1] + 0.15 * way], [(0.020, 0.020), (0.075, 0.026), (0.006, 0.006)], TAIL.names[-1], HORN)
    return [limb(line, np.linspace(0.060, 0.026, len(line)).tolist(), tuple(TAIL.names), CHAR), barb]


def loincloth(stand: Stand) -> Sculpted:
    """A flap before and one behind, and a man's skull for a buckle."""
    top, low = stand.at("pelvis", 0, 0.07)[1], stand.between("thigh_l", "calf_l", 1.05)[1]
    cloth = bell(stand, [(top, *stand.metres(0.175, 0.140), 0.0), (stand.at("pelvis", 0, -0.08)[1], *stand.metres(0.205, 0.185), 0.0), (low, *stand.metres(0.225, 0.240), 0.0)], CLOTH)
    flap = within(cloth, lambda points: np.abs(points[:, 0]) - stand.size * (0.125 - 0.25 * np.maximum(low + 0.16 - points[:, 1], 0)), lambda points: 0.02 - np.abs(points[:, 2]))
    hem = slab((0, low, 0), stand.metres(0.4, 0.060, 0.5), "pelvis", FILTH)
    blood = ball(stand.at("pelvis", -0.03, -0.16, 0.22), stand.metres(0.060, 0.150, 0.14), "pelvis", BLOOD)
    belt = hoop(stand.at("pelvis", 0, 0.055), (0, 1, 0), stand.metres(0.185, 0.150), 0.05 * stand.size, 0.062 * stand.size, "pelvis", STRAP)
    head = stand.at("pelvis", 0.0, 0.045, 0.190)
    buckle = [ball(head, stand.metres(0.078, 0.080, 0.060), "pelvis", BONE), ball(head - (0, 0.070 * stand.size, 0), stand.metres(0.046, 0.040, 0.046), "pelvis", BONE)]
    holes = [*both(ball(head + stand.size * np.array([0.034, 0.004, 0.05]), stand.metres(0.024, 0.026, 0.05), "pelvis", INSIDE)), slab(head - stand.size * np.array([0, 0.062, 0]), stand.metres(0.06, 0.010, 0.1), "pelvis", INSIDE)]
    return Sculpted([flap, belt, *buckle], [*(Mark(form, (CLOTH,)) for form in (hem, blood)), *(Mark(form, (BONE,), FRONT) for form in holes)])


def cracks(stand: Stand) -> list[Mark]:
    """Where the fire in it shows: few, and as wide as two pixels, or they turn to dots."""
    chest = lambda *spots: limb([stand.at("spine_03", x, y, 0.13) for x, y in spots], [0.021 * stand.size] * len(spots), "spine_03", EMBER, rounds=0, wide=(1, 0, 0))
    deep = lambda form: form.but(distance=lambda points: form.distance(points * (1, 1, 0) + (0, 0, stand.at("spine_03", 0, 0, 0.13)[2])))
    front = [chest((-0.17, 0.20), (-0.09, 0.13), (-0.12, 0.06), (-0.04, -0.01)), chest((0.04, 0.21), (0.09, 0.12), (0.05, 0.07), (0.13, 0.0))]
    behind = [chest((-0.14, 0.18), (-0.07, 0.10), (-0.11, 0.02)), chest((0.13, 0.14), (0.08, 0.05), (0.12, -0.02))]
    arm = [limb([stand.between("upperarm_l", "lowerarm_l", 0.35, 0.09, 0, 0.02), stand.between("upperarm_l", "lowerarm_l", 0.70, 0.07, 0, 0.06), stand.between("upperarm_l", "lowerarm_l", 0.95, 0.06, 0, 0.0)], stand.metres(0.024, 0.024, 0.024), "upperarm_l", EMBER, rounds=0), limb([stand.between("lowerarm_l", "hand_l", 0.15, 0.05, 0, 0.05), stand.between("lowerarm_l", "hand_l", 0.45, 0.07, 0, 0.0), stand.between("lowerarm_l", "hand_l", 0.80, 0.05, 0, 0.04)], stand.metres(0.024, 0.024, 0.022), "lowerarm_l", EMBER, rounds=0)]
    return [*(Mark(deep(form), (CHAR,), FRONT) for form in front), *(Mark(deep(form), (CHAR,), BACK) for form in behind), *(Mark(form, (CHAR,)) for form in both(*arm))]


def head(stand: Stand) -> Sculpted:
    """A wide mouth of teeth under burning eyes, and horns as long as the head is high, the right one broken off."""
    horn = limb([(0.062, 0.200, -0.010), (0.165, 0.265, -0.035), (0.265, 0.370, -0.010), (0.270, 0.510, 0.050)], [0.054, 0.050, 0.038, 0.010], HEAD, HORN)
    stump = limb([(-0.062, 0.200, -0.010), (-0.145, 0.260, -0.035), (-0.190, 0.325, -0.025)], [0.050, 0.044, 0.036], HEAD, HORN)
    clay = [
        ball((0, 0.140, -0.015), (0.108, 0.110, 0.125), HEAD, CHAR),
        limb([(0, 0.085, 0.050), (0, 0.065, 0.185)], [(0.088, 0.060), (0.070, 0.046)], HEAD, CHAR, melt=0.03),
        limb([(0, -0.010, 0.020), (0, -0.040, 0.165)], [(0.080, 0.034), (0.062, 0.028)], HEAD, CHAR),
        ball((0, 0.020, 0.075), (0.066, 0.045, 0.095), HEAD, INSIDE),
        *both(
            limb([(0.012, 0.165, 0.125), (0.062, 0.182, 0.115), (0.118, 0.225, 0.050)], [0.026, 0.032, 0.016], HEAD, CHAR, melt=0.008),
            limb([(0.100, 0.130, -0.020), (0.190, 0.150, -0.060)], [(0.040, 0.024), (0.008, 0.008)], HEAD, CHAR),
            limb([(0.050, 0.045, 0.195), (0.052, -0.030, 0.205)], [0.021, 0.006], HEAD, BONE),
            limb([(0.074, 0.045, 0.120), (0.076, -0.015, 0.125)], [0.020, 0.006], HEAD, BONE),
            limb([(0.020, -0.025, 0.180), (0.021, 0.035, 0.190)], [0.020, 0.006], HEAD, BONE),
            limb([(0.066, -0.020, 0.130), (0.068, 0.030, 0.140)], [0.020, 0.006], HEAD, BONE),
        ),
        horn,
        stump,
        hoop((-0.150, 0.268, -0.034), unit((-0.7, 0.8, 0)), (0.050, 0.050), 0.026, 0.040, HEAD, IRON),
    ]
    marks = [
        *(Mark(form, (CHAR,)) for form in set_on(stand, both(ball((0.052, 0.128, 0.120), (0.044, 0.030, 0.060), HEAD, INSIDE)))),
        *(Mark(form, (HORN,)) for form in set_on(stand, [slab(at, (0.09, 0.013, 0.09), HEAD, STRAP, turn=facing(way)) for at, way in (((0.165, 0.265, -0.035), (0.80, 0.70, -0.1)), ((0.243, 0.345, -0.020), (0.45, 0.90, 0.1)))])),
        *(Mark(form, (CHAR,)) for form in set_on(stand, [limb([(-0.020, 0.250, 0.020), (-0.050, 0.205, 0.085), (-0.012, 0.185, 0.115)], [0.018, 0.018, 0.014], HEAD, EMBER, rounds=0), limb([(0.095, 0.110, 0.060), (0.090, 0.055, 0.080), (0.085, 0.0, 0.050)], [0.018, 0.018, 0.018], HEAD, EMBER, rounds=0)])),
    ]
    return Sculpted(set_on(stand, clay), marks, Face((0.052, 0.126, 0.124), (0.040, 0.026), "#ffd24a"))


def shapes(stand: Stand) -> Sculpted:
    collar = hoop(stand.at("neck_01", 0, 0.045, 0.01), (0, 1, 0.35), stand.metres(0.128, 0.118), 0.045 * stand.size, 0.062 * stand.size, "neck_01", RUSTED)
    chain = beads([stand.at("spine_03", 0.0, 0.195 - 0.064 * step, 0.170 + 0.002 * step) for step in range(4)], 0.034 * stand.size, "spine_03")
    parts = [Sculpted([*trunk(stand), *arms(stand), *legs(stand), *tail(stand), collar, *chain], cracks(stand)), loincloth(stand), head(stand)]
    return Sculpted([form for part in parts for form in part.forms], [mark for part in parts for mark in part.marks], parts[-1].face)


PIXELS = Pixels(shapes, COLOURS)
