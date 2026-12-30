"""The bones a creature stands on: those of a body the game already has moves for, with its joints moved to the creature's
own proportions. Moves turn each bone anew, so they still fit."""
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field, replace
from pathlib import Path

import numpy as np
from glb import Glb, GlbWriter
from moves import HELD, TRAVELLING, on_the_spot, write_clip, write_moves
from skeleton import Skeleton
from whole import in_own_hands

MODELS = Path(__file__).parent.parent.parent / "game" / "public" / "models"
MOVES = "moves"
"""The folder beside a look's models for what a battle doesn't play of them."""

Keys = dict[tuple[str, str], tuple[np.ndarray, np.ndarray]]
"""A clip's keys by bone and what moves: their times and values."""
Finish = Callable[[str, Keys, Skeleton], Keys]
"""What a creature changes in the move of this name: an open hand, a tail that swings."""
UPRIGHT = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32)
"""Turns the game's axes (up is the second) into Blender's (up is the third)."""


@dataclass(frozen=True)
class Move:
    """One of a creature's moves: which of the rig's clips it is, and how long it lasts if not as long as that."""

    clip: str
    seconds: float | None = None


@dataclass(frozen=True)
class Rig:
    """A body's bones and the moves they have."""

    body: Path
    libraries: tuple[Path, ...]
    """The files its moves are in."""
    hips: str
    """The bone the whole body hangs from, the only one that travels."""
    keeps_spot: bool
    """Its clips may walk off by themselves, and are kept on the spot."""

    def library_of(self, clip: str) -> Glb:
        """The file that holds a clip."""
        return next(library for library in map(Glb, self.libraries) if any(each["name"] == clip for each in library.json["animations"]))


MAN = Rig(MODELS / "wardrobe" / "man" / "body.glb", (MODELS / "wardrobe" / "man" / "clips.glb",), "pelvis", True)
DOG = Rig(MODELS / "trial" / "dog.glb", (MODELS / "trial" / "dog.glb", MODELS / "trial" / "moves" / "dog.glb"), "hips", False)
STRAY = replace(DOG, libraries=(*DOG.libraries, MODELS / "camp" / "clips-cur.glb"))
"""The same with the moves made for the camp's dog (`pipeline/handling/dog_tricks.py`)."""


@dataclass(frozen=True)
class Stance:
    """How a creature stands on a rig: how far each joint is moved in metres, to its left, up and ahead, with all that hangs from it, and how large it then is."""

    rig: Rig
    played: Mapping[str, Move]
    """The moves a battle plays, which its models hold."""
    more: Mapping[str, Move]
    """The rest, in a file of their own beside each model."""
    joints: Mapping[str, tuple[float, float, float]] = field(default_factory=dict)
    size: float = 1.0
    bones: Callable[[Skeleton], Skeleton] = lambda skeleton: skeleton
    """Adds bones the rig lacks, such as a tail's."""
    finish: Finish = lambda name, keys, skeleton: keys
    drawn_on: "Stance | None" = None
    """The same stance at the size its shapes for ordinary 3D are made for, if they are made for another: the model is enlarged with its bones."""
    carried: tuple[str, ...] = ()
    """Its own bones that go from place to place, as a thing that is put into its hand does."""

    def skeleton(self) -> Skeleton:
        bones = Skeleton.of(Glb(self.rig.body))
        spots = np.array([bones.place_of(joint)[:3, 3] for joint in range(len(bones.joints))])
        for bone, way in self.joints.items():
            spots[list(bones.under(bone))] += way
        return self.bones(bones.shifted(list(spots * self.size)))

    def clips(self, moves: Mapping[str, Move], skeleton: Skeleton) -> dict[str, tuple[Keys, float | None]]:
        """These moves on these bones, and how long each lasts if not as long as its clip."""
        made = {}
        for name, move in moves.items():
            library = self.rig.library_of(move.clip)
            keys = in_own_hands(library.clip(move.clip), skeleton.nodes, library.json["nodes"])
            if self.rig.keeps_spot and name not in TRAVELLING:
                keys = on_the_spot(keys, library.json["nodes"])
            made[name] = (self.finish(name, self.on_own_legs(keys, skeleton), skeleton), move.seconds)
        return made

    def write_clips(self, moves: Mapping[str, Move], skeleton: Skeleton, writer: GlbWriter, keys_a_second: int) -> list[dict]:
        return [write_clip(writer, name, keys, skeleton.nodes, seconds, keys_a_second, (self.rig.hips, *self.carried)) for name, (keys, seconds) in self.clips(moves, skeleton).items()]

    def write_more(self, skeleton: Skeleton, model: Path, keys_a_second: int) -> None:
        """Writes the file that a model on `naming_moves` bones names."""
        write_moves(model.parent / MOVES / model.name, skeleton.nodes, skeleton.root, lambda writer: self.write_clips(self.more, skeleton, writer, keys_a_second))

    def on_own_legs(self, keys: Keys, skeleton: Skeleton) -> Keys:
        """The hips' travels, and those of what slides through a hand, made as much larger as the creature is and from where its own hips and hands are."""
        rig, own = ({node["name"]: np.array(node.get("translation", (0, 0, 0))) for node in nodes} for nodes in (Skeleton.of(Glb(self.rig.body)).nodes, skeleton.nodes))
        hips = (self.rig.hips, "translation")
        times, values = keys[hips]
        slides = {(bone, path): (at, own[bone] + self.size * (places - own[bone])) for (bone, path), (at, places) in keys.items() if path == "translation" and bone.startswith(HELD) and bone in own}
        return keys | slides | {hips: (times, own[hips[0]] + self.size * (values - rig[hips[0]]))}


def on_both_sides(joints: Mapping[str, tuple[float, float, float]]) -> dict[str, tuple[float, float, float]]:
    """Joints moved on the left, with their like on the right."""
    return {**joints, **{f"{bone[:-2]}_r": (-left, up, ahead) for bone, (left, up, ahead) in joints.items() if bone.endswith("_l")}}


def naming_moves(skeleton: Skeleton, model: Path) -> Skeleton:
    """The bones, on which this model names the file of its other moves."""
    return skeleton.with_moves_in(f"{MOVES}/{model.name}")


def for_blender(skeleton: Skeleton) -> dict[str, tuple[np.ndarray, np.ndarray]]:
    """Where each bone starts and ends, along Blender's axes, which the sculptor works along."""
    return {name: (UPRIGHT @ start.astype(np.float32), UPRIGHT @ end.astype(np.float32)) for name, (start, end) in skeleton.lines().items()}
