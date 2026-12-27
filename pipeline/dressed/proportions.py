"""A figure's proportions for a size of a few dozen pixels: a bigger head that looks up at the camera, bigger hands and
feet. What such a bone moves grows with it, so hats, hair and gloves still fit. Moves are made for hands as they were, so
hands say in the model how much they have grown, and the game keeps them where a move has them: on what they hold."""
import math
from collections.abc import Sequence
from dataclasses import dataclass, replace

import numpy as np

from outfit import Layer
from skeleton import Skeleton


@dataclass(frozen=True)
class Growth:
    bone: str
    wide: float
    """How many times as wide and as deep, from the bone's joint."""
    high: float
    lift: float = 0.0
    """How far it is tipped back, in degrees."""

    def about(self, joint: np.ndarray) -> np.ndarray:
        """The growth as a matrix for points of the figure at rest."""
        turn = math.radians(self.lift)
        tipped = np.array([[1, 0, 0], [0, math.cos(turn), math.sin(turn)], [0, -math.sin(turn), math.cos(turn)]])
        matrix = np.eye(4)
        matrix[:3, :3] = tipped @ np.diag([self.wide, self.high, self.wide])
        matrix[:3, 3] = joint - matrix[:3, :3] @ joint
        return matrix


HANDS, FEET = 1.3, 1.2
HAND = "hand_"
GROWN_BY = "grown"
"""What a hand's bone says in its glTF extras: how many times as large it is as moves have it (the game knows it by the same: `src/presentation/battle/babylon/arms/largeHands.ts`)."""
GROWN = [
    Growth("head", 1.42, 1.42, 20),
    *(Growth(f"{HAND}{side}", HANDS, HANDS) for side in "lr"),
    # Feet grow along the ground alone, or they would sink in it.
    *(Growth(f"foot_{side}", FEET, 1.0) for side in "lr"),
]


def grown(skeleton: Skeleton, layers: list[Layer], growths: Sequence[Growth] = GROWN) -> tuple[Skeleton, list[Layer]]:
    """The skeleton and the layers it moves, in these proportions."""
    moves = np.tile(np.eye(4), (len(skeleton.joints), 1, 1))
    # A beast has neither hands nor feet to grow.
    for growth in (growth for growth in growths if growth.bone in skeleton.names):
        moves[list(skeleton.under(growth.bone))] = growth.about(skeleton.place_of(skeleton.names.index(growth.bone))[:3, 3])
    shaped = [replace(layer, points=moved(layer.points, 1.0, layer, moves), normals=unit(moved(layer.normals, 0.0, layer, moves))) for layer in layers]
    hands = {growth.bone: {GROWN_BY: growth.high} for growth in growths if growth.bone.startswith(HAND)}
    return skeleton.shifted([matrix @ skeleton.place_of(joint)[:, 3] for joint, matrix in enumerate(moves)]).noting(hands), shaped


def moved(vectors: np.ndarray, whole: float, layer: Layer, moves: np.ndarray) -> np.ndarray:
    """Points (`whole` 1) or directions (0), each following its bones by their shares."""
    lengths = np.c_[vectors, np.full(len(vectors), whole)]
    return np.einsum("nb,nbij,nj->ni", layer.weights, moves[layer.joints][:, :, :3], lengths)


def unit(vectors: np.ndarray) -> np.ndarray:
    return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-9)
