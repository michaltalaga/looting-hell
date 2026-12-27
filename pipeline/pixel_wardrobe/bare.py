"""The body as clothes leave it bare, clear from near: a waist, a neck thinner than the head, hands with fingers, and what is worn on
the feet. Of the rest only what lies under clothes is sculpted, to lay them on."""
import numpy as np
from by_hand import line, patches, ringed
from draped import within
from forms import Form, ball, both, facing, hoop, limb, slab, unit
from paints import BOOT, BRASS, HIDE, INSIDE, RAGS, SKIN, STRAP
from stand import Mark, Sculpted, Stand

TRUNK = ("pelvis", "spine_01", "spine_02", "spine_03")
NECK = ("spine_03", "neck_01", "head")
"""The bones a bare neck is on, and nothing else."""


def along(stand: Stand, bone: str) -> np.ndarray:
    """Axes with the second along a bone."""
    start, end = stand.bones[bone]
    return facing(end - start)


def toward(stand: Stand) -> np.ndarray:
    """Axes of the left foot: to its side, up, and to its toes."""
    toes = unit((stand.bones["ball_l"][0] - stand.bones["foot_l"][0]) * (1, 0, 1))
    up = np.array([0, 1, 0], np.float32)
    return np.stack([np.cross(up, toes), up, toes], -1)


def trunk(stand: Stand, paint: str, off: float = 0.0) -> list[Form]:
    """The chest, both breasts, the belly and the hips, in this order, this far under what is worn over them."""
    fat, grow = stand.stout, lambda *radii: stand.metres(*(radius + off for radius in radii))
    if not stand.woman:
        return [
            ball(stand.at("spine_03", 0, 0.125, 0.000), grow(0.200 + 0.045 * fat, 0.200, 0.132 + 0.044 * fat), "spine_03", paint),
            *both(ball(stand.at("spine_03", 0.082, 0.100, 0.066 + 0.030 * fat), grow(0.090 + 0.015 * fat, 0.066, 0.064 + 0.020 * fat), "spine_03", paint, melt=0.05)),
            ball(stand.at("spine_01", 0, 0.050, 0.012 + 0.045 * fat), grow(0.156 + 0.100 * fat, 0.185, 0.118 + 0.115 * fat), TRUNK, paint, melt=0.07),
            ball(stand.at("pelvis", 0, -0.020, 0.000 + 0.015 * fat), grow(0.164 + 0.075 * fat, 0.125, 0.128 + 0.078 * fat), "pelvis", paint, melt=0.06),
        ]
    return [
        ball(stand.at("spine_03", 0, 0.125, 0.000), grow(0.178 + 0.042 * fat, 0.195, 0.124 + 0.044 * fat), "spine_03", paint),
        *both(ball(stand.at("spine_03", 0.078 + 0.012 * fat, 0.062 - 0.022 * fat, 0.094 + 0.040 * fat), grow(0.076 + 0.020 * fat, 0.072 + 0.012 * fat, 0.058 + 0.022 * fat), "spine_03", paint, melt=0.045)),
        ball(stand.at("spine_01", 0, 0.050, 0.012 + 0.045 * fat), grow(0.136 + 0.116 * fat, 0.170, 0.108 + 0.122 * fat), TRUNK, paint, melt=0.06),
        ball(stand.at("pelvis", 0, -0.030, 0.000 + 0.015 * fat), grow(0.174 + 0.070 * fat, 0.130, 0.136 + 0.075 * fat), "pelvis", paint, melt=0.06),
    ]


def neck(stand: Stand) -> list[Form]:
    """A bare neck, thinner than the jaw above it; none for those who are bones there."""
    if stand.fleshless:
        return []
    thick, foot = (0.056 if stand.woman else 0.068) + 0.018 * stand.stout, 0.112 if stand.woman else 0.128
    return [limb([stand.at("spine_03", 0, 0.235, -0.015), stand.at("neck_01", 0, 0.02, -0.012), stand.at("head", 0, 0.05, -0.022)], stand.metres(foot, thick + 0.006, thick), NECK, SKIN, melt=0.02)]


def forearms(stand: Stand) -> Sculpted:
    """Bare forearms with fists; none for those who are bones there."""
    if stand.fleshless:
        return Sculpted()
    more = 0.010 * stand.stout + (0.0 if stand.woman else 0.007)
    arm = limb([stand.between("upperarm_l", "lowerarm_l", 0.9), stand.between("lowerarm_l", "hand_l", 0.35), stand.between("lowerarm_l", "hand_l", 0.96)], stand.metres(0.054 + more, 0.057 + more, 0.041 + 0.6 * more), "lowerarm_l", SKIN)
    hand = fist(stand, SKIN)
    return Sculpted([*both(arm), *hand.forms], hand.marks)


def fist(stand: Stand, paint: str, lean: float = 1.0) -> Sculpted:
    """Hands closed round what they hold, a finger beside the other, their fingers this thick beside living ones."""
    place = stand.skeleton.place_of(stand.skeleton.names.index("socket_hand_l"))
    grip, wrist = place[:3, 3], stand.at("hand_l")
    back, handle, up = (place[:3, axis] / np.linalg.norm(place[:3, axis]) for axis in (2, 1, 0))
    spot = lambda out, high, far: grip + stand.size * (out * back + high * up + far * handle)
    thin = lambda *radii: stand.metres(*(lean * radius for radius in radii))
    palm = limb([wrist, spot(0.020, 0.030, 0.0)], [thin(0.040, 0.034), thin(0.050, 0.036)], "hand_l", paint, wide=handle, melt=0.012)
    ways = [(-0.042, 1.00), (-0.014, 1.06), (0.014, 1.02), (0.041, 0.90)]
    fingers = [limb([spot(0.036 * long, 0.028, far), spot(0.043 * long, -0.016, far), spot(0.008, -0.050 * long, far), spot(-0.036, -0.028, far), spot(-0.030, 0.006, far)], thin(0.018, 0.0175, 0.0165, 0.0155, 0.013), "hand_l", paint, melt=0.004) for far, long in ways]
    thumb = limb([spot(-0.004, 0.044, 0.026), spot(-0.036, 0.026, 0.040), spot(-0.050, -0.006, 0.030)], thin(0.021, 0.018, 0.014), "hand_l", paint, melt=0.006)
    between = [line([spot(0.050, 0.016, far), spot(0.052, -0.022, far), spot(0.010, -0.066, far), spot(-0.050, -0.030, far)], 0.0065 * stand.size, "hand_l", -2, (paint,)) for far in (-0.028, 0.000, 0.028)]
    return Sculpted(both(palm, *fingers, thumb), [Mark(form, mark.on, tone=mark.tone) for mark in between for form in both(mark.form)])


def boots(stand: Stand) -> Sculpted:
    """Heavy boots to the middle of the shin, creased at the ankle, with a heel, a sole, a turned-down top and a buckled strap."""
    top, ankle = stand.between("calf_l", "foot_l", 0.40), stand.at("foot_l", 0, 0.02, -0.005)
    shaft = ringed(limb([top, stand.between("calf_l", "foot_l", 0.72), ankle], stand.metres(0.080, 0.070, 0.058), ("calf_l", "foot_l"), BOOT), top, ankle, 3.5, 0.007 * stand.size)
    cuff = ball(top, stand.metres(0.096, 0.096, 0.040), "calf_l", HIDE, turn=along(stand, "calf_l")[:, [0, 2, 1]])
    foot = ball(stand.between("foot_l", "ball_l", 0.75, 0, 0.022 / stand.size, 0), stand.metres(0.064, 0.058, 0.132), ("foot_l", "ball_l"), BOOT, turn=toward(stand), melt=0.03)
    heel = ball(stand.at("foot_l", 0, -0.035, -0.030), stand.metres(0.054, 0.060, 0.056), "foot_l", BOOT, melt=0.02)
    sole = slab(stand.between("foot_l", "ball_l", 0.62, 0, -0.030, 0), stand.metres(0.058, 0.013, 0.146), ("foot_l", "ball_l"), STRAP, turn=toward(stand), rounding=0.010)
    strap = hoop(stand.at("foot_l", 0, 0.030, 0.004), (0, 1, 0.35), stand.metres(0.064, 0.070), 0.014 * stand.size, 0.024 * stand.size, "foot_l", STRAP)
    buckle = slab(stand.at("foot_l", 0.030, 0.010, 0.066), stand.metres(0.016, 0.014, 0.012), "foot_l", BRASS, rounding=0.003)
    return Sculpted(both(shaft, cuff, foot, heel, sole, strap, buckle))


def foot_wraps(stand: Stand) -> Sculpted:
    """Rags wound round the shins and over the shoes, one turn over the other."""
    knee, ankle = stand.between("calf_l", "foot_l", 0.36), stand.at("foot_l", 0, 0.02, -0.005)
    shin = limb([knee, stand.between("calf_l", "foot_l", 0.70), ankle], stand.metres(0.072, 0.064, 0.054), ("calf_l", "foot_l"), RAGS)
    foot = ball(stand.between("foot_l", "ball_l", 0.75, 0, 0.018 / stand.size, 0), stand.metres(0.060, 0.054, 0.130), ("foot_l", "ball_l"), RAGS, turn=toward(stand), melt=0.03)
    heel = ball(stand.at("foot_l", 0, -0.035, -0.030), stand.metres(0.050, 0.058, 0.054), "foot_l", RAGS, melt=0.02)
    sole = slab(stand.between("foot_l", "ball_l", 0.62, 0, -0.032, 0), stand.metres(0.052, 0.011, 0.138), ("foot_l", "ball_l"), STRAP, turn=toward(stand), rounding=0.008)
    turns = [Mark(form, (RAGS,), tone=tone) for share, tilt, tone in ((0.46, 0.35, -2), (0.58, -0.30, -2), (0.70, 0.35, -3), (0.82, -0.25, -2), (0.94, 0.30, -2)) for form in both(wound(stand, share, tilt))]
    across = [Mark(form, (RAGS,), tone=-2) for share in (0.45, 0.80, 1.12) for form in both(slab(stand.between("foot_l", "ball_l", share, 0, 0.02, 0), stand.metres(0.090, 0.090, 0.0055), "foot_l", INSIDE, turn=toward(stand), rounding=0.001))]
    return Sculpted(both(shin, foot, heel, sole), [*turns, *across])


def wound(stand: Stand, share: float, tilt: float, start: str = "calf_l", end: str = "foot_l", half: float = 0.0045) -> Form:
    """Where the edge of one turn of a bandage runs round the left leg or arm, this far down it."""
    axes = along(stand, start)
    lean = axes @ np.array([[np.cos(tilt), -np.sin(tilt), 0], [np.sin(tilt), np.cos(tilt), 0], [0, 0, 1]])
    return slab(stand.between(start, end, share), stand.metres(0.110, half, 0.110), start, INSIDE, turn=lean, rounding=0.001)


def bare_feet(stand: Stand) -> Sculpted:
    """The shins and the feet of whoever wears no shoes, high at the ankle and falling to the toes, filthy."""
    shin = limb([stand.between("calf_l", "foot_l", 0.4), stand.between("calf_l", "foot_l", 0.75), stand.at("foot_l", 0, 0.0, 0.0)], stand.metres(0.060, 0.048, 0.042), ("calf_l", "foot_l"), SKIN)
    heel = ball(stand.at("foot_l", 0, -0.040, -0.028), stand.metres(0.043, 0.050, 0.050), "foot_l", SKIN, melt=0.03)
    sole = stand.at("foot_l", 0, -0.062, 0)[1]
    axes, middle = toward(stand), stand.at("ball_l")
    ahead = lambda side, far, up: np.array([middle[0], sole, middle[2]]) + stand.size * (side * axes[:, 0] + far * axes[:, 2]) + np.array([0, up * stand.size, 0])
    arch = limb([stand.at("foot_l", 0, 0.002, 0.014), ahead(0.0, -0.045, 0.040), ahead(0.0, 0.012, 0.022)], [stand.metres(0.040, 0.036), stand.metres(0.050, 0.034), stand.metres(0.056, 0.022)], ("foot_l", "ball_l"), SKIN, wide=axes[:, 0], melt=0.025)
    toes = [limb([ahead(side, 0.010, 0.020), ahead(1.06 * side, far, 0.013)], stand.metres(thick, 0.85 * thick), "ball_l", SKIN, melt=0.004) for side, far, thick in ((-0.040, 0.078, 0.0185), (-0.016, 0.080, 0.0130), (0.004, 0.073, 0.0125), (0.023, 0.062, 0.0120), (0.041, 0.048, 0.0115))]
    filthy = within(ball(stand.at("foot_l", 0, -0.02, 0.04), stand.metres(0.16, 0.14, 0.24), "foot_l", INSIDE), patches(0.070, 0.55, 19).form.distance)
    return Sculpted(both(shin, heel, arch, *toes), [Mark(form, (SKIN,), tone=-1) for form in both(filthy)])
