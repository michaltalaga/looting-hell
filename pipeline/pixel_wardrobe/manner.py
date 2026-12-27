"""The ways a dressed figure is sculpted for pixel art: for a battle, where it is a few dozen pixels tall, or clearer, for
where it stands large before the viewer too."""
from collections.abc import Callable, Mapping
from dataclasses import dataclass

from stand import Sculpted, Stand

from clear_heads import CHIN_UNDER, HEAD_LIFT
from clear_tools import CLEAR_TOOLS
from clearer import CLEARER
from for_pixels import PICTURE, TRIANGLES
from pieces import PIECES
from tools import TOOLS, Part


@dataclass(frozen=True)
class Manner:
    pieces: Mapping[str, tuple[Callable[[Stand], Sculpted], str | None]]
    """Each piece's shapes, and the paint that takes its dye."""
    held: Mapping[str, Callable[[], list[Part]]]
    """What is held, by its name."""
    head_lift: float = 0.0
    chin_under: float = 0.0
    triangles: int = TRIANGLES
    picture: int = PICTURE
    """The side of its picture, in points."""
    shaded: bool = False
    """Whether each colour is painted in tones, by how the light falls, with lines where one thing lies on another."""


FOR_BATTLE = Manner(PIECES, TOOLS)
CLEAR = Manner(CLEARER, {**TOOLS, **CLEAR_TOOLS}, HEAD_LIFT, CHIN_UNDER, triangles=6500, picture=768, shaded=True)
