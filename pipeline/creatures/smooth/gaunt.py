"""What every starved hound has, on the dog's bones and in the dog's size: a barrel of ribs with a spine that stands up along
its back, and thin legs with their paws."""
from typing import Any

import numpy as np
from forms import Form, ball, both, facing, limb

HIDE = "coat"
"""The name of the paint all of it wears."""


def barrel() -> list[Form]:
    """Its body from the breast to the loins, every rib and every knob of the spine showing."""
    back: dict[str, Any] = {"grain": (0, 1, -0.25)}
    spine = [(0, -0.150, 0.590), (0, 0.020, 0.565), (0, 0.170, 0.552), (0, 0.300, 0.540)]
    ribs = []
    for number in range(8):
        root = -0.215 + 0.041 * number
        deep = float(np.interp(number, (0, 3, 7), (0.355, 0.372, 0.440)))
        wide = float(np.interp(number, (0, 3, 7), (0.076, 0.096, 0.070)))
        ribs.append(limb([(0.022, root, 0.640 - 0.008 * number), (0.80 * wide, root + 0.012, 0.600 - 0.008 * number), (wide, root + 0.004, 0.515), (0.82 * wide, root - 0.020, 0.425), (0.36 * wide, root - 0.040, deep)], [0.0060, 0.0100, 0.0110, 0.0100, 0.0060], ("chest", "spine"), HIDE, melt=0.009, **back))
    return [
        ball((0, -0.095, 0.505), (0.090, 0.205, 0.142), ("chest", "spine"), HIDE, facing((0, 1, 0.16)), **back),
        limb(spine, [(0.074, 0.088), (0.064, 0.066), (0.045, 0.050), (0.056, 0.060)], ("chest", "spine", "hips"), HIDE, melt=0.050, **back),
        ball((0, -0.165, 0.645), (0.046, 0.100, 0.050), "chest", HIDE, facing((0, 1, -0.15)), melt=0.045, **back),
        ball((0, -0.262, 0.500), (0.058, 0.070, 0.090), "chest", HIDE, melt=0.045, grain=(0, 0.4, -1)),
        ball((0, 0.285, 0.515), (0.066, 0.080, 0.070), "hips", HIDE, melt=0.045, grain=(0, 0.6, -0.6)),
        # The knobs of its spine, standing up along the back.
        *[ball((0, along, float(np.interp(along, (-0.24, -0.15, 0.02, 0.17, 0.30), (0.690, 0.692, 0.634, 0.604, 0.602)))), (0.013, 0.015, 0.015), ("chest", "spine", "hips"), HIDE, melt=0.012, **back) for along in np.arange(-0.10, 0.32, 0.045)],
        *both(
            *ribs,
            ball((0.046, 0.232, 0.572), (0.024, 0.036, 0.026), "hips", HIDE, facing((0.3, 1, -0.3)), melt=0.018, **back),
            limb([(0.036, -0.120, 0.660), (0.070, -0.170, 0.590), (0.080, -0.215, 0.490)], [(0.034, 0.016), (0.030, 0.016), (0.022, 0.018)], "chest", HIDE, wide=(0, 1, 0), melt=0.018, grain=(0, 0.5, -1)),
        ),
    ]


def legs() -> list[Form]:
    down: dict[str, Any] = {"grain": (0, 0, -1)}
    fore = [
        ball((0.074, -0.180, 0.500), (0.034, 0.060, 0.112), "chest", HIDE, facing((0, 1, 0.35)), melt=0.035, **down),
        limb([(0.083, -0.185, 0.440), (0.088, -0.165, 0.350), (0.088, -0.142, 0.265)], [(0.035, 0.052), (0.028, 0.039), (0.022, 0.027)], ("foreleg_up_L",), HIDE, melt=0.040, **down),
        limb([(0.088, -0.140, 0.270), (0.088, -0.165, 0.190), (0.088, -0.197, 0.098), (0.088, -0.208, 0.060)], [(0.023, 0.028), (0.0175, 0.021), (0.0175, 0.0190), (0.0220, 0.0230)], ("foreleg_low_L",), HIDE, melt=0.018, **down),
        ball((0.088, -0.118, 0.280), (0.015, 0.018, 0.022), "foreleg_low_L", HIDE, melt=0.014, **down),
    ]
    hind = [
        ball((0.064, 0.262, 0.440), (0.042, 0.084, 0.115), ("hips", "thigh_L"), HIDE, facing((0, 1, 0.45)), melt=0.040, **down),
        limb([(0.080, 0.265, 0.440), (0.090, 0.225, 0.350), (0.090, 0.203, 0.292)], [(0.036, 0.066), (0.030, 0.044), (0.024, 0.031)], ("thigh_L",), HIDE, melt=0.035, **down),
        limb([(0.090, 0.203, 0.292), (0.090, 0.268, 0.228), (0.090, 0.340, 0.158)], [(0.024, 0.033), (0.019, 0.027), (0.0135, 0.0170)], ("shin_L",), HIDE, melt=0.022, grain=(0, 0.7, -0.7)),
        limb([(0.090, 0.354, 0.168), (0.090, 0.330, 0.105), (0.090, 0.300, 0.045)], [(0.0145, 0.0200), (0.0145, 0.0160), (0.0190, 0.0200)], ("foot_L",), HIDE, melt=0.012, **down),
    ]
    return both(*fore, *hind, *paw(-0.232, "forepaw_L"), *paw(0.270, "foot_L"))


TOES = [(-0.025, 0.008), (-0.009, -0.008), (0.009, -0.008), (0.025, 0.008)]


def paw(ahead: float, bone: str) -> list[Form]:
    pad = ball((0.089, ahead + 0.010, 0.030), (0.030, 0.038, 0.026), bone, HIDE, melt=0.014, grain=(0, -1, -0.4))
    return [pad, *[ball((0.089 + side, ahead - 0.034 + back, 0.020), (0.0112, 0.0270, 0.0185), bone, HIDE, melt=0.004, grain=(0, -1, -0.4)) for side, back in TOES]]


def claws() -> tuple[list, list[float], list[str]]:
    lines, bones = [], []
    for ahead, bone in ((-0.232, "forepaw"), (0.270, "foot")):
        for side, name in ((1, "L"), (-1, "R")):
            for across, back in TOES:
                at = np.array((side * (0.089 + across), ahead - 0.054 + back, 0.024))
                lines.append([at, at + (0, -0.018, 0.002), at + (0, -0.033, -0.022)])
                bones.append(f"{bone}_{name}")
    return lines, [0.0078] * len(lines), bones
