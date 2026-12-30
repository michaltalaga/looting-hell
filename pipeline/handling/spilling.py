"""How two lose somebody off their stretcher on the way: both turn round at the waist as they walk, to stare at something beside the road, and that tips the stretcher over to the other side; a good while later they find it empty. How they take up whoever fell is in `loot.py`."""
from dataclasses import replace

import numpy as np

from bearers import APART, FRONT, REAR, Bearer, held, standing
from motion import Moment, Move, mirrored

TIPS = 32
"""How far the stretcher tips over as they turn round, in degrees."""
TWISTS = {"hips": 14, "chest": 46, "head": 104}
"""How far the hips are turned to what they stare at, how much further the chest is, and how far the head is in all, in degrees."""
TAKES_ALONG = 0.10
"""How far the hands go along with the shoulders, the one back and the other ahead, in metres."""
FINDS = 3.0
"""How long it takes them to find it empty, in seconds."""


def staring(bearer: Bearer) -> Moment:
    """Turned round to the right at the waist: the right shoulder goes back and up, the left one ahead and down, and the poles go with the hands."""
    turn = np.radians(TIPS)
    across, rise = APART * float(np.cos(turn)), APART * float(np.sin(turn))
    return replace(
        held(bearer),
        grip=(-across, -0.48 + rise, bearer.ahead - TAKES_ALONG),
        left_at=(across, -0.48 - rise, bearer.ahead + TAKES_ALONG),
        hips_turn=(-TWISTS["hips"], 0, 0),
        chest=(-TWISTS["chest"], bearer.lean, -13),
        head=(-TWISTS["head"], 2, 0),
    )


def finds_out(bearer: Bearer) -> Move:
    """The one behind sees it first, then the one in front looks round; and then both look ahead again as if nothing were the matter."""
    still = standing(bearer)
    chest = (0, bearer.lean, 0)
    down = {"head": (0, 44, 0), "chest": (0, bearer.lean + 6, 0)}
    if bearer is REAR:
        moments = (still, replace(still, at=0.35), replace(still, at=0.7, **down), replace(still, at=1.45, **down), replace(still, at=1.7, chest=chest, head=(0, -4, 0)), replace(still, at=2.45, chest=chest, head=(0, -4, 0)), replace(still, at=FINDS))
    else:
        back = {"head": (-58, 14, 0), "chest": (-22, bearer.lean, 0)}
        moments = (still, replace(still, at=1.25), replace(still, at=1.65, **back), replace(still, at=2.35, **back), replace(still, at=2.7), replace(still, at=FINDS))
    return Move(moments, "idle", seconds=FINDS, still=True, one_hand=True, follows=0, loops=False, keeps_head=0.6)


def moves(name: str, bearer: Bearer) -> dict[str, Move]:
    to_the_right = staring(bearer)
    return {f"{name}-stare-{side}": Move((moment,), "walk", one_hand=True, follows=0) for side, moment in (("right", to_the_right), ("left", mirrored(to_the_right)))} | {f"{name}-finds": finds_out(bearer)}


MOVES = moves("bear-front", FRONT) | moves("bear-rear", REAR)
