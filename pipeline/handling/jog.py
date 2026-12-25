"""A run at the pace of a battle, which the library lacks: its own leaps so far that at such a pace it would float. This one
is the library's walk, taken part of the way to its run."""
import numpy as np

from body import HIPS, Body, Pose
from motion import FRAMES_A_SECOND
from turns import UP, share_of

JOG = "jog"
WALK, RUN = "walk", "run"
SHARE = 0.35
"""How far it is from the walk to the run: a man then gets about 3.1 metres in a round of it, against 1.5 walking and 5.8 running."""
SECONDS = 0.9
TOES = ("ball_l", "ball_r")
AHEAD = 2


def jogged(body: Body) -> tuple[np.ndarray, Pose]:
    """The run on this body: its times, and its pose at each."""
    times = np.linspace(0, SECONDS, round(SECONDS * FRAMES_A_SECOND) + 1)
    way = times / SECONDS
    run = body.posed(RUN, way * body.lasts(RUN))
    walk = body.posed(WALK, (way + in_step(body)) % 1 * body.lasts(WALK))
    turns = walk.turns @ share_of(np.swapaxes(walk.turns, -1, -2) @ run.turns, SHARE)
    pose = Pose(body, turns, walk.moves + (run.moves - walk.moves) * SHARE)
    # Legs between those of the two moves are straighter than either's, and reach into the ground.
    pose.move_to(HIPS, pose.place(HIPS)[1] + np.maximum(lowest(walk).min() - lowest(pose), 0)[:, None] * UP)
    return times, pose


def in_step(body: Body, moments: int = 60) -> float:
    """How far into its walk the body has the same leg ahead as when its run begins, as a share of the walk."""
    way = np.arange(moments) / moments
    run, walk = (apart(body.posed(clip, way * body.lasts(clip))) for clip in (RUN, WALK))
    return max(range(moments), key=lambda later: np.roll(walk, -later) @ run) / moments


def apart(pose: Pose) -> np.ndarray:
    """How far ahead of the right foot the left one is."""
    left, right = (pose.place(toe)[1][:, AHEAD] for toe in TOES)
    return left - right


def lowest(pose: Pose) -> np.ndarray:
    """How high the lower foot is."""
    return np.min([pose.place(toe)[1] @ UP for toe in TOES], axis=0)
