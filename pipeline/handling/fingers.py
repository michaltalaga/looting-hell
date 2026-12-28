"""How a hand's fingers are bent, from stretched out to a fist."""
import numpy as np

from body import Body, Pose
from turns import share_of

FINGERS = tuple(f"{finger}_0{joint}" for finger in ("thumb", "index", "middle", "ring", "pinky") for joint in (1, 2, 3))
FIST = "idle"
"""The library's move whose hands are closed round what they hold."""


def close_fingers(pose: Pose, side: str, share: float) -> None:
    """Closes a hand so far in every frame, from stretched out (0) to a fist (1)."""
    body: Body = pose.body
    fists = body.posed(FIST, np.zeros(1)).turns[0]
    for finger in FINGERS:
        place = body.at(f"{finger}_{side}")
        pose.turns[:, place] = body.turns[place] @ share_of((body.turns[place].T @ fists[place])[None], share)
