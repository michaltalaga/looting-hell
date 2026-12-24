"""Bare bones for pixel art, and what the dead alone wear: ribs wide over the dark, a crown of nails, a bloody rag."""
import numpy as np
from draped import bell, torn, within
from forms import Form, ball, both, facing, hoop, limb, slab
from heads import HEAD, set_on, skull
from paints import BLOOD, BONE, CLOTH, FILTH, INSIDE, IRON, OLD_BONE, RUST, RUSTED
from stand import Face, Mark, Sculpted, Stand

NAILS = ((-72, 0.20), (72, 0.20), (132, 0.16), (-132, 0.16), (-8, 0.02))
"""The nails in his skull: how far round from the front, in degrees, and how far each leans out; none stands before his face, or the crown reads as a hat."""
SPINE = ("pelvis", "spine_01", "spine_02", "spine_03")


def bones(stand: Stand) -> Sculpted:
    """A whole skeleton but for its skull; what it wears lies over it, thicker than any bone."""
    chest = trunk(stand)
    return Sculpted([*chest.forms, *limbs(stand)], chest.marks)


def trunk(stand: Stand) -> Sculpted:
    """A solid chest with dark painted between the ribs: ribs made as hoops leave tunnels that no cut can close."""
    clay = [
        ball(stand.at("spine_03", 0, 0.070, 0.0), stand.metres(0.168, 0.180, 0.128), "spine_03", BONE),
        limb([stand.at("pelvis", 0, 0.02, -0.01), stand.at("spine_02", 0, 0, 0), stand.at("spine_03", 0, 0.02, -0.01)], stand.metres(0.058, 0.052, 0.060), SPINE, OLD_BONE),
        limb([stand.at("spine_03", 0, 0.24, -0.02), stand.at("head", 0, 0.02, 0)], stand.metres(0.052, 0.048), ("spine_03", "neck_01", "head"), OLD_BONE),
        ball(stand.at("pelvis", 0, 0.01, 0), stand.metres(0.150, 0.085, 0.095), "pelvis", OLD_BONE),
        *both(limb([stand.at("spine_03", 0.0, 0.215, 0.05), stand.at("upperarm_l", 0, 0.01, 0)], stand.metres(0.036, 0.044), ("spine_03", "clavicle_l"), BONE)),
    ]
    beside = lambda points: 0.024 * stand.size - np.abs(points[:, 0])
    gap = lambda high: within(slab(stand.at("spine_03", 0, high, 0), stand.metres(0.4, 0.021, 0.4), "spine_03", INSIDE, turn=facing((0, -0.30, 1), (0, 1, 0))[:, [0, 2, 1]]), beside)
    under = ball(stand.at("spine_03", 0, -0.115, 0.100), stand.metres(0.100, 0.075, 0.12), "spine_03", INSIDE)
    broken = ball(stand.at("spine_03", -0.115, 0.000, 0.110), stand.metres(0.055, 0.050, 0.08), "spine_03", INSIDE)
    knobs = [slab(stand.between("spine_01", "spine_02", share), stand.metres(0.1, 0.012, 0.1), "spine_01", INSIDE) for share in (0.35, 1.0)]
    return Sculpted(clay, [*(Mark(form, (BONE,)) for form in (*map(gap, (0.150, 0.062, -0.026)), under, broken)), *(Mark(form, (OLD_BONE,)) for form in knobs)])


def limbs(stand: Stand) -> list[Form]:
    grip = stand.bones["socket_hand_l"][0]
    arm = [
        limb([stand.at("upperarm_l"), stand.between("upperarm_l", "lowerarm_l", 0.5), stand.at("lowerarm_l")], stand.metres(0.052, 0.036, 0.046), "upperarm_l", OLD_BONE),
        ball(stand.at("lowerarm_l"), 0.056 * stand.size, ("upperarm_l", "lowerarm_l"), BONE),
        limb([stand.at("lowerarm_l"), stand.between("lowerarm_l", "hand_l", 0.5), stand.at("hand_l")], stand.metres(0.044, 0.038, 0.044), "lowerarm_l", BONE),
        ball(0.7 * grip + 0.3 * stand.at("hand_l"), 0.062 * stand.size, "hand_l", BONE),
    ]
    leg = [
        limb([stand.at("thigh_l", 0, 0.02), stand.between("thigh_l", "calf_l", 0.5), stand.at("calf_l")], stand.metres(0.060, 0.042, 0.052), "thigh_l", OLD_BONE),
        ball(stand.at("calf_l", 0, 0, 0.012), 0.064 * stand.size, ("thigh_l", "calf_l"), BONE),
        limb([stand.at("calf_l"), stand.between("calf_l", "foot_l", 0.4), stand.at("foot_l")], stand.metres(0.050, 0.044, 0.040), "calf_l", BONE),
        limb([stand.at("foot_l", 0, -0.02, -0.03), stand.at("ball_l", 0, 0.02, 0.06)], [stand.metres(0.046, 0.046), stand.metres(0.064, 0.034)], ("foot_l", "ball_l"), OLD_BONE),
    ]
    return both(*arm, *leg)


def rags(stand: Stand) -> Sculpted:
    """A rag round the hips, long before and behind, open over the right leg."""
    top, low = stand.at("spine_01", 0, 0.01)[1], stand.between("calf_l", "foot_l", 0.25)[1]
    cloth = bell(stand, [(top, *stand.metres(0.150, 0.120), 0.0), (stand.at("pelvis", 0, -0.04)[1], *stand.metres(0.190, 0.160), 0.0), (low, *stand.metres(0.235, 0.205), 0.0)], CLOTH)
    hole = lambda x, high, z, wide, tall: ball((stand.size * x, low + stand.size * high, stand.size * z), stand.metres(wide, tall, 0.25), "pelvis", CLOTH)
    tears = [hole(-0.20, 0.0, 0.16, 0.12, 0.42), hole(0.12, 0.0, 0.22, 0.050, 0.17), hole(0.24, 0.0, 0.0, 0.07, 0.30), hole(0.07, 0.0, -0.22, 0.055, 0.20), hole(-0.12, 0.0, -0.22, 0.06, 0.12)]
    blood = [ball(stand.at("pelvis", 0.03, -0.10, 0.20), stand.metres(0.07, 0.17, 0.12), "pelvis", BLOOD), ball(stand.at("pelvis", 0.10, -0.22, 0.20), stand.metres(0.035, 0.14, 0.12), "pelvis", BLOOD)]
    hem = slab((0, low, 0), stand.metres(0.5, 0.075, 0.5), "pelvis", FILTH)
    floor = slab((0, low, 0), stand.metres(0.6, 0.6, 0.6), "pelvis", INSIDE)
    cord = hoop(stand.at("spine_01", 0, -0.02), (0, 1, 0), stand.metres(0.160, 0.130), 0.045 * stand.size, 0.050 * stand.size, "pelvis", RUST)
    return Sculpted([torn(cloth, *tears), cord], [*(Mark(form, (CLOTH,)) for form in (hem, *blood)), Mark(floor, (CLOTH, FILTH), (0, -1, 0))])


def collar(stand: Stand) -> Sculpted:
    """An iron collar; its chain's links are too small to draw."""
    return Sculpted([hoop(stand.at("neck_01", 0, 0.035, 0.0), (0, 1, 0.25), stand.metres(0.098, 0.090), 0.045 * stand.size, 0.058 * stand.size, "neck_01", RUSTED)])


def nailed_heart(stand: Stand) -> Sculpted:
    """A raw heart bulging out between the ribs, a great nail through it."""
    heart = ball(stand.at("spine_03", 0.045, 0.045, 0.105), stand.metres(0.056, 0.064, 0.050), "spine_03", BLOOD)
    nail = limb([stand.at("spine_03", 0.045, 0.050, 0.12), stand.at("spine_03", 0.070, 0.090, 0.215)], stand.metres(0.018, 0.018), "spine_03", IRON)
    head = ball(stand.at("spine_03", 0.071, 0.092, 0.218), stand.metres(0.036, 0.036, 0.022), "spine_03", IRON)
    return Sculpted([heart, nail, head])


def nailed_skull(stand: Stand) -> Sculpted:
    """A skull with nails as thick as fingers driven in all round it, what ran down from each, and wider sockets."""
    nails, runs = [], []
    for turn, lean in NAILS:
        side, ahead = np.sin(np.radians(turn)), np.cos(np.radians(turn))
        at = lambda out, high: np.array((out * side, high, out * ahead - 0.015))
        root = 0.085 if lean > 0.1 else 0.020
        nails += [limb([at(root, 0.215), at(root + lean * 0.4, 0.315)], [0.018, 0.018], HEAD, IRON), ball(at(root + lean * 0.42, 0.318), (0.042, 0.022, 0.042), HEAD, IRON)]
        runs.append(limb([at(root, 0.260), at(0.120, 0.200), at(0.140, 0.150)], [0.026, 0.018, 0.012], HEAD, BLOOD))
    sockets = both(ball((0.053, 0.112, 0.120), (0.046, 0.045, 0.070), HEAD, INSIDE))
    plain = skull(stand)
    return Sculpted([*plain.forms, *set_on(stand, nails)], [*plain.marks, *(Mark(form, (BONE,)) for form in set_on(stand, [*runs, *sockets]))], Face((0.050, 0.112, 0.128), (0.034, 0.034), "#ff8a2a"))
