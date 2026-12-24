"""The bare body everything else is put on: lean, grown and smooth as a doll."""
from dataclasses import dataclass

import numpy as np

import bare_bones
from build import BONE_CHAIN, FINGERS, Build
from forms import Form, ball, both, facing, limb, trimmed, unit

SKIN = "skin"
FINE = 9
"""Into how many steps a thick, bending limb is divided between each two of its points, so that no rings show on it."""
FINGER_THICK = {"index": 0.0100, "middle": 0.0103, "ring": 0.0098, "pinky": 0.0086}
TOES = [(-0.60, 0.0150, 1.00), (-0.09, 0.0094, 0.97), (0.23, 0.0088, 0.88), (0.53, 0.0084, 0.76), (0.81, 0.0082, 0.60)]
"""Each toe's place across the foot (from its inner to its outer edge, -1 to 1), its thickness, and how long it is."""
BONES_MELT = 0.020
"""How softly a skeleton's bones push out the clothes over them, in metres."""
TOE_LONG = 0.50
"""How long the longest toe is beside the bone that all of them bend with, which runs on past them."""


def neck(build: Build) -> list[Form]:
    """The neck, from inside the chest to inside the skull."""
    foot, top = build.at("neck_01"), build.at("head")
    wide, deep = build.shape.neck
    size = build.shape.head
    bones = ("spine_03", "neck_01", "head")
    return [
        limb([foot + (0, 0.004, -0.050), foot + 0.30 * (top - foot), top + (0, 0.012, 0.010)], [(wide * 1.18, deep * 1.10), (wide, deep), (wide * 0.96, deep * 0.98)], bones, SKIN, melt=0.045),
        *both(
            limb([top + size * np.array((0.050, 0.030, 0.012)), foot + 0.35 * (top - foot) + (wide * 0.72, -deep * 0.62, 0), foot + (0.016, -deep * 0.98, -0.022)], [0.0125, 0.0112, 0.0085], bones, SKIN, melt=0.020),
        ),
        ball(build.between("neck_01", "head", 0.42) - (0, deep * 0.90, 0), np.array((0.010, 0.010, 0.013)) * (1.25 if build.man else 0.8), ("neck_01",), SKIN, melt=0.016),
    ]


def trunk(build: Build) -> list[Form]:
    shape = build.shape
    rings = shape.trunk
    bones = BONE_CHAIN[:4]
    shoulder, collar = build.at("upperarm_l"), build.at("clavicle_l")
    chest_high = build.between("spine_03", "neck_01", 0.42)[2]
    wide, back, deep = build.ring(chest_high)
    seat = build.at("thigh_l")
    hip_wide, hip_back, hip_deep = build.ring(seat[2] + 0.03)
    man = build.man
    bosom = [
        ball((wide * 0.50, back - deep * 0.72, chest_high + 0.022), (0.078, 0.028, 0.056), ("spine_03",), SKIN, facing((0.22, -1, 0.10)), melt=0.055),
    ] if man else [
        ball((wide * 0.50, back - deep * 0.84, chest_high - 0.022), (0.054, 0.044, 0.051), ("spine_03",), SKIN, facing((0.20, -1, -0.12)), melt=0.046),
    ]
    return [
        limb([(0, middle, high) for high, _, middle, _ in rings], [(half, depth) for _, half, _, depth in rings], bones, SKIN, rounds=FINE),
        *both(
            limb([(0.020, back + 0.020, collar[2] + 0.012), 0.5 * (collar + shoulder) + (0, 0.012, 0.004), shoulder], [(0.050, 0.046), (0.047, 0.044), (shape.shoulder, shape.shoulder)], ("spine_03", "clavicle_l", "upperarm_l"), SKIN, wide=(0, 1, 0), melt=0.045),
            ball(shoulder + 0.10 * (build.at("lowerarm_l") - shoulder), shape.shoulder * np.array((1.02, 1.05, 1.02)), ("clavicle_l", "upperarm_l"), SKIN, melt=0.035),
            # From the skull's back down the neck and out to the shoulder.
            limb([build.at("head") + shape.head * np.array((0.018, 0.044, 0.002)), build.at("neck_01") + (0.028, 0.026, 0.030), build.at("neck_01") + (0.062, 0.028, -0.032), shoulder + (-0.030, 0.026, 0.022)], [0.246 * shape.neck[0], 0.351 * shape.neck[0], 0.439 * shape.neck[0], 0.022], ("head", "neck_01", "spine_03", "clavicle_l"), SKIN, melt=0.040),
            limb([collar + (-0.004, -0.034, 0.000), 0.5 * (collar + shoulder) + (0, -0.030, 0.024), shoulder + (-0.022, -0.010, 0.030)], [0.0095, 0.0085, 0.0095], ("spine_03", "clavicle_l"), SKIN, melt=0.016),
            limb([shoulder + (-0.034, 0.030, -0.045), (wide * 0.82, back + deep * 0.42, chest_high - 0.030), (wide * 0.62, back + deep * 0.38, chest_high - 0.130)], [0.028, 0.032, 0.020], ("spine_03", "spine_02"), SKIN, melt=0.055),
            ball((0.066 if man else 0.062, back + deep * 0.80, chest_high + 0.030), (0.040, 0.016, 0.055), ("spine_03",), SKIN, facing((0.25, 1, 0.1)), melt=0.050),
            ball((hip_wide * 0.50, hip_back + hip_deep * 0.62, seat[2] + 0.020), (0.068 * shape.limbs**0.5, 0.054, 0.072), ("pelvis",), SKIN, melt=0.060),
            ball((hip_wide * 0.76, hip_back - hip_deep * 0.62, seat[2] + 0.105), (0.018, 0.014, 0.024), ("pelvis",), SKIN, melt=0.045),
            *bosom,
        ),
        limb([(0, hip_back, seat[2] + 0.05), (0, hip_back + 0.006, seat[2] - 0.040)], [(0.075, hip_deep * 0.92), (0.050, 0.060)], ("pelvis",), SKIN, melt=0.045),
    ]


def leg(build: Build) -> list[Form]:
    """The left leg."""
    hip, knee, ankle = (build.at(bone) for bone in ("thigh_l", "calf_l", "foot_l"))
    thick = build.shape.limbs

    def down(share: float, out: tuple[float, float] = (0, 0)) -> np.ndarray:
        """A place down the leg: 0 at the hip, 1 at the knee, 2 at the ankle, moved out and back."""
        start, end = (hip, knee) if share <= 1 else (knee, ankle)
        return start + (share - (share > 1)) * (end - start) + (*out, 0)

    bones = ("thigh_l", "calf_l", "foot_l")
    line = [down(-0.04, (-0.020, 0.000)), down(0.22, (-0.010, -0.004)), down(0.60, (-0.003, -0.006)), down(1.0), down(1.26, (0.0, 0.010)), down(1.62, (0.0, 0.010)), down(1.93, (0.0, 0.002))]
    radii = [(0.066, 0.078), (0.071, 0.080), (0.057, 0.061), (0.0445, 0.0475), (0.0465, 0.0490), (0.0325, 0.0370), (0.0255, 0.0315)]
    return [
        limb(line, [(wide * thick, deep * thick) for wide, deep in radii], bones, SKIN, rounds=FINE, melt=0.060),
        ball(knee + (0, -0.030 * thick, 0.010), np.array((0.025, 0.020, 0.030)) * thick, ("thigh_l", "calf_l"), SKIN, melt=0.024),
        ball(down(1.28, (-0.010, 0.030)), np.array((0.031, 0.028, 0.072)) * thick, ("calf_l",), SKIN, melt=0.030),
        ball(down(0.86, (-0.024, -0.018)), np.array((0.024, 0.026, 0.044)) * thick, ("thigh_l",), SKIN, melt=0.030),
        *both_ankles(ankle, thick),
    ]


def both_ankles(ankle: np.ndarray, thick: float) -> list[Form]:
    return [ball(ankle + (side * 0.024 * thick, 0.004, -0.004 + 0.006 * (side < 0)), 0.0125 * thick, ("calf_l", "foot_l"), SKIN, melt=0.014) for side in (-1, 1)]


@dataclass(frozen=True)
class FootPlan:
    """Where the left foot stands: the middle of its ball on the ground, the way ahead, the way out to its little toe, and how thick it is."""

    root: np.ndarray
    ahead: np.ndarray
    side: np.ndarray
    long: float
    thick: float

    def at(self, ahead: float, across: float, high: float) -> np.ndarray:
        """A place on the foot, in metres."""
        return self.root + ahead * self.ahead + across * self.side + (0, 0, high)

    def toe(self, across: float, length: float, share: float, high: float) -> np.ndarray:
        """A place along a toe: 0 where it leaves the foot, 1 at its tip."""
        return self.at(share * length * self.long, (0.040 + 0.006 * share) * across * self.thick, high)


def foot_plan(build: Build) -> FootPlan:
    arch, tip = build.at("ball_l"), build.tip("ball_l")
    floor = np.array((1, 1, 0))
    ahead = unit((tip - arch) * floor)
    side = np.array((-ahead[1], ahead[0], 0)) * np.sign(-ahead[1])
    return FootPlan(arch * floor + 0.016 * ahead, ahead, side, TOE_LONG * float(np.linalg.norm((tip - arch) * floor)), build.shape.limbs**0.6)


def foot(build: Build) -> list[Form]:
    """The left foot, its sole on the ground: a high instep, a hollow arch, a round heel and toes that curl down to the ground."""
    ankle, plan = build.at("foot_l"), foot_plan(build)
    thick, floor = plan.thick, np.array((1, 1, 0))
    toes = [
        limb([plan.toe(across, length, -0.25, 0.022 * thick), plan.toe(across, length, 0.45, (0.0255 if index else 0.0215) * thick), plan.toe(across, length, 1.0, size * 1.15 * thick)], [size * 1.35 * thick, size * 1.04 * thick, size * 1.06 * thick], ("ball_l",), SKIN, melt=0.005)
        for index, (across, size, length) in enumerate(TOES)
    ]
    instep = 0.5 * (ankle * floor + plan.root)
    forms = [
        limb([ankle + (0, 0.006, 0.024), ankle + (0, -0.018, -0.008), instep + (0, 0, 0.0380 * thick), plan.at(-0.004, 0, 0.0230 * thick)], [(0.0270 * thick, 0.0320 * thick), (0.0315 * thick, 0.0350), (0.0350 * thick, 0.0300 * thick), (0.0430 * thick, 0.0230 * thick)], ("calf_l", "foot_l", "ball_l"), SKIN, melt=0.020),
        ball(ankle * floor + (0, 0.027, 0.031), (0.0305 * thick, 0.0370, 0.0360), ("foot_l",), SKIN, melt=0.034),
        ball(plan.at(-0.002, -0.026 * thick, 0.0215 * thick), np.array((0.0210, 0.0270, 0.0215)) * thick, ("foot_l", "ball_l"), SKIN, melt=0.018),
        ball(plan.at(-0.010, 0.030 * thick, 0.0170 * thick), np.array((0.0175, 0.0300, 0.0175)) * thick, ("foot_l", "ball_l"), SKIN, melt=0.018),
        *toes,
        ball(instep - 0.030 * thick * plan.side + (0, 0.004, -0.003), (0.0280 * thick, 0.0400, 0.0170), ("foot_l",), SKIN, melt=0.016, cut=True),
    ]
    return [form if form.cut else trimmed(form, (0, 0, 0.001), (0, 0, -1)) for form in forms]


@dataclass(frozen=True)
class HandAxes:
    """Which ways a hand lies: ahead to its fingers, across from the little one to the first, and out of its back."""

    ahead: np.ndarray
    across: np.ndarray
    back: np.ndarray


def hand_axes(build: Build) -> HandAxes:
    knuckles = [build.at(f"{finger}_01_l") for finger in FINGERS]
    ahead = unit(np.mean(knuckles, 0) - build.at("hand_l"))
    across = unit(knuckles[0] - knuckles[-1])
    across = unit(across - ahead * (across @ ahead))
    back = np.cross(across, ahead)
    return HandAxes(ahead, across, back if back[2] > 0 else -back)


def arm(build: Build) -> list[Form]:
    """The left arm, to its wrist."""
    shoulder, elbow, wrist = (build.at(bone) for bone in ("upperarm_l", "lowerarm_l", "hand_l"))
    thick = build.shape.limbs
    axes = hand_axes(build)
    upper, lower = elbow - shoulder, wrist - elbow
    bones = ("upperarm_l", "lowerarm_l", "hand_l")
    points = [shoulder, shoulder + 0.42 * upper, shoulder + 0.80 * upper, elbow, elbow + 0.26 * lower, elbow + 0.70 * lower, wrist]
    radii = [(0.040, 0.040), (0.0375, 0.0395), (0.0305, 0.0320), (0.0300, 0.0300), (0.0325, 0.0315), (0.0240, 0.0205), (0.0225, 0.0160)]
    return [
        limb(points, [(wide * thick, deep * thick) for wide, deep in radii], bones, SKIN, wide=axes.across, melt=0.025, rounds=FINE),
        ball(shoulder + 0.52 * upper + (0, -0.012, 0.004), np.array((0.027, 0.052, 0.026)) * thick, ("upperarm_l",), SKIN, facing(upper), melt=0.028),
        ball(elbow + 0.012 * unit(upper - lower), 0.0165 * thick, ("upperarm_l", "lowerarm_l"), SKIN, melt=0.016),
        ball(wrist - 0.010 * axes.ahead - 0.018 * thick * axes.across + 0.007 * axes.back, 0.0085 * thick, ("lowerarm_l", "hand_l"), SKIN, melt=0.010),
    ]


def hand(build: Build) -> list[Form]:
    """The left hand, open, a finger on each of its bones."""
    wrist = build.at("hand_l")
    thick = build.shape.limbs**0.7
    axes = hand_axes(build)
    knuckles = {finger: build.at(f"{finger}_01_l") for finger in FINGERS}
    middle = np.mean(list(knuckles.values()), 0)
    half = float(np.linalg.norm(knuckles["index"] - knuckles["pinky"])) / 2 + 0.010 * thick
    palm = limb([wrist - 0.006 * axes.ahead, wrist + 0.45 * (middle - wrist) - 0.001 * axes.back, middle - 0.004 * axes.back], [(0.0235 * thick, 0.0170 * thick), (half * 0.98, 0.0165 * thick), (half, 0.0125 * thick)], ("hand_l",), SKIN, wide=axes.across, melt=0.018)

    def finger(name: str) -> Form:
        first, second, third = (build.at(f"{name}_0{joint}_l") for joint in (1, 2, 3))
        tip = build.tip(f"{name}_03_l")
        size = FINGER_THICK[name] * thick
        back = first - 0.65 * (first - (wrist + (first - wrist) * 0.70))
        return limb([back, first + 0.0015 * axes.back, second, third, tip + 0.15 * (tip - third)], [size * 0.9, size * 1.06, size * 1.0, size * 0.90, size * 0.72], ("hand_l", f"{name}_01_l", f"{name}_02_l", f"{name}_03_l"), SKIN, melt=0.0040)

    thumb = [build.at(f"thumb_0{joint}_l") for joint in (1, 2, 3)]
    tip = build.tip("thumb_03_l")
    root = wrist + 0.35 * (thumb[0] - wrist)
    return [
        palm,
        *(finger(name) for name in FINGERS),
        limb([root, thumb[0], thumb[1], thumb[2], tip + 0.10 * (tip - thumb[2])], [0.0160 * thick, 0.0170 * thick, 0.0132 * thick, 0.0116 * thick, 0.0088 * thick], ("hand_l", "thumb_01_l", "thumb_02_l", "thumb_03_l"), SKIN, melt=0.012),
    ]


def torso(build: Build) -> list[Form]:
    """The trunk and the neck: the clay that a body and every head are both cut from."""
    return [*trunk(build), *neck(build)]


def limbs(build: Build) -> list[Form]:
    return both(*leg(build), *foot(build), *arm(build), *hand(build))


def body(build: Build) -> list[Form]:
    """The whole body, its neck uncut. A skeleton's is what its clothes hang on, not seen itself: a gaunt body that holds all of its bones."""
    held = [form.but(melt=BONES_MELT) for form in bare_bones.under_clothes(build)] if build.shape.fleshless else []
    return [*torso(build), *limbs(build), *held]
