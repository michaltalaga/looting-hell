"""How somebody climbs a ladder of the camp (`pipeline/camp/watch.py`) up to a loft: takes hold of it, having leant what they
hold against it, goes up it rung by rung, and steps off it onto the floor between its sides. Going down is the same played
backwards.

Hands and feet keep hold of what stands still while the body goes past, so each moment is worked out from where they are on
the ladder, for the legs of the body it is made for. The game moves the body as it is moved here (`onFoot/ladders.ts`)."""
from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np

from body import HIPS, Body
from motion import ARM, FRAMES_A_SECOND, HIPS_HIGH, Moment, Move, arm_of
from turns import unit

RUNG, SLOPE, STILES, OVER_FLOOR = 0.3066, 0.2, 0.30, 0.07
"""How the camp's ladders are made: as in `pipeline/camp/watch.py`."""
BEFORE = 0.34
"""How far before a ladder the body is that climbs it, at the height of its feet, in metres."""
FROM = 0.25
"""How much further off it stands before it takes hold, in metres."""
ONTO = 0.60
"""How far in from the edge of the loft it stands in the end, in metres."""
UNDER_THE_LOFT = 2
"""So many rungs under the loft it begins to step off."""

SECONDS_A_ROUND = 1.1
"""A round takes the body up two rungs."""
BOTH_HOLD = 0.06
"""For how much of a round, either side of a change, both feet or both hands have hold."""
HANDS_HIGH = 1.36
"""How high over the feet the hands are in the middle of their hold, in metres."""
APART = 0.12
"""How far either foot is from the middle, in metres."""
TURNED_OUT = 6
"""How far either foot is turned out on a rung, in degrees."""
TAKES_HOLD, STEPS_OFF = 1.9, 2.5
"""How long those moves take, in seconds."""

UPRIGHT_FOOT = np.array((-0.315, 0.0, 0.07))
"""Where the end of a long thing stands that is held upright beside the body, from between its feet."""
LEANT_FOOT, LEANT_TOP = np.array((-0.62, 0.0, -0.46)), np.array((-0.375, 1.75, 0.33))
"""Where it stands once it is leant against the ladder's right side, and where it touches that."""
LONG_FOOT, HOLDS_IT = 0.75, (1.17, 1.30)
"""How far that end is behind the thing's own grip (`pole.HELD`), and how far up from it the hand holds it as it stands upright, and leant, in metres."""

Spot = np.ndarray
"""Aside to the left, up and ahead, in metres: from the ladder's foot, or, stepping off it, from the edge of the loft."""


def smooth(share: float) -> float:
    share = min(1.0, max(0.0, share))
    return share * share * (3 - 2 * share)


def within(at: float, start: float, end: float) -> float:
    """How far a time is on its way from one to another, slow at both ends."""
    return smooth((at - start) / (end - start))


def mixed(one: Spot, other: Spot, share: float) -> Spot:
    return one + (other - one) * share


@dataclass(frozen=True)
class Held:
    """How the body is at one time, by the places that its hands and feet have hold of."""

    root: Spot
    """The point the body stands on, as far as the game knows."""
    left_foot: Spot
    right_foot: Spot
    """Where the soles are, under the ankles."""
    left_hand: Spot
    right_hand: Spot
    hips: Spot
    """How far the hips are from where they are in a body that stands idle, for one of the usual size."""
    lean: float
    """How far the back leans ahead, in degrees."""
    head: float = 0
    """How far the head is bowed, in degrees."""
    at_ease: tuple[float, float] = (0, 0)
    """How much the left foot, and the right one, is turned as it is in a body that stands idle: on a rung both point ahead."""
    on: tuple[float, float] = (1, 1)
    """Whether the left hand, and the right one, is where it is said to be (1), or hangs as in a body that stands idle (0)."""
    holds: Spot = field(default_factory=lambda: np.array((0, 1, SLOPE)))
    """Which way what the right hand holds points."""
    held_at: float = 0
    """How far along that from its own grip the hand is, in metres."""


class Climber:
    """A body, and where its feet and hands go on a ladder."""

    def __init__(self, body: Body) -> None:
        _, spots = body.posed("idle", np.zeros(1)).places()
        self.size = float(spots[0, body.at(HIPS), 1]) / HIPS_HIGH
        self.long = arm_of(body) / ARM
        self.feet = {side: spots[0, body.at(f"foot_{side}")] * (1, 0, 1) for side in ("l", "r")}
        toes = {side: spots[0, body.at(f"ball_{side}")] - spots[0, body.at(f"foot_{side}")] for side in ("l", "r")}
        self.sole = float(np.mean([np.hypot(way[0], way[2]) for way in toes.values()]))
        """How far ahead of the ankle the ball of the foot is, which stands on a rung."""
        self.outward = {side: float(np.degrees(np.arctan2(way[0], way[2]))) for side, way in toes.items()}
        """How far each foot is turned to the left in a body that stands idle, in degrees."""

    def on_rung(self, side: str, rung: float) -> Spot:
        """Where a foot is on a rung, the ground being the first."""
        return np.array((APART if side == "l" else -APART, rung * RUNG, rung * RUNG * SLOPE - self.sole + 0.015))

    def on_stile(self, side: str, rung: float) -> Spot:
        """Where a hand has hold for as long as the foot of the other side is on this rung."""
        high = HANDS_HIGH * self.size + (rung - 0.5) * RUNG
        return np.array((STILES if side == "l" else -STILES, high, high * SLOPE))

    def climbing(self, share: float) -> Held:
        """At this share of a round, from 0 to 1: the left foot and the right hand go up in its first half, the others in its second."""
        first, second = goes_up(share, 0), goes_up(share, 1)
        sways = 0.03 * np.sin(2 * np.pi * share)
        return Held(
            np.array((0, 2 * share * RUNG, 2 * share * RUNG * SLOPE - BEFORE)),
            mixed(self.on_rung("l", 0), self.on_rung("l", 2), first) + swung(first, (0.02, 0, -0.12)),
            mixed(self.on_rung("r", 1), self.on_rung("r", 3), second) + swung(second, (-0.02, 0, -0.12)),
            mixed(self.on_stile("l", 1), self.on_stile("l", 3), second) + swung(second, (0.03, 0, -0.06)),
            mixed(self.on_stile("r", 0), self.on_stile("r", 2), first) + swung(first, (-0.03, 0, -0.06)),
            hips=np.array((-sways, -0.05, 0.05)),
            lean=11,
            head=-14,
        )

    def takes_hold(self, at: float) -> Held:
        """From standing before the ladder, what they hold upright beside them, to the beginning of a round."""
        stands, climbs = np.array((0, 0, -BEFORE - FROM)), self.climbing(0)
        leans, lets_go = within(at, 0.05, 0.62), within(at, 0.80, 1.40)
        left, right, near = within(at, 0.72, 1.12), within(at, 1.20, 1.80), within(at, 0.75, 1.80)
        foot = mixed(stands + UPRIGHT_FOOT, LEANT_FOOT, leans) + swung(leans, (0, 0.05, 0))
        top = mixed(stands + UPRIGHT_FOOT + (0, 1.8, 0.05), LEANT_TOP, leans)
        along, holds_at = unit(top - foot), HOLDS_IT[0] + (HOLDS_IT[1] - HOLDS_IT[0]) * leans
        return Held(
            mixed(stands, climbs.root, near),
            mixed(stands + self.feet["l"], climbs.left_foot, left) + swung(left, (0, 0.07, 0)),
            mixed(stands + self.feet["r"], climbs.right_foot, right) + swung(right, (-0.03, 0.10, -0.06)),
            climbs.left_hand,
            mixed(foot + along * holds_at, climbs.right_hand, lets_go) + swung(lets_go, (-0.02, 0, -0.10)),
            hips=climbs.hips * near + swung(within(at, 0, 1.1), (-0.03, -0.03, 0)),
            lean=5 * within(at, 0, 0.5) * (1 - near) + climbs.lean * near,
            head=climbs.head * near,
            at_ease=(1 - left, 1 - right),
            on=(within(at, 0.75, 1.45), 1),
            holds=mixed(along, climbs.holds, lets_go),
            held_at=holds_at - LONG_FOOT,
        )

    def steps_off(self, at: float) -> Held:
        """From the beginning of a round, two rungs under the loft, to standing on its floor."""
        begins, off = self.climbing(0), np.array((0, -UNDER_THE_LOFT * RUNG, -OVER_FLOOR - UNDER_THE_LOFT * RUNG * SLOPE))
        starts, ends = begins.root + off, np.array((0, 0, ONTO))
        share = at / STEPS_OFF
        up, on, right, grasps = within(at, 0.10, 0.70), within(at, 1.78, 2.30), within(at, 1.02, 1.66), within(at, 0.12, 0.60)
        on_floor, left_hand = np.array((APART + 0.02, 0, 0.06)), begins.left_hand + off
        upright = within(at, 1.35, 2.35)
        bows = within(at, 0.25, 1.05) * (1 - upright)
        return Held(
            np.array((0, starts[1] * (1 - climbed(share)), starts[2] + (ends[2] - starts[2]) * gone_in(share))),
            mixed(mixed(begins.left_foot + off, on_floor, up), ends + self.feet["l"], on) + swung(up, (0.02, 0.05, -0.10)) + swung(on, (0, 0.09, 0)),
            mixed(begins.right_foot + off, ends + self.feet["r"], right) + swung(right, (0, 0.16, 0)),
            left_hand,
            mixed(begins.right_hand + off, left_hand * (-1, 1, 1), grasps) + swung(grasps, (-0.03, 0, -0.05)),
            hips=begins.hips * (1 - upright) + np.array((0.02, -0.06, 0.02)) * bows,
            lean=begins.lean * (1 - upright) + 20 * bows,
            head=begins.head * (1 - within(at, 0.2, 1.2)),
            at_ease=(on, right),
            on=(1 - within(at, 1.65, 2.20), 1 - within(at, 1.60, 2.10)),
        )

    def moment(self, at: float, held: Held) -> Moment:
        """The same as a figure's moves are told: its feet and hips from where they are when it stands idle, its hands from between its feet."""
        feet = [(spot - held.root - self.feet[side]) / self.size for side, spot in (("l", held.left_foot), ("r", held.right_foot))]
        left, right = ((1 - eased) * (out - self.outward[side]) for side, out, eased in zip(("l", "r"), (TURNED_OUT, -TURNED_OUT), held.at_ease))
        return Moment(
            at,
            grip=way(held.right_hand - held.root),
            along=way(unit(held.holds)),
            up=(0, 0, -1),
            slide=held.held_at / self.long,
            left_at=way(held.left_hand - held.root),
            left_along=way(unit(np.array((0, 1, SLOPE)))),
            from_ground=1,
            left_on=held.on[0],
            right_on=held.on[1],
            hips=way(held.hips),
            hips_turn=(0, held.lean * 0.4, 0),
            chest=(0, held.lean * 0.6, 0),
            head=(0, held.head, 0),
            left_foot=way(feet[0]),
            right_foot=way(feet[1]),
            feet_turn=(left, right),
        )


def goes_up(share: float, half: int) -> float:
    """How far a hand or a foot is on its way up two rungs that goes in the first half of a round (0), or in the second (1)."""
    return within(share, half / 2 + BOTH_HOLD, (half + 1) / 2 - BOTH_HOLD)


def swung(share: float, clear: tuple[float, float, float]) -> Spot:
    """How far off the straight line something is halfway that moves clear of what is between."""
    return np.sin(np.pi * share) ** 0.7 * np.array(clear)


def way(spot: Spot) -> tuple[float, float, float]:
    return tuple(spot.tolist())


def climbed(share: float) -> float:
    """How much of the height is done at this share of stepping off: `onFoot/ladders.ts` says the same."""
    return within(share, 0, 0.68)


def gone_in(share: float) -> float:
    """And how much of the way in."""
    return within(share, 0.12, 0.92)


def moves(body: Body) -> dict[str, Move]:
    climber = Climber(body)

    def move(lasts: float, held: Callable[[float], Held], loops: bool = False) -> Move:
        moments = tuple(climber.moment(frame / FRAMES_A_SECOND, held(frame / FRAMES_A_SECOND)) for frame in range(round(lasts * FRAMES_A_SECOND) + (not loops)))
        return Move(moments, "idle", seconds=lasts, still=True, follows=0, loops=loops, keeps_head=0.6, one_hand=True)

    return {
        "climb": move(SECONDS_A_ROUND, lambda at: climber.climbing(at / SECONDS_A_ROUND), loops=True),
        "climb-on": move(TAKES_HOLD, climber.takes_hold),
        "climb-off": move(STEPS_OFF, climber.steps_off),
    }
