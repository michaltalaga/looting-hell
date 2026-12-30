"""The dead, for pixel art: bare bones held together by old blood, a skull with loose teeth, and what they alone wear."""
from collections.abc import Iterable

import numpy as np
from bare import fist, toward
from by_hand import Folds, hollow, line, patches, torn
from draped import bell, within
from draped import torn as holed
from forms import Form, ball, both, facing, hoop, limb, slab, unit
from heads import HEAD, both_marks, on_head, set_on
from paints import BLOOD, BONE, CLOTH, FILTH, INSIDE, IRON, OLD_BONE, RUST, RUSTED, STRAP
from stand import Face, Mark, Sculpted, Stand

BONES = (BONE, OLD_BONE)
SPINE = ("pelvis", "spine_01", "spine_02", "spine_03")
RIBS = ((0.222, 0.092, 0.072, 0.35), (0.206, 0.114, 0.090, 0.70), (0.180, 0.132, 0.102, 0.90), (0.143, 0.148, 0.111, 1), (0.103, 0.160, 0.117, 1), (0.063, 0.165, 0.118, 1), (0.023, 0.160, 0.113, 1), (-0.016, 0.148, 0.101, 1))
"""Each pair of ribs: how high over the chest's joint it leaves the spine, how wide it is, and how deep, in metres, and how far it falls on its way forward, beside the longest."""
NAILS = ((-66, 0.62), (66, 0.55), (118, 0.80), (-128, 0.75), (-24, 0.95), (30, 1.05), (170, 0.90))
"""The nails in his skull: how far round from the front, in degrees, and how steeply each goes up, in radians."""


def bones(stand: Stand) -> Sculpted:
    """A whole skeleton but for its skull; what it wears lies over it, thicker than any bone."""
    hand = fist(stand, BONE, 0.72)
    chest, below, legs = ribcage(stand), hips(stand), limbs(stand)
    parts = (chest, below, legs, hand)
    return Sculpted([form for part in parts for form in part.forms], [mark for part in parts for mark in part.marks])


def ribcage(stand: Stand) -> Sculpted:
    """Ribs over a dark core, which leaves no holes between them for the cut to close, with collarbones, a breastbone and shoulder blades."""
    size = stand.size
    core = ball(stand.at("spine_03", 0, 0.080, 0.004), stand.metres(0.134, 0.138, 0.092), "spine_03", INSIDE)

    def rib(high: float, wide: float, deep: float, falling: float) -> Form:
        """From the spine round the side, falling as it goes, and up again a little to the breastbone."""
        turns = np.radians((168, 130, 90, 50, 22))
        falls = (0.0, -0.018, -0.052, -0.074, -0.062)
        return limb([stand.at("spine_03", wide * np.sin(turn), high + falling * fall, 0.004 + deep * np.cos(turn)) for turn, fall in zip(turns, falls)], stand.metres(0.0115, 0.0125, 0.0130, 0.0125, 0.0120), "spine_03", BONE)

    cage = both(*(rib(*each) for each in RIBS))
    breastbone = limb([stand.at("spine_03", 0, 0.198, 0.084), stand.at("spine_03", 0, 0.090, 0.124), stand.at("spine_03", 0, 0.020, 0.122)], [stand.metres(0.030, 0.012), stand.metres(0.022, 0.011), stand.metres(0.012, 0.008)], "spine_03", BONE)
    collar = both(
        limb([stand.at("spine_03", 0.016, 0.205, 0.078), stand.at("spine_03", 0.080, 0.232, 0.060), stand.at("upperarm_l", 0, 0.030, 0.006)], stand.metres(0.015, 0.013, 0.017), ("spine_03", "clavicle_l"), BONE),
        slab(stand.at("spine_03", 0.092, 0.130, -0.104), stand.metres(0.044, 0.062, 0.008), ("spine_03", "clavicle_l"), OLD_BONE, turn=facing((-0.18, 1, 0.12), (0.35, 0, -1)), rounding=0.008),
    )
    marks = [Mark(patches(0.040, 0.45, 41).form, (BONE,), tone=-1), *dried(ball(stand.at("spine_03", x, y, z), size * stand.size, "spine_03", BLOOD) for x, y, z, size in ((-0.062, 0.150, 0.09, 0.034), (0.110, 0.030, 0.08, 0.030)))]
    return Sculpted([core, *spine(stand), *cage, breastbone, *collar], [*marks, line([stand.at("spine_03", 0, 0.140, 0.13), stand.at("spine_03", 0, 0.110, 0.14)], 0.05 * size, "spine_03", -1, (OLD_BONE,))])


def spine(stand: Stand) -> list[Form]:
    """Joint upon joint from the hips to the skull, a spur behind each."""
    way = [stand.at("pelvis", 0, 0.030, -0.020), stand.at("spine_01", 0, 0.040, -0.010), stand.at("spine_02", 0, 0.020, -0.006), stand.at("spine_03", 0, 0.040, -0.050), stand.at("spine_03", 0, 0.230, -0.050), stand.at("neck_01", 0, 0.030, -0.022), stand.at("head", 0, 0.050, -0.020)]
    heights = np.array([place[1] for place in way])
    core = limb(way, stand.metres(0.022, 0.022, 0.021, 0.022, 0.020, 0.018, 0.018), (*SPINE, "neck_01", "head"), OLD_BONE)
    knobs = []
    for high in np.arange(heights[0] + 0.006, heights[-1] - 0.012, 0.040 * stand.size):
        at = np.array([0, high, np.interp(high, heights, [place[2] for place in way])])
        knobs.append(ball(at, stand.metres(0.034, 0.0135, 0.031), (*SPINE, "neck_01", "head"), BONE))
        knobs.append(limb([at - (0, 0, 0.022 * stand.size), at - (0, 0.012 * stand.size, 0.050 * stand.size)], stand.metres(0.0110, 0.0060), (*SPINE, "neck_01", "head"), BONE))
    return [core, *knobs]


def hips(stand: Stand) -> Sculpted:
    """Two wings of bone that open forward, the tail of the spine between them, joined low in front."""
    wing = limb([stand.at("pelvis", 0.030, 0.030, -0.062), stand.at("pelvis", 0.098, 0.070, -0.040), stand.at("pelvis", 0.132, 0.062, 0.020), stand.at("pelvis", 0.116, 0.022, 0.062)], [stand.metres(0.040, 0.012), stand.metres(0.046, 0.012), stand.metres(0.040, 0.012), stand.metres(0.018, 0.012)], "pelvis", BONE, wide=(0.35, -0.9, 0))
    ring = limb([stand.at("pelvis", 0.108, 0.020, 0.040), stand.at("pelvis", 0.084, -0.040, 0.030), stand.at("pelvis", 0.030, -0.052, 0.068), stand.at("pelvis", 0.0, -0.048, 0.074)], stand.metres(0.021, 0.026, 0.017, 0.018), "pelvis", BONE, melt=0.01)
    seat = limb([stand.at("pelvis", 0.080, -0.030, 0.020), stand.at("pelvis", 0.058, -0.094, 0.006), stand.at("pelvis", 0.030, -0.060, 0.052)], stand.metres(0.021, 0.018, 0.014), "pelvis", OLD_BONE, melt=0.01)
    tail = limb([stand.at("pelvis", 0, 0.050, -0.040), stand.at("pelvis", 0, -0.010, -0.066), stand.at("pelvis", 0, -0.062, -0.040)], [stand.metres(0.042, 0.022), stand.metres(0.034, 0.018), stand.metres(0.010, 0.010)], "pelvis", OLD_BONE)
    marks = dried(ball(stand.at("pelvis", x, y, z), size * stand.size, "pelvis", BLOOD) for x, y, z, size in ((0.096, -0.020, 0.03, 0.038), (-0.100, -0.010, 0.02, 0.042), (0.000, -0.050, 0.07, 0.020)))
    return Sculpted([tail, *both(wing, ring, seat)], marks)


def dried(spots: Iterable[Form]) -> list[Mark]:
    """Old blood that sticks to bones, gone brown."""
    return [mark for spot in spots for mark in (Mark(spot, BONES), Mark(spot, (BLOOD,), tone=-3))]


def shaft(stand: Stand, start: str, end: str, thin: float, knob: float, bones: str, paint: str, aside: float = 0.0) -> Form:
    """A long bone from one joint to the next, thin between its knobs, set to a side if it is one of two."""
    at = lambda share, x: stand.between(start, end, share, x, 0, -0.35 * x)
    return limb([at(0.0, 0.4 * aside), at(0.14, 0.9 * aside), at(0.5, 1.2 * aside), at(0.86, 0.9 * aside), at(1.0, 0.4 * aside)], stand.metres(knob, 1.15 * thin, thin, 1.10 * thin, knob), bones, paint)


def limbs(stand: Stand) -> Sculpted:
    """Arms and legs: a bone above and two below, caked with blood at every joint, and feet with their long bones apart."""
    axes, ankle, toe = toward(stand), stand.at("foot_l"), stand.at("ball_l")
    ground = stand.at("foot_l", 0, -0.062, 0)[1]
    down = lambda side, far, up: np.array([toe[0], ground, toe[2]]) + stand.size * (side * axes[:, 0] + far * axes[:, 2] + np.array([0, up, 0]))
    rays = [limb([ankle + stand.size * (0.35 * side * axes[:, 0] + np.array([0, -0.022, 0])), down(0.8 * side, -0.030, 0.026), down(side, 0.030, 0.015), down(1.08 * side, far, 0.011)], stand.metres(0.022, 0.0130, 0.0120, 0.0095), ("foot_l", "ball_l"), BONE) for side, far in ((-0.036, 0.090), (-0.013, 0.092), (0.010, 0.082), (0.032, 0.066))]
    arm = [
        shaft(stand, "upperarm_l", "lowerarm_l", 0.0180, 0.030, "upperarm_l", BONE),
        shaft(stand, "lowerarm_l", "hand_l", 0.0130, 0.022, "lowerarm_l", BONE, 0.014),
        shaft(stand, "lowerarm_l", "hand_l", 0.0120, 0.020, "lowerarm_l", OLD_BONE, -0.014),
        ball(stand.at("upperarm_l", 0.004, 0.004, 0), 0.036 * stand.size, ("clavicle_l", "upperarm_l"), OLD_BONE),
    ]
    leg = [
        limb([stand.at("pelvis", 0.092, -0.010, 0.020), stand.at("thigh_l", 0.034, 0.000, 0.0), stand.between("thigh_l", "calf_l", 0.14, 0.012)], stand.metres(0.030, 0.026, 0.024), "thigh_l", OLD_BONE),
        shaft(stand, "thigh_l", "calf_l", 0.0215, 0.032, "thigh_l", BONE),
        ball(stand.at("calf_l", 0, 0.004, 0.034), stand.metres(0.024, 0.026, 0.015), ("thigh_l", "calf_l"), BONE),
        shaft(stand, "calf_l", "foot_l", 0.0185, 0.031, "calf_l", BONE),
        shaft(stand, "calf_l", "foot_l", 0.0110, 0.017, "calf_l", OLD_BONE, 0.026),
        ball(stand.at("foot_l", 0, -0.040, -0.034), stand.metres(0.022, 0.024, 0.032), "foot_l", OLD_BONE),
        *rays,
    ]
    caked = both(
        ball(stand.at("lowerarm_l"), 0.046 * stand.size, ("upperarm_l", "lowerarm_l"), BLOOD), ball(stand.between("lowerarm_l", "hand_l", 0.98), 0.034 * stand.size, "lowerarm_l", BLOOD),
        ball(stand.at("calf_l", 0, -0.008, 0), 0.050 * stand.size, ("thigh_l", "calf_l"), BLOOD), ball(stand.at("foot_l", 0, 0.004, 0), 0.046 * stand.size, "foot_l", BLOOD), ball(stand.at("upperarm_l"), 0.046 * stand.size, "upperarm_l", BLOOD),
    )
    # Not all round and not evenly: what is left of it lies in blotches.
    blotched = [within(form, patches(0.034, 0.62, 5).form.distance) for form in caked]
    return Sculpted(both(*arm, *leg), [*dried(blotched), Mark(patches(0.045, 0.38, 9).form, (BONE,), tone=-1)])


def skull(stand: Stand) -> Sculpted:
    """A bare skull: a brow over black sockets, cheekbones, a hole for a nose, and a jaw hanging a little, its teeth gapped."""
    clay = [
        ball((0, 0.164, -0.024), (0.104, 0.106, 0.128), HEAD, BONE),
        ball((0, 0.112, 0.052), (0.070, 0.056, 0.056), HEAD, BONE, melt=0.03),
        limb([(-0.076, 0.142, 0.078), (-0.040, 0.146, 0.104), (0, 0.138, 0.108), (0.040, 0.146, 0.104), (0.076, 0.142, 0.078)], [0.014, 0.015, 0.012, 0.015, 0.014], HEAD, BONE, melt=0.018),
        limb([(0, 0.100, 0.096), (0, 0.058, 0.104), (0, 0.030, 0.098)], [(0.034, 0.018), (0.040, 0.020), (0.036, 0.016)], HEAD, BONE, melt=0.018),
        *both(limb([(0.040, 0.084, 0.096), (0.076, 0.086, 0.068), (0.098, 0.096, 0.010)], [0.017, 0.016, 0.010], HEAD, BONE, melt=0.012)),
        limb([(-0.062, 0.050, 0.024), (-0.038, 0.040, 0.082), (0, 0.037, 0.100), (0.038, 0.040, 0.082), (0.062, 0.050, 0.024)], [0.016, 0.016, 0.017, 0.016, 0.016], HEAD, BONE, melt=0.012),
        limb([(-0.080, 0.070, 0.000), (-0.068, 0.006, 0.022), (-0.034, -0.026, 0.082), (0, -0.030, 0.097), (0.034, -0.026, 0.082), (0.068, 0.006, 0.022), (0.080, 0.070, 0.000)], [(0.015, 0.015), (0.018, 0.022), (0.017, 0.020), (0.018, 0.019), (0.017, 0.020), (0.018, 0.022), (0.015, 0.015)], HEAD, BONE),
        *both(ball((0.077, 0.044, 0.014), (0.012, 0.040, 0.028), HEAD, BONE, melt=0.010)),
        ball((0, 0.018, 0.040), (0.052, 0.040, 0.044), HEAD, INSIDE),
        ball((0, 0.040, -0.040), (0.058, 0.050, 0.060), HEAD, INSIDE),
    ]
    teeth = lambda up, high, missing: [slab((x, up, 0.106 - 7.5 * x * x), (0.0062, high, 0.0085), HEAD, BONE, rounding=0.003) for number, x in enumerate(np.linspace(-0.034, 0.034, 6)) if number not in missing]
    clay += [*teeth(0.016, 0.0125, (4,)), *teeth(-0.011, 0.0095, (1,))]
    marks = [
        patches(0.055, 0.42, 33, OLD_BONE, (BONE,)),
        *both_marks(Mark(ball((0.042, 0.112, 0.112), (0.029, 0.026, 0.060), HEAD, INSIDE), BONES), Mark(ball((0.092, 0.120, 0.044), (0.020, 0.034, 0.030), HEAD, INSIDE), BONES, tone=-1), line([(0.084, 0.200, 0.045), (0.100, 0.160, 0.030), (0.100, 0.130, 0.010)], 0.006, HEAD, -1, BONES)),
        *both_marks(Mark(limb([(0.002, 0.092, 0.125), (0.010, 0.066, 0.125)], [(0.040, 0.0055), (0.040, 0.0085)], HEAD, INSIDE, wide=(0, 0, 1)), BONES)),
        line([(-0.044, 0.262, 0.060), (-0.030, 0.236, 0.085), (-0.036, 0.214, 0.092), (-0.022, 0.190, 0.100)], 0.0060, HEAD, -4, BONES),
    ]
    return Sculpted(set_on(stand, clay), on_head(stand, marks), Face((0.042, 0.112, 0.100), (0.020, 0.018), "#160a08"))


def nailed_skull(stand: Stand) -> Sculpted:
    """A skull with rusty nails driven in all round it and dried blood under each, its eyes burning."""
    nails, runs = [], []
    for turn, steep in NAILS:
        way = np.array([np.sin(np.radians(turn)) * np.cos(steep), np.sin(steep), np.cos(np.radians(turn)) * np.cos(steep)])
        root = np.array([0, 0.164, -0.024]) + way * (0.098, 0.100, 0.120)
        end = root + way * 0.062
        nails += [limb([root, end], [0.0095, 0.0095], HEAD, RUSTED), slab(end, (0.020, 0.006, 0.020), HEAD, RUSTED, turn=facing(way), rounding=0.003)]
        low = np.array([np.sin(np.radians(turn)) * 0.112, root[1] - 0.075, np.cos(np.radians(turn)) * 0.130 - 0.024])
        runs += [ball(root + way * 0.004, 0.022, HEAD, BLOOD), limb([root, low], [0.013, 0.006], HEAD, BLOOD)]
    plain = skull(stand)
    return Sculpted([*plain.forms, *set_on(stand, nails)], [*plain.marks, *on_head(stand, dried(runs))], Face((0.042, 0.112, 0.100), (0.026, 0.024), "#ff8a2a"))


def rags(stand: Stand) -> Sculpted:
    """What is left of a skirt tied round the hips: long before and behind, torn to strips, open over the right leg, stiff with blood."""
    size, hem = stand.size, stand.between("calf_l", "foot_l", 0.30)[1]
    rings = [(stand.at("spine_01", 0, 0.000)[1], *stand.metres(0.142, 0.112), 0.0), (stand.at("pelvis", 0, 0.000)[1], *stand.metres(0.160, 0.130), 0.0), (stand.at("thigh_l", 0, -0.10)[1], *stand.metres(0.186, 0.164), 0.0), (hem, *stand.metres(0.214, 0.206), 0.0)]
    folds = Folds(11, 0.018 * size, rings[1][0], stand.at("calf_l")[1], seed=1.3)
    outside, room = hollow(stand, rings, 0.030 * size, stand.at("thigh_l", 0, -0.02)[1])
    rent = lambda x, z, wide, tall: ball((size * x, hem, size * z), stand.metres(wide, tall, 0.20), "pelvis", CLOTH)
    cloth = holed(within(folds.on(bell(stand, rings, CLOTH)), torn(hem, 0.26 * size, 13, seed=6), outside), rent(-0.17, 0.15, 0.085, 0.50), rent(0.20, 0.0, 0.050, 0.40), rent(0.060, 0.20, 0.022, 0.26), rent(0.020, -0.20, 0.030, 0.30))
    cord = hoop(stand.at("spine_01", 0, -0.020), (0.05, 1, 0), stand.metres(0.150, 0.120), 0.020 * size, 0.026 * size, "pelvis", STRAP)
    knot = [limb([stand.at("spine_01", 0.060, -0.020, 0.112), stand.at("pelvis", 0.075 + x, low, 0.140)], stand.metres(0.0115, 0.0070), "pelvis", STRAP) for x, low in ((0.0, -0.06), (0.026, -0.03))]
    soaked = [ball(stand.at("pelvis", x, y, 0.16), stand.metres(wide, tall, 0.12), "pelvis", BLOOD) for x, y, wide, tall in ((0.020, -0.05, 0.060, 0.085), (0.006, -0.21, 0.022, 0.150), (0.052, -0.17, 0.020, 0.120), (0.096, -0.36, 0.018, 0.110))]
    marks = [patches(0.090, 0.40, 15, FILTH, (CLOTH,)), *(Mark(form, (CLOTH, FILTH)) for form in soaked), *folds.marks(CLOTH, FILTH, BLOOD), Mark(room.but(distance=lambda points: room.distance(points) - 0.006), (CLOTH, FILTH, BLOOD))]
    return Sculpted([cloth, cord, *knot], marks)


def collar(stand: Stand) -> Sculpted:
    """A rusted iron collar bolted shut, a few links of its chain left down the breast."""
    size, middle = stand.size, stand.at("neck_01", 0, 0.012, -0.018)
    band = hoop(middle, (0, 1, 0.30), stand.metres(0.066, 0.068), 0.020 * size, 0.040 * size, "neck_01", RUSTED)
    bolts = [ball(middle + size * np.array([0.074 * np.sin(turn), -0.020 * np.cos(turn), 0.076 * np.cos(turn)]), 0.0105 * size, "neck_01", IRON) for turn in np.radians((-70, -30, 30, 70))]
    start, links = stand.at("spine_03", 0.010, 0.212, 0.108), []
    for link in range(6):
        flat = stand.metres(0.0165, 0.0230, 0.0085) if link % 2 else stand.metres(0.0085, 0.0230, 0.0165)
        links.append(ball(start + size * np.array([0.006 * link, -0.034 * link, 0.0075 * link]), flat, "spine_03", RUSTED))
    holes = [Mark(ball(link.low * 0.5 + link.high * 0.5, stand.metres(0.0065, 0.0115, 0.030), "spine_03", INSIDE), (RUSTED,)) for link in links[1::2]]
    return Sculpted([band, *bolts, *links], [patches(0.035, 0.40, 3, RUST, (RUSTED,)), *holes])


def iron_rings(stand: Stand) -> Sculpted:
    """A ring of iron forged round the neck and two round each forearm, too wide to be ornament."""
    size, middle = stand.size, stand.at("neck_01", 0, 0.004, -0.010)
    neck = hoop(middle, (0, 1, 0.30), stand.metres(0.098, 0.102), 0.044 * size, 0.056 * size, "neck_01", IRON)
    arms = []
    for side in ("l", "r"):
        elbow, wrist = stand.between(f"lowerarm_{side}", f"hand_{side}", 0.0), stand.between(f"lowerarm_{side}", f"hand_{side}", 1.0)
        along = wrist - elbow
        for part in (0.62, 0.80):
            arms.append(hoop(elbow + along * part, unit(along), stand.metres(0.060, 0.060), 0.030 * size, 0.050 * size, f"lowerarm_{side}", IRON))
    return Sculpted([neck, *arms], [patches(0.035, 0.40, 3, RUST, (IRON,))])


def nailed_heart(stand: Stand) -> Sculpted:
    """A raw heart hung between the ribs, its veins cut short, a long nail through it."""
    heart = [ball(stand.at("spine_03", 0.040, 0.062, 0.112), stand.metres(0.046, 0.048, 0.036), "spine_03", BLOOD), limb([stand.at("spine_03", 0.044, 0.056, 0.116), stand.at("spine_03", 0.020, -0.002, 0.124)], stand.metres(0.038, 0.014), "spine_03", BLOOD, melt=0.02)]
    veins = [limb([stand.at("spine_03", x, 0.090, 0.112), stand.at("spine_03", x + lean, 0.134, 0.116)], stand.metres(0.0145, 0.0130), "spine_03", BLOOD) for x, lean in ((0.024, -0.010), (0.056, 0.012))]
    way = unit((0.45, 0.35, 0.95))
    entry = stand.at("spine_03", 0.040, 0.058, 0.120)
    nail = [limb([entry, entry + way * 0.110 * stand.size], stand.metres(0.0095, 0.0095), "spine_03", RUSTED), slab(entry + way * 0.112 * stand.size, stand.metres(0.022, 0.006, 0.022), "spine_03", RUSTED, turn=facing(way), rounding=0.003)]
    threads = [line([stand.at("spine_03", x, 0.100, 0.15), stand.at("spine_03", x + 0.012, 0.050, 0.16), stand.at("spine_03", x + 0.002, 0.012, 0.16)], 0.007 * stand.size, "spine_03", tone, (BLOOD,)) for x, tone in ((0.022, -2), (0.046, 2))]
    return Sculpted([*heart, *veins, *nail], threads)
