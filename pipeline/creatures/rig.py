"""The bones a creature stands on: those of a body the game already has moves for, with its joints moved to the creature's
own proportions. Moves turn each bone anew, so they still fit."""
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from glb import Glb
from moves import TRAVELLING, on_the_spot
from skeleton import Skeleton

MODELS = Path(__file__).parent.parent.parent / "game" / "public" / "models"

Keys = dict[tuple[str, str], tuple[np.ndarray, np.ndarray]]
"""A clip's keys by bone and what moves: their times and values."""
Finish = Callable[[str, Keys, Skeleton], Keys]
"""What a creature changes in the move of this name: an open hand, a tail that swings."""
UPRIGHT = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32)
"""Turns the game's axes (up is the second) into Blender's (up is the third)."""


@dataclass(frozen=True)
class Move:
    """One of the moves a battle plays: which of the library's clips it is, and how long it lasts if not as long as that."""

    clip: str
    seconds: float | None = None


@dataclass(frozen=True)
class Rig:
    """A body's bones and the moves they have."""

    body: Path
    library: Path
    hips: str
    """The bone the whole body hangs from, the only one that travels."""
    keeps_spot: bool
    """Its clips may walk off by themselves, and are kept on the spot."""


MAN = Rig(MODELS / "wardrobe" / "man" / "body.glb", MODELS / "wardrobe" / "man" / "clips.glb", "pelvis", True)
DOG = Rig(MODELS / "trial" / "dog.glb", MODELS / "trial" / "dog.glb", "hips", False)


@dataclass(frozen=True)
class Stance:
    """How a creature stands on a rig: how far each joint is moved in metres, to its left, up and ahead, with all that hangs from it, and how large it then is."""

    rig: Rig
    moves: Mapping[str, Move]
    joints: Mapping[str, tuple[float, float, float]] = field(default_factory=dict)
    size: float = 1.0
    bones: Callable[[Skeleton], Skeleton] = lambda skeleton: skeleton
    """Adds bones the rig lacks, such as a tail's."""
    finish: Finish = lambda name, keys, skeleton: keys

    def skeleton(self) -> Skeleton:
        bones = Skeleton.of(Glb(self.rig.body))
        spots = np.array([bones.place_of(joint)[:3, 3] for joint in range(len(bones.joints))])
        for bone, way in self.joints.items():
            spots[list(bones.under(bone))] += way
        return self.bones(bones.shifted(list(spots * self.size)))

    def clips(self, skeleton: Skeleton) -> dict[str, tuple[Keys, float | None]]:
        """The moves a battle plays, on these bones."""
        library = Glb(self.rig.library)
        made = {}
        for name, move in self.moves.items():
            keys = library.clip(move.clip)
            if self.rig.keeps_spot and name not in TRAVELLING:
                keys = on_the_spot(keys, library.json["nodes"])
            made[name] = (self.finish(name, self.on_own_legs(keys, skeleton), skeleton), move.seconds)
        return made

    def on_own_legs(self, keys: Keys, skeleton: Skeleton) -> Keys:
        """The hips' travels, made as much larger as the creature is and from where its own hips are."""
        path = (self.rig.hips, "translation")
        rest = {name: np.array(next(node for node in nodes if node["name"] == self.rig.hips)["translation"]) for name, nodes in (("rig", Skeleton.of(Glb(self.rig.body)).nodes), ("own", skeleton.nodes))}
        times, values = keys[path]
        return keys | {path: (times, rest["own"] + self.size * (values - rest["rig"]))}


def on_both_sides(joints: Mapping[str, tuple[float, float, float]]) -> dict[str, tuple[float, float, float]]:
    """Joints moved on the left, with their like on the right."""
    return {**joints, **{f"{bone[:-2]}_r": (-left, up, ahead) for bone, (left, up, ahead) in joints.items() if bone.endswith("_l")}}


def for_blender(skeleton: Skeleton) -> dict[str, tuple[np.ndarray, np.ndarray]]:
    """Where each bone starts and ends, along Blender's axes, which the sculptor works along."""
    return {name: (UPRIGHT @ start.astype(np.float32), UPRIGHT @ end.astype(np.float32)) for name, (start, end) in skeleton.lines().items()}
