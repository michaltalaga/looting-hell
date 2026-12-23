"""What a figure for pixel art is sculpted on: its joints, already in the proportions that show at a few dozen pixels, and
the few things every piece asks of them."""
import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

PIPELINE = Path(__file__).parent.parent
sys.path[:0] = [str(PIPELINE / folder) for folder in ("pixel", "sculpt", "dressed")]
from forms import Form
from skeleton import Skeleton

MAN_HIGH = 1.624
"""How high a man's head joint is, in metres: pieces are sculpted to a man's size and made as much smaller as the figure is."""
LAST_BONE = 0.08
"""How long a bone with nothing after it is taken to be, in metres."""
HEAD_SIZE = 1.06
"""How large every head is beside what it was sculpted as."""
LOOKS_UP = np.radians(20)
"""How far a head is tipped back, so that a camera above it sees the face."""


@dataclass
class Stand:
    skeleton: Skeleton
    stout: float
    """How stout the figure is, 0 to 1."""
    worn: frozenset[str] = frozenset()
    """The names of all it wears, for what is worn over something."""
    size: float = field(init=False)
    """How large the figure is beside a man."""
    bones: dict[str, tuple[np.ndarray, np.ndarray]] = field(init=False)

    def __post_init__(self) -> None:
        places = {name: self.skeleton.place_of(joint)[:3, 3] for joint, name in enumerate(self.skeleton.names)}
        self.size = places["head"][1] / MAN_HIGH
        self.bones = {name: (place, self.end_of(name, places)) for name, place in places.items()}

    def end_of(self, name: str, places: dict[str, np.ndarray]) -> np.ndarray:
        node = self.skeleton.joints[self.skeleton.names.index(name)]
        after = [places[each] for child in self.skeleton.nodes[node].get("children", []) if (each := self.skeleton.nodes[child]["name"]) in places and not each.startswith("socket")]
        return np.mean(after, 0) if after else places[name] + self.skeleton.place_of(self.skeleton.names.index(name))[:3, 1] * LAST_BONE

    def at(self, bone: str, x: float = 0, y: float = 0, z: float = 0) -> np.ndarray:
        """A joint's place, moved by this much of a man's metres: to the figure's left, up, and ahead."""
        return self.bones[bone][0] + self.size * np.array([x, y, z])

    def between(self, one: str, other: str, share: float, x: float = 0, y: float = 0, z: float = 0) -> np.ndarray:
        return self.bones[one][0] * (1 - share) + self.bones[other][0] * share + self.size * np.array([x, y, z])

    def metres(self, *lengths: float) -> tuple[float, ...]:
        return tuple(self.size * length for length in lengths)

    @property
    def head_axes(self) -> np.ndarray:
        """The head's own axes as columns: to its left, up its neck, and ahead of its face."""
        sine, cosine = np.sin(LOOKS_UP), np.cos(LOOKS_UP)
        return np.array([[1, 0, 0], [0, cosine, sine], [0, -sine, cosine]], np.float32)

    def on_head(self, spot: tuple[float, float, float]) -> np.ndarray:
        """Where a spot measured along the head's own axes from its joint is; heads are as large on everyone, as a face needs its pixels."""
        return self.bones["head"][0] + HEAD_SIZE * self.head_axes @ np.asarray(spot, float)


@dataclass(frozen=True)
class Mark:
    """Paint without clay: colours the skin within a form, where it is painted with one of these, if any are named."""

    form: Form
    on: tuple[str, ...] = ()
    facing: tuple[float, float, float] | None = None
    """The way the skin must face, more or less, to take it."""


@dataclass(frozen=True)
class Face:
    """The eyes, which the game draws itself on whole pixels: the middles of both along the head's axes from its joint, and how large they are."""

    eyes: tuple[float, float, float]
    size: tuple[float, float]
    ink: str


@dataclass
class Sculpted:
    """What a piece adds to a figure."""

    forms: list[Form] = field(default_factory=list)
    marks: list[Mark] = field(default_factory=list)
    face: Face | None = None
