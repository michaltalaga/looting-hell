"""The flayer demon for pixel art: burnt black with a few wide glowing cracks, a raw red belly, great pale horns and teeth,
goat's legs, a skull on its belt."""
import numpy as np
from bare import fist
from beasts import ridged
from by_hand import Folds, line, patches, torn
from draped import bell, within
from forms import ball, both, hoop, limb, slab, unit
from heads import HEAD, both_marks, on_head, set_on
from paints import BLOOD, BONE, CLOTH, EMBER, FILTH, FLAME, FUR, HORN, INSIDE, IRON, PALETTE, RUSTED, STRAP
from pixel_model import BACK, FRONT, Pixels, beads
from stand import Face, Mark, Sculpted, Stand

from stances import FLAYER_TAIL as TAIL

CHAR, RAW, FUR_DARK, HOOF = "char", "raw", "fur-dark", "hoof"
COLOURS = PALETTE | {CHAR: "#43302c", RAW: "#8e2a1e", FUR: "#5b4334", FUR_DARK: "#33251e", HORN: "#cdb483", HOOF: "#1d1614", CLOTH: "#6b3a2b"}
ANYWHERE = 9.0
"""Further ahead or behind than any figure reaches."""


def trunk(stand: Stand) -> Sculpted:
    """Slabs of burnt muscle over a flayed belly, and three spikes down the back."""
    chest = lambda x, y, z: stand.at("spine_03", x, y, z)
    spikes = [limb([chest(0, high, -0.105), chest(0, high + 0.030, -0.185), chest(0, high + 0.080, -0.245)], stand.metres(0.032, 0.020, 0.005), "spine_03", HORN) for high in (0.215, 0.100, -0.015)]
    belly = lambda x, high: stand.at("spine_02", x, high, 0.20)
    muscles = [[belly(-0.10, high + 0.012), belly(0, high), belly(0.10, high + 0.012)] for high in (0.045, -0.015, -0.075)]
    furrows = [[belly(0, 0.10), belly(0.004, -0.12)], *muscles, [chest(0, 0.21, 0.16), chest(0, 0.04, 0.16)], [chest(0, 0.21, -0.16), chest(0, -0.06, -0.16)]]
    forms = [
        ball(chest(0, 0.115, 0.0), stand.metres(0.200, 0.172, 0.128), "spine_03", CHAR),
        *both(
            ball(chest(0.088, 0.130, 0.088), stand.metres(0.092, 0.068, 0.050), "spine_03", CHAR, melt=0.010),
            ball(chest(0.092, 0.110, -0.092), stand.metres(0.078, 0.100, 0.044), "spine_03", CHAR, melt=0.014),
            ball(chest(0.085, 0.235, -0.030), stand.metres(0.110, 0.045, 0.060), ("spine_03", "clavicle_l"), CHAR, melt=0.03),
        ),
        ball(stand.at("spine_02", 0, 0.0, 0.0), stand.metres(0.126, 0.190, 0.096), ("pelvis", "spine_01", "spine_02", "spine_03"), RAW, melt=0.02),
        ball(stand.at("pelvis", 0, 0.01, 0), stand.metres(0.165, 0.110, 0.125), "pelvis", FUR),
        limb([chest(0, 0.23, -0.02), stand.at("head", 0, 0.03, 0)], stand.metres(0.104, 0.080), ("spine_03", "neck_01", "head"), CHAR, melt=0.03),
        *spikes,
    ]
    marks = [through(line(spots, 0.012 * stand.size, "spine_02", -2, (RAW, CHAR))) for spots in furrows]
    return Sculpted(forms, [Mark(mark.form, mark.on, FRONT if at != 5 else BACK, tone=mark.tone) for at, mark in enumerate(marks)])


def through(mark: Mark) -> Mark:
    """The same mark wherever the skin lies before or behind the place it was drawn at."""
    middle = (mark.form.low[2] + mark.form.high[2]) / 2
    form = mark.form.but(distance=lambda points: mark.form.distance(points * (1, 1, 0) + (0, 0, middle)), low=mark.form.low * (1, 1, 0) - (0, 0, ANYWHERE), high=mark.form.high * (1, 1, 0) + (0, 0, ANYWHERE))
    return Mark(form, mark.on, mark.facing, tone=mark.tone)


def arms(stand: Stand) -> Sculpted:
    """Longer in the claw than any man's, with spikes out of the shoulders."""
    down = lambda share, out=0.0, ahead=0.0: stand.between("upperarm_l", "lowerarm_l", share, out, 0, ahead)
    fore = lambda share, out=0.0, ahead=0.0: stand.between("lowerarm_l", "hand_l", share, out, 0, ahead)
    arm = [
        ball(stand.at("upperarm_l", 0.0, 0.0), stand.metres(0.100, 0.098, 0.100), ("clavicle_l", "upperarm_l"), CHAR, melt=0.02),
        limb([stand.at("upperarm_l"), down(0.45), stand.at("lowerarm_l"), fore(0.35), stand.at("hand_l")], stand.metres(0.080, 0.070, 0.052, 0.062, 0.040), ("upperarm_l", "lowerarm_l"), CHAR, melt=0.02),
        ball(down(0.48, 0, 0.030), stand.metres(0.050, 0.085, 0.050), "upperarm_l", CHAR, melt=0.012),
        limb([stand.at("lowerarm_l", 0, 0.02, -0.040), stand.at("lowerarm_l", 0.02, 0.05, -0.125)], stand.metres(0.030, 0.005), "lowerarm_l", HORN),
        *[limb([stand.at("upperarm_l", 0.02, 0.07, z), stand.at("upperarm_l", 0.075, 0.145, 1.3 * z), stand.at("upperarm_l", 0.090, 0.225, 1.4 * z)], stand.metres(0.030, 0.020, 0.005), ("clavicle_l", "upperarm_l"), HORN) for z in (-0.050, 0.045)],
    ]
    hands = fist(stand, CHAR, 1.12)
    grip = stand.bones["socket_hand_l"][0]
    low = unit(stand.bones["hand_l"][1] - stand.bones["hand_l"][0])
    claws = [limb([grip + stand.size * (0.045 * low + (0, 0, z)), grip + stand.size * (0.095 * low + (-0.012, 0, 1.3 * z)), grip + stand.size * (0.140 * low + (-0.040, 0, 1.4 * z))], stand.metres(0.019, 0.014, 0.003), "hand_l", HORN) for z in (-0.042, 0.0, 0.040)]
    return Sculpted([*both(*arm), *hands.forms, *claws], hands.marks)


def legs(stand: Stand) -> Sculpted:
    """A goat's: a great thigh, a hock that juts behind, a thin shank and a black cloven hoof, all in tufts of singed fur."""
    thigh = lambda share, out=0.0, up=0.0, ahead=0.0: stand.between("thigh_l", "calf_l", share, out, up, ahead)
    shin = lambda share, out=0.0, up=0.0, ahead=0.0: stand.between("calf_l", "foot_l", share, out, up, ahead)
    toe = (stand.at("ball_l", 0, 0, 0.02) * (1, 0, 1)) + (0, 0.020, 0)
    tuft = lambda start, tip, wide, bone: limb([start, 0.45 * start + 0.55 * tip + (0, 0.012, 0), tip], stand.metres(wide, 0.62 * wide, 0.004), bone, FUR_DARK, melt=0.004)
    forms = [
        limb([thigh(0.0, 0, 0.03), thigh(0.45), thigh(1.0)], stand.metres(0.122, 0.112, 0.074), "thigh_l", FUR, melt=0.03),
        limb([shin(0.0), shin(0.45), shin(1.0)], stand.metres(0.078, 0.060, 0.044), "calf_l", FUR, melt=0.02),
        limb([stand.at("foot_l"), stand.between("foot_l", "ball_l", 0.75)], stand.metres(0.046, 0.038), "foot_l", FUR_DARK, melt=0.01),
        limb([stand.between("foot_l", "ball_l", 0.72), toe], stand.metres(0.046, 0.070), ("foot_l", "ball_l"), HOOF),
        tuft(thigh(0.55, 0.045, 0, -0.075), thigh(0.95, 0.060, 0, -0.160), 0.050, "thigh_l"),
        tuft(thigh(0.62, 0.090, 0, 0.010), thigh(1.02, 0.130, 0, -0.010), 0.044, "thigh_l"),
        tuft(thigh(0.78, -0.010, 0, -0.070), thigh(1.18, 0.005, 0, -0.135), 0.044, "thigh_l"),
        tuft(shin(0.30, 0.020, 0, -0.045), shin(0.72, 0.030, 0, -0.105), 0.036, "calf_l"),
        tuft(shin(0.75, 0.0, 0, -0.030), shin(1.10, 0.0, 0, -0.100), 0.034, ("calf_l", "foot_l")),
    ]
    cleft = [line([toe + stand.size * np.array(at) for at in ((0, 0.05, 0.045), (0, 0.03, 0.080), (0, -0.02, 0.085))], 0.014 * stand.size, "ball_l", -3, (HOOF,))]
    strands = [line([thigh(low, out, 0, ahead), thigh(low + 0.26, 1.1 * out, 0, 1.08 * ahead)], 0.013 * stand.size, "thigh_l", tone, (FUR,)) for low, out, ahead, tone in ((0.10, 0.075, 0.085, -1), (0.22, 0.020, 0.112, -2), (0.34, 0.098, 0.048, -2), (0.48, 0.055, 0.090, -1), (0.30, -0.055, 0.090, 1), (0.60, 0.000, 0.090, -2), (0.16, 0.115, 0.0, 1), (0.55, 0.095, 0.0, -1))]
    return Sculpted(both(*forms), [*both_marks(*cleft, *strands), patches(0.09, 0.30, 5, on=(FUR,), tone=-1)])


def tail(stand: Stand) -> Sculpted:
    way_down = [stand.bones[name][0] for name in TAIL.names] + [stand.bones[TAIL.names[-1]][1]]
    way = unit(way_down[-1] - way_down[-2])
    barb = limb([way_down[-1] - 0.03 * way, way_down[-1] + 0.03 * way, way_down[-1] + 0.15 * way], [(0.020, 0.020), (0.070, 0.022), (0.004, 0.004)], TAIL.names[-1], HORN)
    rings = [Mark(limb([a + (b - a) * share, a + (b - a) * (share + 0.05)], [0.08, 0.08], bone, INSIDE), (CHAR,), tone=-2) for bone, a, b in zip(TAIL.names, way_down, way_down[1:]) for share in (0.2, 0.7)]
    return Sculpted([limb(way_down, np.linspace(0.056, 0.022, len(way_down)).tolist(), tuple(TAIL.names), CHAR), barb], rings)


def loincloth(stand: Stand) -> Sculpted:
    """A torn flap before and one behind, and a man's skull for a buckle."""
    top, low = stand.at("pelvis", 0, 0.07)[1], stand.between("thigh_l", "calf_l", 1.05)[1]
    cloth = bell(stand, [(top, *stand.metres(0.175, 0.140), 0.0), (stand.at("pelvis", 0, -0.08)[1], *stand.metres(0.205, 0.185), 0.0), (low, *stand.metres(0.225, 0.240), 0.0)], CLOTH)
    folds = Folds(11, 0.013 * stand.size, top - 0.05, low, seed=1.3)
    flap = within(folds.on(cloth), torn(low, 0.17 * stand.size, 21, seed=4), lambda points: np.abs(points[:, 0]) - stand.size * (0.125 - 0.25 * np.maximum(low + 0.16 - points[:, 1], 0)), lambda points: 0.02 - np.abs(points[:, 2]))
    hem = slab((0, low, 0), stand.metres(0.4, 0.060, 0.5), "pelvis", FILTH)
    blood = ball(stand.at("pelvis", -0.03, -0.16, 0.22), stand.metres(0.060, 0.150, 0.14), "pelvis", BLOOD)
    belt = hoop(stand.at("pelvis", 0, 0.055), (0, 1, 0), stand.metres(0.185, 0.150), 0.05 * stand.size, 0.062 * stand.size, "pelvis", STRAP)
    head = stand.at("pelvis", 0.0, 0.045, 0.190)
    buckle = [ball(head, stand.metres(0.078, 0.080, 0.060), "pelvis", BONE), ball(head - (0, 0.070 * stand.size, 0), stand.metres(0.046, 0.040, 0.046), "pelvis", BONE)]
    holes = [*both(ball(head + stand.size * np.array([0.034, 0.004, 0.05]), stand.metres(0.024, 0.026, 0.05), "pelvis", INSIDE)), slab(head - stand.size * np.array([0, 0.062, 0]), stand.metres(0.06, 0.010, 0.1), "pelvis", INSIDE)]
    return Sculpted([flap, belt, *buckle], [*folds.marks(CLOTH), *(Mark(form, (CLOTH,)) for form in (hem, blood)), patches(0.05, 0.25, 8, on=(CLOTH,), tone=-1), *(Mark(form, (BONE,), FRONT) for form in holes)])


def cracks(stand: Stand) -> list[Mark]:
    """Where the fire in it shows: a few that fork, white hot in the middle, and wide enough to be seen from across a battlefield."""

    def crack(spots: list, bones: str, wide: float = 0.030) -> list[Mark]:
        steps = np.linspace(1.0, 0.45, len(spots))
        return [Mark(limb(spots, (share * wide / 2 * stand.size * steps).tolist(), bones, paint, rounds=0), (CHAR, RAW, EMBER)) for share, paint in ((1.0, EMBER), (0.40, FLAME))]

    chest = lambda *spots: [stand.at("spine_03", x, y, 0.13) for x, y in spots]
    front = [chest((-0.175, 0.205), (-0.105, 0.145), (-0.120, 0.080), (-0.055, 0.020), (-0.060, -0.050)), chest((-0.105, 0.145), (-0.040, 0.165), (-0.020, 0.215)), chest((0.050, 0.215), (0.095, 0.150), (0.060, 0.085), (0.130, 0.030)), chest((0.060, 0.085), (0.015, 0.045))]
    behind = [chest((-0.150, 0.190), (-0.080, 0.120), (-0.115, 0.050), (-0.060, -0.010)), chest((-0.080, 0.120), (-0.035, 0.160)), chest((0.140, 0.160), (0.085, 0.085), (0.120, 0.010), (0.070, -0.050)), chest((0.085, 0.085), (0.040, 0.060))]
    on_arm = lambda start, end, *spots: [stand.between(start, end, share, out, 0, ahead) for share, out, ahead in spots]
    arm = [
        on_arm("upperarm_l", "lowerarm_l", (0.25, 0.085, 0.020), (0.48, 0.060, 0.065), (0.66, 0.066, 0.020), (0.92, 0.045, 0.030)),
        on_arm("upperarm_l", "lowerarm_l", (0.48, 0.060, 0.065), (0.62, 0.010, 0.075)),
        on_arm("lowerarm_l", "hand_l", (0.10, 0.030, 0.050), (0.35, 0.062, 0.015), (0.55, 0.045, 0.040), (0.80, 0.036, 0.0)),
    ]
    marks = [Mark(through(mark).form, mark.on, way) for ways, way in ((front, FRONT), (behind, BACK)) for spots in ways for mark in crack(spots, "spine_03")]
    return [*marks, *both_marks(*(mark for spots in arm for mark in crack(spots, "upperarm_l", 0.026)))]


def head(stand: Stand) -> Sculpted:
    """A wide mouth of teeth under burning eyes, and horns as long as the head is high, the right one broken off."""
    horn, rings = ridged([(0.062, 0.200, -0.010), (0.165, 0.265, -0.035), (0.265, 0.370, -0.010), (0.270, 0.510, 0.050)], [0.050, 0.048, 0.036, 0.006], 11)
    stump, stump_rings = ridged([(-0.062, 0.200, -0.010), (-0.145, 0.260, -0.035), (-0.190, 0.325, -0.025)], [0.047, 0.044, 0.036], 5)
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
        *on_head(stand, [*rings, *stump_rings, *both_marks(
            line([(0.020, 0.112, 0.176), (0.030, 0.098, 0.186)], 0.016, HEAD, -4),
            line([(0.018, 0.148, 0.140), (0.030, 0.118, 0.150), (0.062, 0.092, 0.128)], 0.009, HEAD, -2, (CHAR,)),
            line([(0.030, 0.205, 0.105), (0.080, 0.222, 0.075)], 0.009, HEAD, -2, (CHAR,)),
        )]),
        *(Mark(form, (CHAR,)) for form in set_on(stand, [limb([(-0.020, 0.250, 0.020), (-0.050, 0.205, 0.085), (-0.012, 0.185, 0.115)], [0.012, 0.013, 0.008], HEAD, EMBER, rounds=0), limb([(0.095, 0.110, 0.060), (0.088, 0.070, 0.085), (0.092, 0.045, 0.060), (0.085, 0.0, 0.050)], [0.012, 0.012, 0.010, 0.006], HEAD, EMBER, rounds=0)])),
    ]
    return Sculpted(set_on(stand, clay), marks, Face((0.052, 0.126, 0.124), (0.040, 0.026), "#ffd24a"))


def shapes(stand: Stand) -> Sculpted:
    collar = hoop(stand.at("neck_01", 0, 0.045, 0.01), (0, 1, 0.35), stand.metres(0.124, 0.114), 0.032 * stand.size, 0.060 * stand.size, "neck_01", RUSTED)
    chain = beads([stand.at("spine_03", 0.0, 0.195 - 0.052 * step, 0.158 + 0.002 * step) for step in range(5)], 0.026 * stand.size, "spine_03")
    skull = head(stand)
    parts = [trunk(stand), arms(stand), legs(stand), tail(stand), Sculpted([collar, *chain], [patches(0.05, 0.35, 3, on=(RUSTED,), tone=-2), *cracks(stand)]), loincloth(stand), skull]
    return Sculpted([form for part in parts for form in part.forms], [mark for part in parts for mark in part.marks], skull.face)


PIXELS = Pixels(shapes, COLOURS)
