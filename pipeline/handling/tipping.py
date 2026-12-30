"""How two who carry somebody dead on a stretcher tip them into their grave: they raise its right side until the dead slide off over the left one, give it a shake, throw it in after them and slap the dust off their hands. They stand facing each other, so what the one behind does to the left, the one in front, who has turned round, does to the right."""
from dataclasses import replace

import numpy as np

from bearers import APART, REAR, facing, standing
from motion import Moment, Move, Way

HANGING = -0.55
"""How high the poles are while they are carried, from the middle between the shoulders, in metres."""
SECONDS = 4.7


def tilted(degrees: float, up: float = 0.0, left: float = 0.0, **more: Way) -> Moment:
    """The stretcher tilted so far to the left, its middle so far up and to the left of where it hangs. The back gives way to the side that goes down, and the eyes follow."""
    turn = np.radians(degrees)
    across, rise = APART * float(np.cos(turn)), APART * float(np.sin(turn))
    ahead = standing(REAR).grip[2]
    share = float(np.sin(turn))
    middle = (left, HANGING + up + 0.55 * rise)
    lean = {"chest": (6 * share, REAR.lean + 4 * share, -13 * share), "hips_turn": (0.0, 0.0, -4 * share), "head": looking(share)}
    return replace(standing(REAR), grip=(middle[0] - across, middle[1] + rise, ahead + 0.05 * share), left_at=(middle[0] + across, middle[1] - rise, ahead + 0.05 * share), **(lean | more))


def looking(share: float) -> Way:
    """The head, down at what they do."""
    return (6 * share, 34 * share, 0)


def hips(aside: float, up: float) -> Way:
    x, y, z = standing(REAR).hips
    return (x + aside, y + up, z)


def tip() -> Move:
    """From holding it level to standing with empty hands. When the body leaves it and when it is let go is what the game goes by (`tipped.ts`)."""
    beside = replace(standing(REAR), grip=(-0.24, -0.50, 0.06), left_at=(0.24, -0.50, 0.06))
    front = 0.33
    palms = lambda at, apart, high: replace(beside, at=at, grip=(-0.02 - apart, -0.30 + high, front), left_at=(0.02 + apart, -0.30 - high, front), along=(0.2, 0.75, 0.6), left_along=(-0.2, 0.75, 0.6), head=(0, 10, 0))
    moments = (
        standing(REAR),
        replace(tilted(-7, 0.01, hips=hips(-0.02, -0.03)), at=0.45),
        replace(tilted(22, 0.02, hips=hips(-0.01, -0.02)), at=1.00),
        replace(tilted(52, 0.05, hips=hips(0.02, -0.02)), at=1.45),
        replace(tilted(52, 0.04, hips=hips(0.02, -0.03)), at=2.05),
        replace(tilted(60, 0.11, hips=hips(0.03, 0.0)), at=2.17),
        replace(tilted(48, 0.00, hips=hips(0.01, -0.05)), at=2.30),
        replace(tilted(60, 0.11, hips=hips(0.03, 0.0)), at=2.43),
        replace(tilted(48, 0.01, hips=hips(0.01, -0.05)), at=2.57),
        replace(tilted(34, -0.02, -0.05, hips=hips(-0.03, -0.06)), at=2.85),
        replace(tilted(58, 0.14, 0.06, hips=hips(0.05, 0.0)), at=3.10),
        replace(beside, at=3.45, grip=(-0.22, -0.40, 0.18), left_at=(0.26, -0.42, 0.18), head=looking(0.8)),
        palms(3.62, 0.14, 0.02),
        palms(3.74, 0.035, 0.05),
        palms(3.88, 0.13, -0.02),
        palms(4.00, 0.035, -0.05),
        palms(4.16, 0.14, 0.02),
        replace(beside, at=SECONDS),
    )
    return Move(moments, "idle", seconds=SECONDS, still=True, one_hand=True, follows=0, loops=False, keeps_head=0.6)


MOVES = {"bear-rear-tip": tip(), "bear-facing-tip": facing(tip())}
