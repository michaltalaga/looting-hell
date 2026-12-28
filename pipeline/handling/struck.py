"""What everyone does whom a blow wounds, whatever they hold: thrown back a step, folded over the wound, and up again. The
library's own is a twitch of the head, which nobody sees from as high as a battle is looked at."""
from dataclasses import replace
from typing import Any

from motion import Moment, Move

SECONDS = 0.8
"""How long it lasts. The blow is at its start, so it is at its strongest a moment later."""


def hit(rest: Moment, thrown: Moment, folded: Moment, **held: Any) -> Move:
    """From rest and back: `thrown` and `folded` say what the hands do as the blow throws the body back and as it folds over the wound."""
    return Move(
        (
            rest,
            replace(thrown, at=0.10, hips=(0, -0.03, -0.12), chest=(16, -30, 6), head=(10, -24, 0), left_foot=(0, 0, 0), right_foot=(-0.02, 0.07, -0.16)),
            replace(thrown, at=0.22, hips=(0, -0.10, -0.27), chest=(12, -12, 4), head=(4, -6, 0), left_foot=(0, 0, 0), right_foot=(-0.04, 0, -0.44)),
            replace(folded, at=0.38, hips=(0, -0.15, -0.28), chest=(-6, 34, 0), head=(0, 18, 0), left_foot=(0, 0, 0), right_foot=(-0.04, 0, -0.44)),
            replace(folded, at=0.52, hips=(0, -0.12, -0.22), chest=(-4, 26, 0), head=(0, 10, 0), left_foot=(0, 0, 0), right_foot=(-0.04, 0, -0.44)),
            replace(rest, at=0.68, hips=(0, -0.05, -0.08), chest=(0, 10, 0), right_foot=(-0.02, 0.06, -0.18)),
            replace(rest, at=SECONDS),
        ),
        "idle",
        seconds=SECONDS,
        still=True,
        follows=0.6,
        loops=False,
        keeps_head=0.4,
        **held,
    )
