"""The ways a dressed figure is sculpted for pixel art: for a battle, where it is a few dozen pixels tall, or clearer, for
where it stands large before the viewer too."""
from collections.abc import Callable, Mapping
from dataclasses import dataclass

from stand import Sculpted, Stand

from clearer import CLEARER, HEAD_LIFT
from for_pixels import PICTURE, TRIANGLES
from pieces import PIECES


@dataclass(frozen=True)
class Manner:
    pieces: Mapping[str, tuple[Callable[[Stand], Sculpted], str | None]]
    """Each piece's shapes, and the paint that takes its dye."""
    head_lift: float = 0.0
    triangles: int = TRIANGLES
    picture: int = PICTURE
    """The side of its picture, in points."""
    shaded: bool = False
    """Whether what little sky reaches is painted darker."""


FOR_BATTLE = Manner(PIECES)
CLEAR = Manner(CLEARER, HEAD_LIFT, triangles=1600, picture=512, shaded=True)
