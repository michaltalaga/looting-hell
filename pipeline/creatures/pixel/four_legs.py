"""What every hound for pixel art is sculpted on: how it is measured, its legs, and its shapes set where they belong."""
from collections.abc import Sequence
from dataclasses import dataclass
from typing import ClassVar

import numpy as np
from forms import Form, ball, both, limb, placed
from paints import FUR
from proportions import Growth
from stand import Face, Mark, Sculpted, Stand

from rig import UPRIGHT

FUR_DARK, CLAW = "fur-dark", "claw"
LIFT = 14
"""How far its head is tipped back, in degrees."""
GROWTHS = (Growth("head", 1.35, 1.35, LIFT),)
HEAD_SIZE = 1.06


@dataclass
class OnFourLegs(Stand):
    """A hound is measured beside the dog whose bones it has, and its head is before it, not above it."""

    beside_the_dog: ClassVar[float] = 1.0
    """How large it is beside that dog."""

    def __post_init__(self) -> None:
        super().__post_init__()
        self.size = self.beside_the_dog

    @property
    def head_axes(self) -> np.ndarray:
        sine, cosine = np.sin(np.radians(LIFT)), np.cos(np.radians(LIFT))
        return np.array([[1, 0, 0], [0, cosine, sine], [0, -sine, cosine]], np.float32)

    def is_head(self, points: np.ndarray) -> np.ndarray:
        """Everything before the nape."""
        return points[:, 2] > self.bones["head"][0][2] - 0.10


def legs(tufted: bool = False) -> list[Form]:
    """All four, along the dog's own axes: to its left, behind it, and up; with tufts at the elbows and the haunches, or smooth."""
    fore = [
        limb([(0.075, -0.185, 0.500), (0.088, -0.165, 0.360), (0.088, -0.142, 0.265)], [(0.045, 0.075), (0.038, 0.050), (0.032, 0.036)], ("foreleg_up_L",), FUR, melt=0.03),
        limb([(0.088, -0.140, 0.270), (0.088, -0.195, 0.110), (0.088, -0.210, 0.050)], [0.034, 0.028, 0.032], ("foreleg_low_L",), FUR, melt=0.015),
        *([limb([(0.088, -0.130, 0.300), (0.090, -0.070, 0.275)], [0.026, 0.005], "foreleg_low_L", FUR_DARK)] if tufted else []),
        ball((0.089, -0.235, 0.034), (0.046, 0.058, 0.034), "forepaw_L", FUR),
        ball((0.089, -0.283, 0.020), (0.040, 0.026, 0.020), "forepaw_L", CLAW),
    ]
    hind = [
        ball((0.066, 0.262, 0.440), (0.052, 0.092, 0.120), ("hips", "thigh_L"), FUR, melt=0.03),
        limb([(0.080, 0.255, 0.400), (0.090, 0.203, 0.292)], [(0.046, 0.066), (0.036, 0.042)], ("thigh_L",), FUR, melt=0.03),
        limb([(0.090, 0.203, 0.292), (0.090, 0.345, 0.158)], [0.040, 0.027], ("shin_L",), FUR, melt=0.02),
        limb([(0.090, 0.354, 0.165), (0.090, 0.300, 0.045)], [0.027, 0.030], ("foot_L",), FUR, melt=0.01),
        *([limb([(0.092, 0.325, 0.420), (0.096, 0.400, 0.360)], [0.036, 0.006], "thigh_L", FUR_DARK)] if tufted else []),
        ball((0.089, 0.268, 0.034), (0.044, 0.056, 0.034), "foot_L", FUR),
        ball((0.089, 0.222, 0.020), (0.038, 0.024, 0.020), "foot_L", CLAW),
    ]
    return both(*fore, *hind)


def on_side(form: Form) -> Form:
    """A mark's form at the flank's skin, as if drawn on it from its side, whatever the flank's shape."""
    return form.but(distance=lambda points: form.distance(np.c_[np.sign(points[:, 0]) * 0.13, points[:, 1:]]), low=form.low - (0.2, 0, 0), high=form.high + (0.2, 0, 0))


def on_head(stand: Stand, clay: Sequence[Form], marks: Sequence[Mark], face: Face) -> Sculpted:
    """A head told along its own axes from its joint, set on the neck: to its left, up, and ahead."""
    on = lambda form: placed(form, stand.bones["head"][0], HEAD_SIZE, stand.head_axes)
    return Sculpted([on(form) for form in clay], [Mark(on(mark.form), mark.on, mark.facing, tone=mark.tone) for mark in marks], face)


def standing(stand: Stand, body: Sequence[Form], worn: Sequence[Form], marks: Sequence[Mark], head: Sculpted) -> Sculpted:
    """A hound: its body and the marks on it along the dog's own axes, and what is on its neck and its head where they are."""
    on = lambda form: placed(form, (0, 0, 0), stand.size, UPRIGHT.T)
    return Sculpted([*(on(form) for form in body), *worn, *head.forms], [*(Mark(on(mark.form), mark.on, tone=mark.tone) for mark in marks), *head.marks], head.face)
