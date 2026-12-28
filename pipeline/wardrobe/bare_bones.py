"""The bones of a dead man, grown between the joints of the rig he stands on, so that they fit whatever way his joints were
moved."""
from dataclasses import dataclass

import numpy as np
from build import FINGERS, Build
from forms import Form, ball, both, facing, knuckled, limb, shaped, trimmed, unit

SPINE = np.array([(0.050, 0.985), (0.046, 1.043), (0.046, 1.114), (0.060, 1.200), (0.066, 1.300), (0.056, 1.385), (0.036, 1.455)], np.float32)
"""How far back the spine is at these heights, up to where the neck leaves the back."""
BETWEEN_VERTEBRAE = 0.0375
"""About how far each of the spine's bones is from the next, in metres."""
RIBS = [(0.074, -0.055, 1.360), (0.102, -0.082, 1.332), (0.122, -0.098, 1.304), (0.136, -0.104, 1.274), (0.144, -0.106, 1.244), (0.147, -0.104, 1.220), (0.140, -0.086, None)]
"""Each pair of ribs from the top: half their width, how far forward they come, and where they meet the breastbone (none: they end short of it)."""
STOUT = 0.0030
"""How much thicker than a man's the bones are all round, in metres, so that they are seen from across a battlefield."""
FINGER_TIP = 0.34
"""How far along the rig's last finger bone, which runs on past the finger, the finger ends."""


@dataclass(frozen=True)
class Span:
    """The way from one joint to the next, to place a bone's knobs beside it."""

    start: np.ndarray
    end: np.ndarray

    def at(self, share: float, out: float = 0.0, ahead: float = 0.0) -> np.ndarray:
        """A place this share of the way, moved to the left and ahead, in metres."""
        return self.start + share * (self.end - self.start) + np.array((out, -ahead, 0), np.float32)


def stouter(forms: list[Form]) -> list[Form]:
    return [shaped(form, lambda points: STOUT, STOUT) for form in forms]


def spine_line(build: Build) -> np.ndarray:
    """The spine from the pelvis to the hole under the skull, as evenly spaced places."""
    foot, skull = build.at("neck_01"), build.head.there((0, 0.022, -0.018))
    line = np.concatenate([np.c_[0 * SPINE[:, 0], SPINE], [foot + (0, 0.030, 0.0)], [skull]])
    walked = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=-1))]
    steps = np.linspace(0, walked[-1], round(walked[-1] / BETWEEN_VERTEBRAE) + 1)
    return np.stack([np.interp(steps, walked, line[:, axis]) for axis in range(3)], -1)


def spine_bone(build: Build, place: np.ndarray) -> str:
    """The bone of the rig that carries the spine at a place."""
    joints = ("spine_01", "spine_02", "spine_03", "neck_01", "head")
    return next((name for name in reversed(joints) if place[2] > build.at(name)[2] - 0.02), "pelvis")


def vertebrae(build: Build) -> list[Form]:
    """Each with a spur out behind, which stand up along the back, and one to each side."""
    line = spine_line(build)
    ahead = np.gradient(line, axis=0)
    return [form for middle, along in zip(line, ahead) for form in vertebra(spine_bone(build, middle), middle, unit(along))]


def vertebra(name: str, middle: np.ndarray, up: np.ndarray) -> list[Form]:
    thick = float(np.interp(middle[2], [0.98, 1.13, 1.45, 1.58], [1.20, 1.05, 0.95, 0.85]))
    back = unit(np.cross((1, 0, 0), up))
    back = back if back[1] > 0 else -back

    def there(out: float, behind: float, high: float) -> np.ndarray:
        return middle + thick * (out * np.array((1, 0, 0)) + behind * back) + high * up

    return [
        ball(middle, (0.0225 * thick, 0.0200 * thick, 0.0150), name, "bones", facing(-back, up)),
        limb([there(0, 0.014, 0), there(0, 0.038, -0.008), there(0, 0.056, -0.022)], [(0.0065, 0.0085), (0.0050, 0.0075), (0.0035, 0.0050)], name, "bones", rounds=2),
        limb([there(-0.034, 0.016, 0.002), there(0, 0.010, 0), there(0.034, 0.016, 0.002)], [0.0056, 0.0070, 0.0056], name, "bones", rounds=2),
    ]


def rib_cage(broken: dict[tuple[int, int], float]) -> list[Form]:
    """Seven pairs of ribs on a breastbone; `broken` says which (side and number) end short, and after which share of their way."""
    held = "spine_03"
    found = [limb([(0, -0.0870, 1.3850), (0, -0.1060, 1.3350), (0, -0.1130, 1.2600), (0, -0.1090, 1.2050)], [(0.0250, 0.0080), (0.0160, 0.0070), (0.0165, 0.0070), (0.0070, 0.0050)], held, "bones")]
    for number, (wide, ahead, meets) in enumerate(RIBS):
        up = 1.425 - 0.0345 * number
        back = float(np.interp(up, SPINE[:, 1], SPINE[:, 0]))
        line = [(0.012, back + 0.006, up), (0.55 * wide, back + 0.034, up - 0.004), (0.93 * wide, 0.052, up - 0.026), (wide, -0.004, up - 0.052), (0.84 * wide, 0.62 * ahead, up - 0.076)]
        line += [(0.045, ahead - 0.004, meets - 0.012), (0.012, ahead - 0.004, meets)] if meets else [(0.62 * wide, ahead, up - 0.092)]
        radii = [(0.0060, 0.0050)] + [(0.0088, 0.0044)] * (len(line) - 2) + [(0.0062, 0.0042)]
        for side in (1, -1):
            kept = round(broken.get((side, number), 1) * len(line))
            found.append(limb([(side * x, y, z) for x, y, z in line[:kept]], radii[:kept], held, "bones", wide=(0, 0, 1), rounds=4))
    return found


def shoulders(build: Build) -> list[Form]:
    """Collarbones and shoulder blades."""
    shoulder, collar = build.at("upperarm_l"), build.at("clavicle_l")
    held = ("clavicle_l",)
    tip = shoulder + (0.004, 0.000, 0.026)
    return both(
        limb([(0.0180, -0.0880, collar[2] - 0.044), 0.55 * collar + 0.45 * shoulder + (0, -0.040, -0.002), shoulder + (-0.030, -0.018, 0.022), tip], [0.0110, 0.0070, 0.0074, 0.0100], held, "bones"),
        limb([shoulder + (-0.060, 0.098, -0.014), shoulder + (-0.082, 0.112, -0.100), shoulder + (-0.096, 0.108, -0.180)], [(0.0540, 0.0050), (0.0380, 0.0050), (0.0100, 0.0055)], held, "bones", wide=(0.88, -0.45, 0.10)),
        limb([shoulder + (-0.110, 0.118, -0.030), shoulder + (-0.050, 0.100, 0.004), shoulder + (-0.004, 0.036, 0.026), tip], [0.0060, 0.0085, 0.0095, 0.0085], held, "bones", melt=0.006),
        limb([shoulder + (-0.036, 0.062, -0.022), shoulder + (-0.018, 0.018, -0.024)], [0.0100, 0.0140], held, "bones", melt=0.012),
    )


def pelvis(build: Build) -> list[Form]:
    """The hip bones round the tail of the spine, a socket at each thigh."""
    hip = build.at("thigh_l")

    def by_hip(out: float, back: float, high: float) -> np.ndarray:
        return hip + (out, back, high)

    wing = ball(by_hip(-0.018, 0.020, 0.066), (0.0620, 0.0090, 0.0560), "pelvis", "bones", facing((0.66, 0.66, -0.35)), melt=0.012)
    middle = np.array((0, hip[1], hip[2]))
    return [
        limb([middle + (0, 0.046, 0.090), middle + (0, 0.070, 0.040), middle + (0, 0.074, -0.014), middle + (0, 0.058, -0.036)], [(0.0440, 0.0170), (0.0360, 0.0140), (0.0150, 0.0090), (0.0060, 0.0060)], "pelvis", "bones"),
        *both(
            limb([by_hip(-0.074, 0.064, 0.078), by_hip(-0.030, 0.056, 0.112), by_hip(0.018, 0.008, 0.112), by_hip(0.030, -0.040, 0.084), by_hip(0.020, -0.050, 0.058)], [0.0110, 0.0100, 0.0105, 0.0110, 0.0085], "pelvis", "bones", melt=0.010),
            wing,
            ball(by_hip(-0.014, 0.002, 0.004), (0.0320, 0.0330, 0.0330), "pelvis", "bones", melt=0.016),
            limb([by_hip(-0.024, -0.024, 0.002), by_hip(-0.064, -0.054, -0.012), (0.0100, hip[1] - 0.064, hip[2] - 0.016)], [0.0130, 0.0095, 0.0130], "pelvis", "bones", melt=0.008),
            limb([by_hip(-0.024, 0.022, -0.016), by_hip(-0.038, 0.032, -0.060), by_hip(-0.064, 0.004, -0.070), (0.0160, hip[1] - 0.054, hip[2] - 0.030)], [0.0140, 0.0150, 0.0085, 0.0085], "pelvis", "bones", melt=0.008),
        ),
    ]


def upper_arms(build: Build) -> list[Form]:
    arm = Span(build.at("upperarm_l"), build.at("lowerarm_l"))
    side = unit(np.cross(arm.end - arm.start, (0, 1, 0)))
    held = "upperarm_l"
    return both(
        ball(arm.at(0.02), 0.0240, held, "bones"),
        limb([arm.at(0.03), arm.at(0.18), arm.at(0.55), arm.at(0.86), arm.at(0.97)], [0.0190, 0.0145, 0.0112, (0.0150, 0.0115), (0.0270, 0.0110)], held, "bones", wide=side, melt=0.010),
        limb([arm.end - 0.024 * side, arm.end, arm.end + 0.024 * side], [0.0130, 0.0105, 0.0125], held, "bones", melt=0.006),
    )


def forearms(build: Build) -> list[Form]:
    """Two bones side by side, the one with the elbow's knob behind."""
    arm = Span(build.at("lowerarm_l"), build.at("hand_l"))
    along = unit(arm.end - arm.start)
    side = unit(np.cross(along, (0, 0, 1)))
    held = "lowerarm_l"

    def bone(way: float, knobs: list[float]) -> Form:
        shares = (-0.06 if way > 0 else 0.05, 0.10, 0.50, 0.86, 0.96)
        spread = (0.010, 0.012, 0.016, 0.013, 0.011)
        return limb([arm.at(share) + way * off * side for share, off in zip(shares, spread)], knobs, held, "bones")

    return both(bone(1, [0.0125, 0.0125, 0.0078, 0.0084, 0.0088]), bone(-1, [0.0118, 0.0086, 0.0086, 0.0110, 0.0130]))


def hands(build: Build) -> list[Form]:
    """Open, a bone for each of the rig's; the moves close them."""
    wrist = build.at("hand_l")
    knuckles = {finger: build.at(f"{finger}_01_l") for finger in FINGERS}
    middle = np.mean(list(knuckles.values()), 0)
    across = unit(knuckles["index"] - knuckles["pinky"])
    # The wrist's small bones as one lump, reaching up to the forearm, so that no bend opens a gap there.
    found = [
        limb([wrist - 0.09 * (middle - wrist), wrist + 0.12 * (middle - wrist), wrist + 0.34 * (middle - wrist)], [(0.0150, 0.0090), (0.0210, 0.0100), (0.0230, 0.0085)], "hand_l", "bones", wide=across),
        *[ball(wrist + share * (middle - wrist) + way * 0.0150 * across, 0.0100, "hand_l", "bones", melt=0.006) for share in (0.08, 0.26) for way in (-1, 1)],
    ]
    for finger, knuckle in knuckles.items():
        joints = [knuckle, build.at(f"{finger}_02_l"), build.at(f"{finger}_03_l"), finger_tip(build, finger)]
        found += knuckled(np.array([wrist + 0.30 * (knuckle - wrist), knuckle]), 0.0044, 0.0074, "hand_l", "bones")
        found += [form for number, pair in enumerate(zip(joints, joints[1:]), 1) for form in knuckled(np.array(pair), 0.0042, 0.0068, f"{finger}_0{number}_l", "bones")]
    thumb = [wrist + 0.25 * (build.at("thumb_01_l") - wrist), *(build.at(f"thumb_0{number}_l") for number in (1, 2, 3)), finger_tip(build, "thumb")]
    for name, pair in zip(("hand_l", "thumb_01_l", "thumb_02_l", "thumb_03_l"), zip(thumb, thumb[1:])):
        found += knuckled(np.array(pair), 0.0048, 0.0076, name, "bones")
    return both(*found)


def finger_tip(build: Build, finger: str) -> np.ndarray:
    last = f"{finger}_03_l"
    return build.at(last) + FINGER_TIP * (build.tip(last) - build.at(last))


def thighs(build: Build) -> list[Form]:
    leg = Span(build.at("thigh_l"), build.at("calf_l"))
    held = "thigh_l"
    return both(
        ball(leg.at(0), 0.0250, held, "bones"),
        limb([leg.at(0.005), leg.at(0.070, 0.036, -0.004)], [0.0150, 0.0170], held, "bones", melt=0.008),
        ball(leg.at(0.050, 0.044, -0.008), (0.0160, 0.0190, 0.0240), held, "bones", melt=0.010),
        limb([leg.at(0.085, 0.036), leg.at(0.35, 0.018, 0.008), leg.at(0.68, 0.004, 0.008), leg.at(0.93)], [0.0170, 0.0145, 0.0150, (0.0290, 0.0190)], held, "bones", melt=0.012),
        *[ball(leg.at(0.965, way * 0.0210, -0.008), (0.0165, 0.0270, 0.0190), held, "bones", melt=0.008) for way in (-1, 1)],
    )


def shins(build: Build) -> list[Form]:
    leg = Span(build.at("calf_l"), build.at("foot_l"))
    held = "calf_l"
    return both(
        limb([leg.at(0.055), leg.at(0.14), leg.at(0.45, 0, 0.006), leg.at(0.84), leg.at(0.94)], [(0.0360, 0.0250), (0.0200, 0.0210), (0.0140, 0.0155), (0.0140, 0.0140), (0.0200, 0.0180)], held, "bones"),
        limb([leg.at(0.10, 0.032, -0.012), leg.at(0.17, 0.034, -0.012), leg.at(0.50, 0.034, -0.010), leg.at(0.86, 0.026, -0.008), leg.at(0.96, 0.025, -0.008)], [0.0105, 0.0070, 0.0064, 0.0080, 0.0110], held, "bones"),
        ball(leg.at(-0.01, 0, 0.034), (0.0185, 0.0095, 0.0205), held, "bones"),
    )


def feet(build: Build) -> list[Form]:
    ankle = build.at("foot_l") * (1, 1, 0)

    def there(out: float, ahead: float, high: float) -> np.ndarray:
        return ankle + (out, -ahead, high)

    found = [
        ball(there(0, 0, 0.0700), (0.0200, 0.0270, 0.0200), "foot_l", "bones"),
        limb([there(0.001, -0.010, 0.0500), there(0.002, -0.048, 0.0260)], [0.0200, 0.0220], "foot_l", "bones", melt=0.012),
        limb([there(0, 0.010, 0.0600), there(0, 0.056, 0.0440)], [(0.0220, 0.0170), (0.0290, 0.0130)], "foot_l", "bones", melt=0.014),
    ]
    for number, across in enumerate((-0.026, -0.011, 0.003, 0.016, 0.028)):
        thick = 1.35 if number == 0 else 1.0
        back = 0.010 * max(number - 1, 0)
        root, arch, tip = there(0.75 * across, 0.056, 0.0420), there(across, 0.118 - back, 0.0170), there(1.08 * across, 0.172 - 1.5 * back, 0.0090)
        found += [
            limb([root, there(0.86 * across, 0.087 - 0.5 * back, 0.0330), arch], [0.0072 * thick, 0.0054 * thick, 0.0088 * thick], "foot_l", "bones", rounds=3),
            limb([arch, there(1.04 * across, 0.146 - 1.25 * back, 0.0190), tip], [0.0080 * thick, 0.0060 * thick, 0.0060 * thick], "ball_l", "bones", rounds=3),
        ]
    return [trimmed(form, (0, 0, 0.0005), (0, 0, -1)) for form in both(*found)]


def under_clothes(build: Build) -> list[Form]:
    """The bones that clothes are to lie over: all but the hands and the skull."""
    return stouter([*vertebrae(build), *rib_cage({}), *shoulders(build), *pelvis(build), *upper_arms(build), *forearms(build), *thighs(build), *shins(build), *feet(build)])
