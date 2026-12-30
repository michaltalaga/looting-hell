"""How two carry somebody on a stretcher: one before it, hands on its poles beside and a little behind them, one after it, hands a little ahead. Both face the way they go, but for the one before it once they have set it down and turned round to it."""
from dataclasses import dataclass, replace

import numpy as np

from motion import Moment, Move, Way, mirrored

APART = 0.26
"""How far either pole is from the middle of the stretcher, in metres."""
STANDING_HIGH = 0.30
"""How high the poles are once the stretcher stands on its feet, in metres."""
STEP = 0.30
"""How far one round of stepping aside gets them, in metres."""
SECONDS_ASIDE = 0.8
LIFTED = 0.06
"""How high a foot is lifted on a step aside, in metres."""


@dataclass(frozen=True)
class Bearer:
    """One of the two: how far ahead of the body their hands hold the poles, how far their back leans, and how they stand clear of whatever the stretcher goes down into, one foot drawn in from the side it is on."""

    ahead: float
    lean: float
    stance: dict[str, Way]
    back: float = 0.0
    """How far they step back while they set it down, for the arms to reach."""


FRONT = Bearer(-0.10, 5, {"hips": (0, 0, 0.07), "right_foot": (0, 0, 0.22)})
REAR = Bearer(0.18, -2, {"hips": (0, 0, -0.07), "left_foot": (0, 0, -0.20)}, 0.16)


def held(bearer: Bearer) -> Moment:
    """Upright, arms hanging, a pole in each hand."""
    return Moment(0, grip=(-APART, -0.55, bearer.ahead), along=(0, 0, 1), up=(0, 1, 0), left_at=(APART, -0.55, bearer.ahead), left_along=(0, 0, 1), chest=(0, bearer.lean, 0))


def standing(bearer: Bearer) -> Moment:
    """The same on the spot. The hips are off to one side then, and the hands stay where they were."""
    walking = held(bearer)
    ahead = bearer.ahead - bearer.stance["hips"][2]
    return replace(walking, **bearer.stance, grip=(-APART, -0.55, ahead), left_at=(APART, -0.55, ahead))


def moved(moment: Moment, at: float, **ways: Way) -> Moment:
    """The moment at another time, the hips and feet this much further."""
    return replace(moment, at=at, **{name: tuple(np.add(getattr(moment, name), way).tolist()) for name, way in ways.items()})


def aside(bearer: Bearer) -> Move:
    """A round of steps to the left, seen from the body: whichever foot stands on the ground stays there as the body goes over it at an even pace. Played backwards it goes to the right."""
    moments = []
    for share in np.arange(8) / 8:
        left, right = foot(share), foot((share + 0.5) % 1)
        sways = 0.025 * float(np.sin(2 * np.pi * share))
        moments.append(moved(standing(bearer), float(share) * SECONDS_ASIDE, left_foot=(0.05 + left[0], left[1], 0), right_foot=(-0.05 + right[0], right[1], 0), hips=(sways, -0.035, 0)))
    return Move(tuple(moments), "idle", seconds=SECONDS_ASIDE, still=True, one_hand=True, follows=0)


def foot(share: float) -> tuple[float, float]:
    """How far to the left of its place a foot is at this share of its round, and how high: half of the round through the air, getting ahead, and half on the ground."""
    if share < 0.5:
        return STEP * (share - 0.25), LIFTED * float(np.sin(2 * np.pi * share))
    return STEP * (0.75 - share), 0.0


def lower(bearer: Bearer) -> Move:
    """From carrying it to setting it down on its feet."""
    upright, back = standing(bearer), bearer.back
    # The knees and the back bend first, arms straight, and only then the hands go down to the ground. The shoulders get ahead as they bend, and the hands stay where they were.
    behind = (0, 0.02, back / 2 - 0.16)
    bending = replace(moved(upright, 0.75, hips=(0, -0.24, -0.03 - back / 2), left_foot=(0.04, 0, -back), right_foot=(-0.04, 0, -back), grip=behind, left_at=behind), hips_turn=(0, 11, 0), chest=(0, 22, 0), head=(0, -6, 0), feet_turn=(10, -10))
    down = replace(moved(bending, 1.5, hips=(0, -0.17, -0.04 - back / 2)), from_ground=1, grip=(-APART, STANDING_HIGH, bearer.ahead), left_at=(APART, STANDING_HIGH, bearer.ahead), hips_turn=(0, 16, 0), chest=(0, 32, 0), head=(0, -10, 0))
    return Move((upright, bending, down, replace(down, at=1.7)), "idle", seconds=1.7, still=True, one_hand=True, follows=0, loops=False, keeps_head=0.4)


def moves(name: str, bearer: Bearer) -> dict[str, Move]:
    return {
        name: Move((standing(bearer),), "idle", one_hand=True, follows=0),
        f"{name}-walk": Move((held(bearer),), "walk", one_hand=True, follows=0),
        f"{name}-aside": aside(bearer),
        f"{name}-lower": lower(bearer),
    }


def facing(move: Move) -> Move:
    """What the one behind does, done by the one at the other end who faces them: the other way round, as whatever is on the one's left is on the other's right."""
    return replace(move, moments=tuple(mirrored(moment) for moment in move.moments))


MOVES = moves("bear-front", FRONT) | moves("bear-rear", REAR) | {name: facing(move) for name, move in moves("bear-facing", REAR).items() if not name.endswith("-walk")}
