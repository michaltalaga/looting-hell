"""The builds that pieces are made for: a woman's, a man's and a skeleton's bones, and what sets them apart."""
from collections.abc import Mapping
from dataclasses import dataclass, field

import numpy as np

from forms import Clay, Form, Vector, placed, unit
from weights import Bones, bone_shares

BONE_CHAIN = ("pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "head")
"""The bones the trunk bends along, from its seat to the head."""
FINGERS = ("index", "middle", "ring", "pinky")


@dataclass(frozen=True)
class Shape:
    """What the bones don't say of a build: the trunk's girth, and how thick its limbs are."""

    trunk: tuple[tuple[float, float, float, float], ...]
    """The trunk from its seat up: how high each ring is, half its width, how far back its middle is, and half its depth, in metres."""
    limbs: float
    """How thick arms and legs are beside a lean woman's."""
    shoulder: float
    """The shoulder's roundness, in metres."""
    chest: float
    """How far forward the chest stands off the ribs, in metres."""
    neck: tuple[float, float]
    """Half the neck's width and depth at its foot, in metres."""
    head: float
    """How large the head is beside a large man's."""
    woman: bool = False
    fleshless: bool = False
    """Nothing but bones: the trunk and limbs above are then how clothes hang on them, just clear of the bones."""
    moved: Mapping[str, tuple[float, float, float]] = field(default_factory=dict)
    """How far its joints on the left and in the middle are from those of the body whose bones it borrows, with all that hangs from each: along x, y and z, in metres. Those on the right mirror them."""


SHAPES = {
    "woman": Shape(
        trunk=((0.775, 0.120, -0.010, 0.080), (0.825, 0.146, -0.014, 0.094), (0.880, 0.138, -0.034, 0.086), (0.930, 0.118, -0.050, 0.074), (0.985, 0.106, -0.058, 0.070), (1.050, 0.113, -0.056, 0.075), (1.120, 0.126, -0.050, 0.082), (1.190, 0.125, -0.038, 0.080), (1.245, 0.098, -0.028, 0.062), (1.285, 0.060, -0.020, 0.046)),
        limbs=1.0, shoulder=0.041, chest=0.034, neck=(0.0405, 0.0435), head=0.96, woman=True,
    ),
    "man": Shape(
        trunk=((0.915, 0.125, -0.006, 0.092), (0.970, 0.150, -0.016, 0.104), (1.030, 0.146, -0.030, 0.098), (1.090, 0.136, -0.040, 0.092), (1.150, 0.132, -0.038, 0.091), (1.225, 0.142, -0.030, 0.100), (1.310, 0.158, -0.026, 0.108), (1.385, 0.152, -0.016, 0.098), (1.440, 0.118, -0.010, 0.076), (1.485, 0.070, -0.008, 0.056)),
        limbs=1.18, shoulder=0.056, chest=0.018, neck=(0.0570, 0.0590), head=1.03,
    ),
    "skeleton": Shape(
        trunk=((0.900, 0.135, 0.008, 0.078), (0.980, 0.156, 0.010, 0.092), (1.050, 0.146, 0.012, 0.094), (1.120, 0.126, 0.012, 0.094), (1.225, 0.158, 0.000, 0.122), (1.310, 0.160, 0.000, 0.120), (1.385, 0.148, 0.004, 0.108), (1.440, 0.116, 0.004, 0.086), (1.485, 0.066, 0.000, 0.060)),
        limbs=0.80, shoulder=0.046, chest=0.0, neck=(0.0460, 0.0480), head=1.08, fleshless=True,
        # Hunched, the skull hanging forward.
        moved={"neck_01": (0, -0.040, -0.012), "head": (0, -0.030, -0.018), "clavicle_l": (0, -0.018, -0.012)},
    ),
}
"""A skeleton stands on the man's bones."""


@dataclass(frozen=True)
class Build:
    name: str
    bones: Bones
    shape: Shape

    def at(self, bone: str) -> np.ndarray:
        """Where a bone starts."""
        return self.bones[bone][0]

    def tip(self, bone: str) -> np.ndarray:
        return self.bones[bone][1]

    def between(self, one: str, other: str, share: float) -> np.ndarray:
        """A place part of the way from where one bone starts to where another does."""
        return self.at(one) + share * (self.at(other) - self.at(one))

    @property
    def man(self) -> bool:
        return not self.shape.woman

    @property
    def tall(self) -> float:
        """How tall it is beside the man."""
        return float(self.at("head")[2]) / 1.624

    def ring(self, high: float) -> tuple[float, float, float]:
        """Half the trunk's width, how far back its middle is and half its depth, at a height."""
        rings = np.array(self.shape.trunk)
        half, middle, deep = (float(np.interp(high, rings[:, 0], rings[:, column])) for column in (1, 2, 3))
        return half, middle, deep

    @property
    def head(self) -> "HeadPlace":
        size = self.shape.head
        return HeadPlace(self.at("head") + size * np.array((0, -0.006, 0.055), np.float32), size)

    @property
    def neck_ring(self) -> tuple[np.ndarray, np.ndarray]:
        """Where every head ends and every body's neck does: the ring's middle, and which way is up the neck."""
        return self.at("neck_01"), unit(self.at("head") - self.at("neck_01"))


@dataclass(frozen=True)
class HeadPlace:
    """Where a build's head is: heads are made about their own middle, between the eyes and the back of the skull, as large as a large man's."""

    at: np.ndarray
    size: float

    def put(self, forms: list[Form]) -> list[Form]:
        return [placed(form, self.at, self.size) for form in forms]

    def own(self, points: np.ndarray) -> np.ndarray:
        """Points of the build as a head's own."""
        return (points - self.at) / self.size

    def there(self, place: Vector) -> np.ndarray:
        return self.at + self.size * np.array(place, np.float32)


def build_of(name: str, bones: Bones) -> Build:
    return Build(name, bones, SHAPES[name])


def follows(clay: Clay, bones: Bones):
    """Moves cloth as the skin of `clay` under it moves: how much each point follows each of all the bones."""
    return lambda points: bone_shares(clay, points, bones, False)[1]
