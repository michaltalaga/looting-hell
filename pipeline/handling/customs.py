"""What goes on at the desk of Hell's customs (`pipeline/camp/customs.py`): whoever sits there nods off or goes through their papers while nobody is to be asked anything, waits with the stamp in their hand and brings it down; those before the desk look at the sky, as they have nothing to declare, whatever they have in their arms."""
from dataclasses import replace
from typing import Any

from motion import Moment, Move, Way

SITS = "sit"
"""The camp's own move that these at the desk are made on top of."""
TOP = 0.735
"""How high the desk is over the feet of whoever sits there, in metres: 4 cm less than it was made, as whatever stands in the camp stands that deep in the ground."""
FACE = 0.135
"""How far under the hand the face of the stamp is (`pipeline/wardrobe/stamps.py`)."""
STAMPED: Way = (-0.03, TOP + FACE + 0.015, 0.35)
"""Where the hand is as the stamp is on the form."""
STAMPS_AT = 0.72
"""When it comes down there, in seconds; the game goes by the same (`presentation/afterBattle/troupe/acts.ts`)."""


FLAT: Way = (0.21, TOP + 0.045, 0.27)
"""Where the left hand lies on the desk."""


def at_desk(at: float, hand: Way, tipped: Way = (0.0, 1.0, 0.0), chest: Way = (0, 12, 0), head: Way = (0, -8, 0), left: Way = FLAT) -> Moment:
    """The right hand here with the stamp in it, whose handle points that way; the left one flat on the desk, or here."""
    return Moment(at, grip=hand, along=tipped, up=(0, 0, -1), left_at=left, left_along=(-0.92, 0.12, 0.38), from_ground=1, chest=chest, head=head)


WAITS: Way = (-0.19, TOP + FACE + 0.015, 0.27)
"""The stamp stands on the desk beside the form."""
LIFTED: Way = (-0.17, 1.42, 0.20)

DESK_MOVES = {
    # From one of them to the next, as slowly as only somebody can who is paid by the hour.
    "at-desk": Move(
        (
            at_desk(0.0, WAITS, head=(-16, -8, 0)),
            at_desk(1.1, WAITS, head=(-14, -9, 3)),
            at_desk(1.9, WAITS, head=(12, -9, 0)),
            at_desk(3.0, WAITS, head=(15, -7, -3)),
            at_desk(3.6, WAITS, head=(2, 10, 0), chest=(0, 15, 0)),
            at_desk(4.2, WAITS, head=(0, 11, 0), chest=(0, 15, 0)),
        ),
        SITS,
        seconds=5.0,
        still=True,
        follows=0,
        one_hand=True,
    ),
    "stamp": Move(
        (
            at_desk(0.0, WAITS, head=(0, 4, 0)),
            at_desk(0.34, LIFTED, (0.10, 0.94, -0.30), chest=(-9, -2, 0), head=(4, 8, 0)),
            at_desk(0.56, LIFTED, (0.10, 0.94, -0.30), chest=(-10, -4, 0), head=(4, 10, 0)),
            at_desk(STAMPS_AT, STAMPED, chest=(8, 24, 0), head=(-2, 12, 0)),
            at_desk(1.15, STAMPED, chest=(7, 23, 0), head=(-2, 12, 0)),
            at_desk(1.45, (-0.12, 1.02, 0.30), chest=(2, 15, 0), head=(0, 6, 0)),
            at_desk(1.80, WAITS, head=(-4, -6, 0)),
        ),
        SITS,
        seconds=1.8,
        still=True,
        loops=False,
        follows=0,
        one_hand=True,
    ),
}

DONE = TOP + 0.085
"""How high the forms are that are filled in, on the left of whoever sits there."""
NOD_OFF = "desk-doze"
DO_PAPERS = "desk-papers"


def leafs(at: float, up: float, tilt: float = 0) -> Moment:
    """The left hand on the forms that are done, lifted so far off them, the eyes on it."""
    return at_desk(at, WAITS, chest=(14, 15, 0), head=(26, 16, tilt), left=(0.35, DONE + 0.045 + up, 0.30))


def reads(at: float, aside: float, line: float) -> Moment:
    """The left hand on the form in the middle, the nose over it: so far along a line, and so far down the page."""
    return at_desk(at, WAITS, chest=(2, 24, 0), head=(-6 + aside * 90, 18, 0), left=(0.03 + aside, TOP + 0.045, 0.42 - line))


IDLE_MOVES = {
    # The head sinks in three goes, each deeper, until its own weight wakes them; they look round whether anybody saw it.
    NOD_OFF: Move(
        (
            at_desk(0.0, WAITS, head=(0, 6, 2), chest=(0, 14, 0)),
            at_desk(1.3, WAITS, head=(0, 24, 5), chest=(0, 19, 2)),
            at_desk(1.7, WAITS, head=(0, 17, 4), chest=(0, 18, 2)),
            at_desk(3.0, WAITS, head=(-3, 36, 9), chest=(0, 27, 3)),
            at_desk(3.4, WAITS, head=(-3, 30, 8), chest=(0, 26, 3)),
            at_desk(5.0, WAITS, head=(-5, 50, 13), chest=(0, 36, 5)),
            at_desk(6.6, WAITS, head=(-5, 52, 13), chest=(0, 38, 5)),
            at_desk(6.85, WAITS, head=(0, -20, 0), chest=(0, 4, 0)),
            at_desk(7.3, WAITS, head=(-20, -10, 0), chest=(0, 8, 0)),
            at_desk(8.0, WAITS, head=(20, -9, 0), chest=(0, 9, 0)),
            at_desk(8.6, WAITS, head=(8, -4, 1), chest=(0, 11, 0)),
        ),
        SITS,
        seconds=9.6,
        still=True,
        follows=0,
        one_hand=True,
    ),
    # Through those that are done, one of them read line by line, and back on the pile, which is patted straight.
    DO_PAPERS: Move(
        (
            leafs(0.0, 0.0),
            leafs(0.35, 0.10, 4),
            leafs(0.7, 0.0),
            leafs(1.05, 0.12, 4),
            leafs(1.4, 0.0),
            at_desk(1.9, WAITS, chest=(8, 14, 0), head=(10, 12, 0), left=(0.24, DONE + 0.16, 0.34)),
            reads(2.5, -0.02, 0.0),
            reads(3.2, 0.10, 0.0),
            reads(3.5, -0.02, 0.06),
            reads(4.2, 0.10, 0.06),
            reads(4.5, -0.02, 0.12),
            reads(5.2, 0.10, 0.12),
            at_desk(5.7, WAITS, chest=(0, 6, 0), head=(0, -14, 5), left=(0.13, TOP + 0.045, 0.30)),
            at_desk(6.5, WAITS, chest=(0, 6, 0), head=(-3, -15, -5), left=(0.13, TOP + 0.045, 0.30)),
            at_desk(7.1, WAITS, chest=(9, 12, 0), head=(16, 6, 0), left=(0.30, DONE + 0.18, 0.33)),
            leafs(7.5, 0.0),
            leafs(7.75, 0.06),
            leafs(8.0, 0.0),
        ),
        SITS,
        seconds=8.6,
        still=True,
        follows=0,
        one_hand=True,
    ),
}


def skyward(at: float, turn: float, back: float = 1.0, **body: Any) -> Moment:
    """The head so far back, the hands left where they are."""
    return Moment(at, grip=(0, 0, 0), along=(0, 1, 0), up=(0, 0, -1), right_on=0, left_on=0, head=(turn, -46 * back, 0), chest=(turn * 0.2, -9 * back, 0), **body)


AT_THE_SKY = (skyward(0.0, 0, 0), skyward(0.5, 16), skyward(1.3, 18), skyward(2.0, -14), skyward(2.8, -17), skyward(3.4, 0, 0))
"""Up there, and then over there: as if there were anything to see."""
LOOK_UP = {"look-up": Move(AT_THE_SKY, "idle", seconds=3.4, still=True, loops=False, one_hand=True)}

MOVES = DESK_MOVES | IDLE_MOVES | LOOK_UP


def laden(carried: Moment, how: dict[str, Any]) -> dict[str, Move]:
    """The same of somebody who has something large in both arms: where, as `carried` says, and `how`."""
    return {"carry-look-up": Move(tuple(replace(carried, at=sky.at, head=sky.head, chest=(0, carried.chest[1], 0)) for sky in AT_THE_SKY), "idle", seconds=3.4, still=True, loops=False, follows=0, **how)}
