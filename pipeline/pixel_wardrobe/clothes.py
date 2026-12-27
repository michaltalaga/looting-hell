"""Bodies and what they wear, in shapes that read at a few dozen pixels: each larger than an art pixel by several times,
in one flat colour, and dark beside light. They are drawn as one with the body under them."""
from collections.abc import Callable

import numpy as np
from draped import Limit, Ring, ahead_of, bell, hanging, stripe, torn, within
from forms import Form, ball, both, facing, hoop, limb, slab, unit
from paint import rise
from paints import BLOOD, BOOT, BRASS, CLOAK, CLOTH, FILTH, HIDE, INSIDE, IRON, LEATHER, LEGWEAR, RAGS, SCARF, SKIN, STRAP, WRAPS
from stand import Mark, Sculpted, Stand
from weights import HANGS_FROM

TRUNK = ("pelvis", "spine_01", "spine_02", "spine_03")
APRON, DRESS, SKIRT, BREASTPLATE = "apron", "dress", "skirt", "breastplate"
"""Pieces that others lie over or under."""
APRON_THICK = 0.021
"""How far an apron lies off what is under it, in metres."""
FRONT, BACK = (0, 0, 1), (0, 0, -1)
NECK = ("spine_03", "neck_01", "head")
"""The bones a bare neck is on, and nothing else."""


def trunk(stand: Stand, paint: str, off: float = 0.0) -> list[Form]:
    """The chest and the belly, this far under what is worn over them."""
    fat, grow = stand.stout, lambda *radii: stand.metres(*(radius + off for radius in radii))
    return [
        ball(stand.at("spine_03", 0, 0.13, 0.005), grow(0.205 + 0.045 * fat, 0.20, 0.15 + 0.035 * fat), "spine_03", paint),
        ball(stand.at("spine_01", 0, 0.03, 0.03 + 0.045 * fat), grow(0.165 + 0.09 * fat, 0.21, 0.13 + 0.11 * fat), TRUNK, paint, melt=0.05),
    ]


def tunic(stand: Stand) -> Sculpted:
    """A loose tunic with its sleeves rolled up over the elbows."""
    sleeve = limb([stand.at("clavicle_l", 0.09, -0.04, -0.01), stand.at("upperarm_l", 0.0, -0.01), stand.between("upperarm_l", "lowerarm_l", 0.55), stand.between("upperarm_l", "lowerarm_l", 0.95)], stand.metres(0.09, 0.112, 0.105, 0.09), ("clavicle_l", "upperarm_l"), CLOTH, melt=0.04)
    roll = ball(stand.between("upperarm_l", "lowerarm_l", 0.98), stand.metres(0.102, 0.05, 0.102), "upperarm_l", CLOTH, turn=along(stand, "upperarm_l"))
    return Sculpted([*trunk(stand, CLOTH), bell(stand, tunic_rings(stand), CLOTH, melt=0.03), *both(sleeve, roll), *neck(stand), *forearms(stand)])


def tunic_rings(stand: Stand) -> list[Ring]:
    """A tunic's skirt from the waist to the middle of the thighs, as `bell` takes it."""
    wide, deep = 0.17 + 0.07 * stand.stout, 0.14 + 0.07 * stand.stout
    return [(stand.at("spine_01")[1], *stand.metres(wide, deep), 0.01), (stand.at("thigh_l", y=-0.16)[1], *stand.metres(wide + 0.045, deep + 0.045), 0.005)]


def neck(stand: Stand) -> list[Form]:
    """A bare neck, but for those who are bones there."""
    return [] if stand.fleshless else [limb([stand.at("spine_03", 0, 0.26, -0.01), stand.at("head", 0, 0.03, 0)], stand.metres(0.12, 0.095), NECK, SKIN, melt=0.02)]


def along(stand: Stand, bone: str) -> np.ndarray:
    """Axes with the second along a bone."""
    start, end = stand.bones[bone]
    return facing(end - start)


def forearms(stand: Stand) -> list[Form]:
    """Bare forearms with fists that close round what they hold, but for those who are bones there."""
    if stand.fleshless:
        return []
    arm = limb([stand.between("upperarm_l", "lowerarm_l", 0.9), stand.between("lowerarm_l", "hand_l", 0.4), stand.at("hand_l")], stand.metres(0.062, 0.066, 0.05), "lowerarm_l", SKIN)
    grip = stand.bones["socket_hand_l"][0]
    fist = ball(grip * 0.72 + stand.at("hand_l") * 0.28, stand.metres(0.062, 0.062, 0.078), "hand_l", SKIN, turn=along(stand, "hand_l"), melt=0.02)
    thumb = ball(stand.between("thumb_01_l", "thumb_03_l", 0.5), 0.03 * stand.size, "hand_l", SKIN, melt=0.01)
    return both(arm, fist, thumb)


def arm_wraps(stand: Stand) -> Sculpted:
    """Rags round the forearms, one wide pale band, soaked red at the wrists of whoever butchers."""
    wrap = limb([stand.between("lowerarm_l", "hand_l", 0.22), stand.between("lowerarm_l", "hand_l", 0.6), stand.between("lowerarm_l", "hand_l", 0.93)], stand.metres(0.08, 0.082, 0.068), "lowerarm_l", WRAPS)
    soaked = [ball(stand.at("hand_l", 0.05, 0, 0.06), stand.metres(0.11, 0.11, 0.11), "hand_l", BLOOD), ball(stand.at("hand_r", 0.05, 0.03, 0.03), stand.metres(0.13, 0.12, 0.12), "hand_r", BLOOD)]
    return Sculpted(both(wrap), [Mark(form, (WRAPS,)) for form in soaked if APRON in stand.worn])


def trousers(stand: Stand) -> Sculpted:
    leg = limb([stand.at("thigh_l", 0.0, 0.03, 0), stand.between("thigh_l", "calf_l", 0.5, 0.005), stand.at("calf_l"), stand.between("calf_l", "foot_l", 0.6)], stand.metres(0.115, 0.105, 0.085, 0.07), ("thigh_l", "calf_l"), LEGWEAR, melt=0.03)
    seat = ball(stand.at("pelvis", 0, 0.0, 0), stand.metres(0.18, 0.12, 0.13), "pelvis", LEGWEAR)
    return Sculpted([seat, *both(leg)])


def bare_feet(stand: Stand) -> Sculpted:
    """The shins and feet of whoever wears no shoes."""
    shin = limb([stand.between("calf_l", "foot_l", 0.4), stand.between("calf_l", "foot_l", 0.75), stand.at("foot_l", 0, 0.0, 0.0)], stand.metres(0.062, 0.052, 0.050), ("calf_l", "foot_l"), SKIN)
    heel = ball(stand.at("foot_l", 0, -0.035, -0.02), stand.metres(0.05, 0.05, 0.055), "foot_l", SKIN, melt=0.03)
    arch = ball(stand.between("foot_l", "ball_l", 0.6, 0, 0.012, 0), stand.metres(0.058, 0.052, 0.115), ("foot_l", "ball_l"), SKIN, turn=toward(stand), melt=0.03)
    return Sculpted(both(shin, heel, arch))


def boots(stand: Stand) -> Sculpted:
    """Heavy boots to the middle of the shin, with a turned-down top."""
    shaft = limb([stand.between("calf_l", "foot_l", 0.42), stand.between("calf_l", "foot_l", 0.8), stand.at("foot_l", 0, 0.0, 0.0)], stand.metres(0.092, 0.08, 0.075), ("calf_l", "foot_l"), BOOT)
    top = ball(stand.between("calf_l", "foot_l", 0.38), stand.metres(0.10, 0.10, 0.05), "calf_l", BOOT, turn=along(stand, "calf_l")[:, [0, 2, 1]])
    foot = ball(stand.between("foot_l", "ball_l", 0.62, 0, 0.03 / stand.size, 0), stand.metres(0.072, 0.075, 0.155), ("foot_l", "ball_l"), BOOT, turn=toward(stand), melt=0.03)
    sole = slab(stand.between("foot_l", "ball_l", 0.62, 0, -0.022, 0), stand.metres(0.066, 0.022, 0.14), ("foot_l", "ball_l"), BOOT, turn=toward(stand), rounding=0.015, melt=0.01)
    return Sculpted(both(shaft, top, foot, sole))


def toward(stand: Stand) -> np.ndarray:
    """Axes of the left foot: to its side, up, and to its toes."""
    toes = unit((stand.bones["ball_l"][0] - stand.bones["foot_l"][0]) * (1, 0, 1))
    up = np.array([0, 1, 0], np.float32)
    return np.stack([np.cross(up, toes), up, toes], -1)


def apron(stand: Stand) -> Sculpted:
    """A butcher's apron from the breast to the shins, with one great stain, and black with filth along its hem."""
    front, hem = ahead_of(stand.at("spine_01", 0, 0, 0.02), (0, 0, 1)), stand.between("calf_l", "foot_l", 0.22)
    chest, belly = (within(form, front, narrower(stand, 0.155), ahead_of(stand.at("spine_03", 0, 0.20), (0, -1, 0))) for form in trunk(stand, LEATHER, APRON_THICK))
    fall = within(bell(stand, apron_rings(stand, hem[1]), LEATHER), front, ahead_of(hem, (0, 1, 0)), narrower(stand, 0.165 + 0.08 * stand.stout))
    filth = [slab(hem + stand.metres(x, 0, 0), stand.metres(0.11, high, 0.6), "pelvis", FILTH, rounding=0.02) for x, high in ((-0.37, 0.09), (-0.27, 0.15), (-0.13, 0.07), (0.0, 0.10))]
    back = slab(stand.at("pelvis", 0, -0.3, 0.02), stand.metres(0.4, 0.5, 0.03), "pelvis", INSIDE)
    marks = [*(Mark(form, (LEATHER,)) for form in (*filth, *stains(stand))), Mark(back, (LEATHER, BLOOD, FILTH), BACK), *apron_straps(stand)]
    return Sculpted([chest, belly.but(melt=0.03), fall], marks)


def narrower(stand: Stand, half: float) -> Limit:
    """A limit: only what lies this near the figure's middle, to both sides."""
    return lambda points: abs(points[:, 0]) - stand.size * half


def apron_rings(stand: Stand, hem: float) -> list[Ring]:
    """The apron below the waist: over the belly, or over the skirt of a dress."""
    if stand.worn & {DRESS, SKIRT}:
        return wider(stand, dress_rings(stand), APRON_THICK)
    wide, deep = 0.20 + 0.08 * stand.stout, 0.17 + 0.10 * stand.stout
    return [(stand.at("spine_01", 0, 0.03)[1], *stand.metres(wide - 0.02, deep), 0.02), (stand.at("pelvis", 0, -0.08)[1], *stand.metres(wide, deep + 0.03), 0.02), (hem, *stand.metres(wide + 0.02, deep + 0.055), 0.02)]


def wider(stand: Stand, rings: list[Ring], off: float) -> list[Ring]:
    """Rings for cloth that lies this far off that of these."""
    return [(high, wide + off * stand.size, deep + off * stand.size, ahead) for high, wide, deep, ahead in rings]


def stains(stand: Stand) -> list[Form]:
    """One great stain down the lap, running, and a splash on the breast."""
    spots = (("pelvis", -0.03, 0.0, 0.13, 0.25), ("pelvis", 0.07, -0.26, 0.055, 0.20), ("pelvis", -0.13, -0.22, 0.04, 0.15), ("spine_03", 0.08, 0.1, 0.045, 0.06))
    return [ball(stand.at(bone, x, y, 0.25), stand.metres(wide, high, 0.2), bone, BLOOD) for bone, x, y, wide, high in spots]


def apron_straps(stand: Stand) -> list[Mark]:
    """Straps over the shoulders, crossed on the back."""
    over = lambda side: stand.at("spine_03", side * 0.12, 0.27)
    strap = lambda start, end: stripe(start, end, 0.05 * stand.size, "spine_03", STRAP)
    front = [Mark(strap(over(side), stand.at("spine_03", side * 0.12, 0.18)), (CLOTH,), FRONT) for side in (-1, 1)]
    crossed = [Mark(strap(over(side), stand.at("spine_01", -side * 0.17, 0.0)), (CLOTH,), BACK) for side in (-1, 1)]
    return front if BREASTPLATE in stand.worn else front + crossed


def belt(stand: Stand) -> Sculpted:
    fat = stand.stout
    band = hoop(stand.at("spine_01", 0, -0.015, 0.03 + 0.03 * fat), (0, 1, 0), stand.metres(0.185 + 0.075 * fat, 0.16 + 0.10 * fat), 0.05 * stand.size, 0.06 * stand.size, ("pelvis", "spine_01"), STRAP)
    buckle = slab(stand.at("spine_01", 0, -0.015, 0.03 + 0.03 * fat + 0.175 + 0.10 * fat), stand.metres(0.045, 0.042, 0.025), ("pelvis", "spine_01"), BRASS)
    return Sculpted([band, buckle])


def dress_rings(stand: Stand) -> list[Ring]:
    """A dress's skirt from the waist to the ankles, as `bell` takes it."""
    wide, deep = 0.17 + 0.07 * stand.stout, 0.145 + 0.08 * stand.stout
    return [
        (stand.at("spine_01", 0, 0.04)[1], *stand.metres(wide - 0.01, deep), 0.01),
        (stand.at("pelvis", 0, -0.04)[1], *stand.metres(wide + 0.045, deep + 0.05), 0.0),
        (stand.at("calf_l")[1], *stand.metres(wide + 0.115, deep + 0.12), 0.0),
        (stand.at("foot_l", 0, 0.06)[1], *stand.metres(wide + 0.165, deep + 0.17), 0.0),
    ]


def muddy(stand: Stand, hem: float, paint: str) -> list[Mark]:
    """The foot of a long skirt of this paint: black with mud, uneven, and dark within."""
    mud = [slab((stand.size * x, hem, 0), stand.metres(0.13, high, 0.8), "pelvis", FILTH, rounding=0.02) for x, high in ((-0.33, 0.13), (-0.12, 0.08), (0.07, 0.14), (0.28, 0.09))]
    return [*(Mark(form, (paint,)) for form in mud), Mark(slab((0, hem, 0), stand.metres(0.6, 0.03, 0.6), "pelvis", INSIDE), (paint, FILTH), (0, -1, 0))]


def skirt(stand: Stand) -> Sculpted:
    """A heavy skirt to the ankles, coming out from under a tunic's hem."""
    waist, hips, *rest = dress_rings(stand)
    narrow = [*wider(stand, [waist, hips], -0.022), *wider(stand, rest, -0.008)]
    return Sculpted([bell(stand, narrow, LEGWEAR)], muddy(stand, narrow[-1][0], LEGWEAR))


def dress(stand: Stand) -> Sculpted:
    """A heavy dress to the ankles, its hem black with mud."""
    rings = dress_rings(stand)
    sleeve = limb([stand.at("clavicle_l", 0.09, -0.04, -0.01), stand.at("upperarm_l", 0.0, -0.01), stand.between("upperarm_l", "lowerarm_l", 0.6), stand.between("upperarm_l", "lowerarm_l", 1.0)], stand.metres(0.09, 0.115, 0.11, 0.085), ("clavicle_l", "upperarm_l"), CLOTH, melt=0.03)
    return Sculpted([*trunk(stand, CLOTH), bell(stand, rings, CLOTH, melt=0.03), *both(sleeve), *neck(stand), *forearms(stand)], muddy(stand, rings[-1][0], CLOTH))


def cloak(stand: Stand) -> Sculpted:
    """A long ragged cloak down the back to the ankles."""
    rings = [
        (stand.at("upperarm_l", 0, 0.05)[1], *stand.metres(0.20, 0.17), -0.02),
        (stand.at("spine_03", 0, 0.05)[1], *stand.metres(0.275, 0.235), -0.02),
        (stand.at("pelvis")[1], *stand.metres(0.29, 0.26), -0.02),
        (stand.at("foot_l", 0, 0.10)[1], *stand.metres(0.36, 0.36), -0.02),
    ]
    follow = hanging(stand)
    chest, waist = stand.at("spine_03")[1], stand.at("pelvis", 0, 0.05)[1]

    def down_the_back(points: np.ndarray) -> np.ndarray:
        upper = rise(points[:, 1], waist, chest)[:, None]
        return np.c_[follow(points) * (1 - upper), upper]

    behind = within(bell(stand, rings, CLOAK, bones=(*HANGS_FROM, "spine_03"), follow=down_the_back), ahead_of(stand.at("pelvis", 0, 0, -0.075), (0, 0, -1)))
    lining = slab(stand.at("pelvis", 0, 0, -0.05), stand.metres(0.6, 1.2, 0.06), "pelvis", INSIDE)
    tears = [ball((stand.size * x, stand.at("foot_l", 0, 0.08)[1], -0.3), stand.metres(0.045, high, 0.4), "pelvis", CLOAK) for x, high in ((-0.24, 0.16), (-0.07, 0.24), (0.12, 0.15), (0.27, 0.22))]
    return Sculpted([torn(behind, *tears)], [Mark(lining, (CLOAK,), (0, 0, 1))])


def quiver(stand: Stand) -> Sculpted:
    """A pale quiver across the back, white feathers over the right shoulder, on a dark strap."""
    fat = stand.stout
    foot, mouth = stand.at("spine_01", 0.10, -0.02, -0.215 - 0.07 * fat), stand.at("spine_03", -0.125, 0.235, -0.205 - 0.03 * fat)
    way = unit(mouth - foot)
    case = limb([foot, mouth], stand.metres(0.056, 0.074), "spine_03", LEATHER)
    feathers = [limb([mouth + 0.01 * stand.size * way, mouth + stand.size * (0.15 * way + np.array([x, 0, z]))], stand.metres(0.030, 0.042), "spine_03", WRAPS) for x, z in ((-0.045, 0.0), (0.045, -0.015))]
    rim = slab(mouth, stand.metres(0.15, 0.022, 0.15), "spine_03", STRAP, turn=facing(way))
    dipped = slab(mouth + 0.10 * stand.size * way, stand.metres(0.2, 0.016, 0.2), "spine_03", BLOOD, turn=facing(way))
    girth = stripe(stand.at("spine_03", -0.13, 0.26), stand.at("spine_01", 0.19, 0.0), 0.05 * stand.size, "spine_03", STRAP)
    return Sculpted([case, *feathers], [Mark(rim, (LEATHER, WRAPS)), Mark(dipped, (WRAPS,)), Mark(girth, (CLOTH, HIDE, IRON))])


def jerkin(stand: Stand) -> Sculpted:
    """A thick hide jerkin without sleeves, laced down the front, its short skirt cut into flaps."""
    off = 0.016
    rings = wider(stand, dress_rings(stand) if DRESS in stand.worn else tunic_rings(stand), off)
    top = within(trunk(stand, HIDE, off)[0], ahead_of(stand.at("spine_03", 0, 0.265), (0, -1, 0)))
    belly = trunk(stand, HIDE, off)[1]
    flaps = within(bell(stand, rings, HIDE), ahead_of(stand.at("thigh_l", 0, -0.075), (0, 1, 0)))
    front = lambda bone, x, low, high, half, paint: slab(stand.at(bone, x, (low + high) / 2, 0.25), stand.metres(half, (high - low) / 2, 0.24), bone, paint)
    laced = [front("spine_03", 0, -0.12, 0.26, 0.012, INSIDE), *(front("spine_03", 0, up - 0.012, up + 0.012, 0.042, STRAP) for up in (-0.06, 0.03, 0.12))]
    cuts = [slab(stand.at("thigh_l", x - 0.09, -0.06), stand.metres(0.012, 0.085, 0.6), "pelvis", INSIDE) for x in (-0.13, 0.0, 0.13)]
    edge = slab(stand.at("thigh_l", 0, -0.075), stand.metres(0.6, 0.022, 0.6), "pelvis", STRAP)
    return Sculpted([top, belly.but(melt=0.03), flaps.but(melt=0.02)], [Mark(form, (HIDE,), way) for form, way in (*((form, FRONT) for form in laced), *((form, None) for form in (edge, *cuts)))])


def scarf(stand: Stand) -> Sculpted:
    """A thick scarf wound round the neck, one end hanging down the breast."""
    fat, over = stand.stout, 0.03 * (BREASTPLATE in stand.worn)
    wound = hoop(stand.at("neck_01", 0, 0.005, 0.005), (0, 1, 0.22), stand.metres(0.118, 0.112), 0.075 * stand.size, 0.090 * stand.size, ("neck_01", "spine_03"), SCARF)
    end = limb([stand.at("spine_03", 0.055, 0.235, 0.120 + over), stand.at("spine_03", 0.070, 0.110, 0.158 + 0.035 * fat + over), stand.at("spine_03", 0.075, -0.045, 0.150 + 0.050 * fat + over)], [stand.metres(0.046, 0.032), stand.metres(0.046, 0.024), stand.metres(0.052, 0.018)], "spine_03", SCARF)
    fold = slab(stand.at("neck_01", 0, 0.005, 0.005), stand.metres(0.3, 0.010, 0.3), "neck_01", INSIDE, turn=facing((0, 1, 0.22)))
    return Sculpted([wound, end], [Mark(fold, (SCARF,))])


def foot_wraps(stand: Stand, shape: Callable[[Stand], Sculpted] = boots) -> Sculpted:
    """Rags wound round the shins and the feet, with bare dark gaps, in the shape of these boots."""
    made = shape(stand)
    rags = [form.but(paint=RAGS) for form in made.forms]
    gaps = [slab(stand.between("calf_l", "foot_l", share), stand.metres(0.2, 0.014, 0.2), "calf_l", STRAP) for share in (0.5, 0.78)]
    return Sculpted(rags, [Mark(form, (RAGS,)) for form in both(*gaps)])
