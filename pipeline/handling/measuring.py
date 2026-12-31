"""How The Undertaker measures those who are off somewhere dangerous: a stick taller than anybody is stood beside them, his ledger is laid flat on their head for a level, and then he writes them down, the stick leant on his shoulder, or crosses them out again."""
from typing import Any

from chores import ASTRIDE
from motion import Drop, Moment, Move

FOOT = -1.15
"""Where the stick's foot is from the hand's grip on it, in metres, as it is made (`BELOW` in `pipeline/camp/measuring.py`)."""
UPRIGHT: dict[str, Any] = {"along": (0, 1, 0), "up": (0, 0, -1)}

UNDER_HIS_ARM: dict[str, Any] = {"left_at": (0.275, -0.44, 0.10), "left_along": (0.02, 0.35, 0.94), "left_up": (1, 0, 0)}
"""The ledger shut, held to his side by its lower edge."""
WAITING = Moment(0, grip=(-0.36, -0.20, 0.18), stands=1, head=(0, 4, 0), **UPRIGHT, **UNDER_HIS_ARM)
"""The stick stood at his side."""
BORNE = Moment(0, grip=(-0.27, -0.26, 0.24), slide=-0.22, head=(0, 6, 0), **UPRIGHT, **UNDER_HIS_ARM)
"""The stick carried upright, a hand's breadth over the ground."""

HIGHEST, LOWEST = 2.00, 1.56
"""Between which heights the ledger comes down over a head, in metres; the game stops it where the head is (`presentation/muster/measuring/`)."""
COMES_DOWN = 1.6
"""How long that takes, in seconds."""


def laid(at: float, high: float, ahead: float, **body: Any) -> Moment:
    """The ledger held out level, so high and so far ahead, over whoever stands well before his left shoulder, and the stick upright beside them. He leans over to them, as their packs and weapons keep him off."""
    lift = (high - LOWEST) / (HIGHEST - LOWEST)
    return Moment(at, grip=(-0.15, 1.20, 0.46), stands=1, left_at=(0.22, high, ahead), left_along=(-0.95, 0, 0.31), left_up=(0, 1, 0), from_ground=1, hips=(0, -0.02 + 0.05 * lift, 0.11), chest=(-10, 17 - 9 * lift, 4 * lift), head=(22, -8 - 10 * lift, 0), **UPRIGHT, **ASTRIDE, **body)


MEASURED = (laid(0, HIGHEST, 0.49), laid(COMES_DOWN / 2, (HIGHEST + LOWEST) / 2, 0.59), laid(COMES_DOWN, LOWEST, 0.61))

LEANT = Drop(-1.0, -0.5, (-0.20, 1.12, 0.17), (0.10, 1, -0.10), (0, -0.10, -1))
"""The stick stands by itself all the while, against his shoulder."""
PAGE: dict[str, Any] = {"left_along": (-0.15, 0.55, 0.85), "left_up": (0, 0.85, -0.55)}
"""The ledger open before him, tipped to his face."""


def writing(at: float, across: float, down: float, off: float = 0.0, **body: Any) -> Moment:
    """The right hand on the page, so far along a line and so far down it, or that much off it."""
    said: dict[str, Any] = {"chest": (4, 8, 0), "head": (-6, 26, 0)} | body
    return Moment(at, grip=(0.10 - across, 1.18 - 0.55 * down + off, 0.36 - 0.85 * down - 0.5 * off), along=(0.35, 0.85, -0.35), up=(0, 0.4, 0.9), left_at=(0.23, 1.08, 0.30), from_ground=1, **PAGE, **ASTRIDE, **said)


LINE_TAKES, LETTERS = 1.7, 6
WRITTEN = (
    *(writing(line * LINE_TAKES + LINE_TAKES * step / (LETTERS + 1), 0.026 * step, 0.03 * line, 0.012 * (step % 2)) for line in range(2) for step in range(LETTERS + 1)),
    # A look at what he has written, and at whom.
    writing(2 * LINE_TAKES + 0.35, 0.10, 0.06, 0.09, head=(-4, 22, 0)),
    writing(2 * LINE_TAKES + 1.0, 0.10, 0.06, 0.09, head=(26, 4, 0), chest=(0, 2, 0)),
)
CROSSED_OUT = (
    writing(0, 0.02, 0.0, 0.10, head=(16, 6, 0), chest=(0, 2, 0)),
    writing(0.55, 0.0, 0.0, 0.03),
    writing(0.75, 0.0, 0.03),
    writing(0.95, 0.20, -0.02, chest=(-6, 12, 0)),
    writing(1.25, 0.20, 0.03, 0.05),
    writing(1.40, 0.20, 0.03),
    writing(1.60, 0.0, -0.02, chest=(8, 12, 0)),
    # And the sigh over it.
    writing(2.1, 0.06, 0.0, 0.09, chest=(0, -4, 0), head=(0, -4, 0)),
    writing(2.7, 0.08, 0.05, 0.03, chest=(0, 14, 0), head=(0, 26, 4)),
    writing(3.3, 0.08, 0.05, 0.03, chest=(0, 13, 0), head=(-4, 24, 4)),
)

HELD: dict[str, Any] = {"one_hand": True, "lays": True, "blade": False, "foot": FOOT, "follows": 0}
AT_WORK: dict[str, Any] = {"still": True, "keeps_head": 0.4} | HELD
MOVES = {
    "measure-stand": Move((WAITING,), "idle", **HELD),
    "measure-walk": Move((BORNE,), "walk", stride=0.9, **HELD),
    "measure": Move(MEASURED, "idle", seconds=COMES_DOWN, loops=False, **AT_WORK),
    "write-down": Move(WRITTEN, "idle", seconds=2 * LINE_TAKES + 1.5, drops=LEANT, closed=0.85, **AT_WORK),
    "cross-out": Move(CROSSED_OUT, "idle", seconds=3.6, loops=False, drops=LEANT, closed=0.85, **AT_WORK),
}
