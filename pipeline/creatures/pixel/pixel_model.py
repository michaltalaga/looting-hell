"""A creature sculpted a second time for pixel art: a few large shapes in flat colours, a big head, on the same bones."""
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

from draped import within
from for_pixels import KEYS_A_SECOND
from forms import Form, ball
from moves import write_clip
from paints import IRON
from pixel_figure import write_shapes
from proportions import GROWN, Growth, grown
from stand import Sculpted, Stand

from rig import Stance

FRONT, BACK = (0, 0, 1), (0, 0, -1)


@dataclass(frozen=True)
class Pixels:
    """A creature's shapes for pixel art, in its own colours."""

    shapes: Callable[[Stand], Sculpted]
    colours: dict[str, str]
    growths: Sequence[Growth] = tuple(GROWN)
    stand: Callable[..., Stand] = Stand


def write_pixels(pixels: Pixels, stance: Stance, path: Path) -> int:
    """Writes the model and gives its triangles."""
    skeleton = grown(stance.skeleton(), [], pixels.growths)[0]
    stand = pixels.stand(skeleton, 0.0)
    moves = stance.clips(skeleton)
    return write_shapes(pixels.shapes(stand), stand, pixels.colours, lambda writer: [write_clip(writer, name, keys, skeleton.nodes, seconds, KEYS_A_SECOND, stance.rig.hips) for name, (keys, seconds) in moves.items()], path)


def beads(places: Sequence[Sequence[float]], size: float, bones: str | tuple[str, ...]) -> list[Form]:
    """A chain, whose links are too small to draw: a bead for each."""
    return [ball(place, size, bones, IRON) for place in places]


def torn(form: Form, *holes: Form) -> Form:
    """A form with what lies in the holes gone."""
    return within(form, *(lambda points, hole=hole: -hole.distance(points) for hole in holes))
