"""What a figure for pixel art is sculpted on: its joints, already in the proportions that show at a few dozen pixels, and
the few things every piece asks of them."""
from dataclasses import dataclass, field
from typing import cast

import numpy as np
from forms import Form
from skeleton import Skeleton

MAN_HIGH = 1.624
"""How high a man's head joint is, in metres: pieces are sculpted to a man's size and made as much smaller as the figure is."""
HEAD_SIZE = 1.06
"""How large every head is beside what it was sculpted as."""
HEAD_LIFT = -0.045
"""How much higher than its joint a person's head is set, in metres: lower, as its chin is sculpted level with the joint and in full
quality lies under it, so a head set on the joint stands on a neck three times as long as there."""
CHIN_UNDER = 0.024
"""How far under where a person's head is set its chin and jaw reach, in metres."""
LOOKS_UP = np.radians(20)
"""How far a head is tipped back, so that a camera above it sees the face."""


@dataclass
class Stand:
    skeleton: Skeleton
    stout: float
    """How stout the figure is, 0 to 1."""
    worn: frozenset[str] = frozenset()
    """The names of all it wears, for what is worn over something."""
    fleshless: bool = False
    """All bones, under whatever it wears."""
    woman: bool = False
    """A woman's waist, bust and face, or a man's."""
    head_lift: float = 0.0
    """How much higher its head is set than the joint, in metres, so that as much of the neck shows under it as should."""
    chin_under: float = 0.0
    """How far under where the head is set its chin and jaw reach, in metres."""
    size: float = field(init=False)
    """How large the figure is beside a man."""
    bones: dict[str, tuple[np.ndarray, np.ndarray]] = field(init=False)

    def __post_init__(self) -> None:
        self.bones = self.skeleton.lines()
        self.size = self.bones["head"][0][1] / MAN_HIGH

    def at(self, bone: str, x: float = 0, y: float = 0, z: float = 0) -> np.ndarray:
        """A joint's place, moved by this much of a man's metres: to the figure's left, up, and ahead."""
        return self.bones[bone][0] + self.size * np.array([x, y, z])

    def between(self, one: str, other: str, share: float, x: float = 0, y: float = 0, z: float = 0) -> np.ndarray:
        return self.bones[one][0] * (1 - share) + self.bones[other][0] * share + self.size * np.array([x, y, z])

    def metres[*Lengths](self, *lengths: *Lengths) -> tuple[*Lengths]:
        """As many of a man's metres on this figure."""
        return cast("tuple[*Lengths]", tuple(self.size * cast(float, length) for length in lengths))

    @property
    def head_at(self) -> np.ndarray:
        """Where the head is set on the neck."""
        return self.bones["head"][0] + np.array([0, self.head_lift, 0])

    @property
    def head_axes(self) -> np.ndarray:
        """The head's own axes as columns: to its left, up its neck, and ahead of its face."""
        sine, cosine = np.sin(LOOKS_UP), np.cos(LOOKS_UP)
        return np.array([[1, 0, 0], [0, cosine, sine], [0, -sine, cosine]], np.float32)

    def is_head(self, points: np.ndarray) -> np.ndarray:
        """Which of these points are the head's, which is kept finer than the rest."""
        return points[:, 1] > self.head_at[1] - self.chin_under

    def on_head(self, spot: tuple[float, float, float]) -> np.ndarray:
        """Where a spot measured along the head's own axes from its joint is; heads are as large on everyone, as a face needs its pixels."""
        return self.head_at + HEAD_SIZE * self.head_axes @ np.asarray(spot, float)


@dataclass(frozen=True)
class Mark:
    """Paint without clay: colours the skin within a form, where it is painted with one of these, if any are named."""

    form: Form
    on: tuple[str, ...] = ()
    facing: tuple[float, float, float] | None = None
    """The way the skin must face, more or less, to take it."""
    tone: int = 0
    """How many tones darker or lighter it makes the paint there, in place of its own: a fold, a lock of hair, a glint. Only a figure painted in tones shows it."""


@dataclass(frozen=True)
class Face:
    """The eyes, which the game draws itself on whole pixels: the middles of both along the head's axes from its joint, and how large they are."""

    eyes: tuple[float, float, float]
    size: tuple[float, float]
    ink: str
    white: str | None = None
    """The colour of the eyes' whites, seen from near, for those that have any."""
    iris: str | None = None
    """That of the ring round their pupils, seen from nearer still."""


@dataclass
class Sculpted:
    """What a piece adds to a figure."""

    forms: list[Form] = field(default_factory=list)
    marks: list[Mark] = field(default_factory=list)
    face: Face | None = None
    pieces: list[str] = field(default_factory=list)
    """The piece each form is of, where the model is to say so."""

    @property
    def look(self) -> Face:
        """The face of what has one, as a head does."""
        assert self.face, "these shapes have no face"
        return self.face
