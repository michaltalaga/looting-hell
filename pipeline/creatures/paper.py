"""A sheet of paper that a creature is handed and reads: a bone for it to hang from, in the fist while it reads and out of sight inside its chest at any other time."""
from dataclasses import dataclass, replace

import numpy as np
from moves import place_above, trs
from skeleton import Skeleton, turn_of

from rig import Keys
from tail import continuous, pose

STEPS_A_SECOND = 15


@dataclass(frozen=True)
class Paper:
    fist: str
    """The bone it is held at."""
    eyes: str
    """The bone it is turned to."""
    parent: str
    """The bone it is put away in."""
    over: float
    """How far over the fist its middle is."""
    bone: str = "paper"

    def enlarged(self, larger: float) -> "Paper":
        return replace(self, over=larger * self.over)

    def added(self, skeleton: Skeleton) -> Skeleton:
        """The bones and the paper's, put away: its own axes run to its reader's right, up, and off the side that is read."""
        names = skeleton.names
        inside = np.eye(4)
        inside[:3, 3] = (skeleton.place_of(names.index(self.parent))[:3, 3] + skeleton.place_of(names.index("neck_01"))[:3, 3]) / 2
        return skeleton.with_bone(self.bone, self.parent, inside)

    def put_away(self, keys: Keys, skeleton: Skeleton) -> Keys:
        """Any other move with the paper where it is put away, said in so many words: what a move doesn't speak of stays as the one before left it."""
        own = next(node for node in skeleton.nodes if node["name"] == self.bone)
        return keys | {(self.bone, path): (np.zeros(1), np.array([own[path]])) for path in ("rotation", "translation")}

    def held(self, keys: Keys, skeleton: Skeleton) -> Keys:
        """A move with the paper upright in the fist, the side that is read turned to the eyes."""
        places = {node["name"]: at for at, node in enumerate(skeleton.nodes)}
        long = max(times[-1] for times, _ in keys.values())
        times = np.linspace(0, long, round(long * STEPS_A_SECOND) + 1)
        turns, spots = [], []
        for time in times:
            posed = pose(skeleton.nodes, keys, time)
            fist, eyes, parent = (place_above(posed, places[name]) @ trs(posed[places[name]]) for name in (self.fist, self.eyes, self.parent))
            out = eyes[:3, 3] - fist[:3, 3]
            out /= np.linalg.norm(out)
            up = np.array((0.0, 1.0, 0.0)) - out[1] * out
            up /= np.linalg.norm(up)
            there = np.eye(4)
            there[:3, :3] = np.stack([np.cross(up, out), up, out], -1)
            there[:3, 3] = fist[:3, 3] + self.over * up
            own = np.linalg.inv(parent) @ there
            turns.append(turn_of(own[:3, :3]))
            spots.append(own[:3, 3])
        return keys | {(self.bone, "rotation"): (times, continuous(np.array(turns))), (self.bone, "translation"): (times, np.array(spots))}
