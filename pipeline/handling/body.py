"""A build's bones and its library of moves, posed for all frames of a move at once."""
from __future__ import annotations

import sys
from collections.abc import Collection
from dataclasses import dataclass
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))
from glb import Glb
from moves import sampled
from turns import matrices, quaternions

HIPS = "pelvis"
SOCKETS = ("socket_hand_r", "socket_hand_l")


class Body:
    def __init__(self, library: Glb) -> None:
        self.library = library
        self.nodes = library.json["nodes"]
        self.names = library.names()
        self.above = [next((above for above, node in enumerate(self.nodes) if place in node.get("children", [])), None) for place in range(len(self.nodes))]
        self.order = sorted(range(len(self.nodes)), key=self.depth)
        self.turns = matrices(np.array([node.get("rotation", [0, 0, 0, 1]) for node in self.nodes], float))
        self.moves = np.array([node.get("translation", [0, 0, 0]) for node in self.nodes], float)
        self.learned: dict[str, dict] = {}
        """Moves made for it that its library lacks, on top of which others may be made."""

    def clip(self, name: str) -> dict:
        """A move's keys: one it learned, or the library's."""
        return self.learned.get(name) or self.library.clip(name)

    def depth(self, place: int) -> int:
        above = self.above[place]
        return 0 if above is None else 1 + self.depth(above)

    def at(self, name: str) -> int:
        return self.names.index(name)

    def lasts(self, clip: str) -> float:
        return max(times[-1] for times, _ in self.clip(clip).values())

    def posed(self, clip: str, at: np.ndarray) -> Pose:
        """The body as a clip of the library has it at these times."""
        turns, moves = (np.repeat(rest[None], len(at), 0) for rest in (self.turns, self.moves))
        for (bone, path), (times, values) in self.clip(clip).items():
            if path == "rotation":
                # Neighbouring keys take the short way round.
                flips = np.cumprod(np.where((values[1:] * values[:-1]).sum(1) < 0, -1, 1))
                values = np.concatenate([values[:1], values[1:] * flips[:, None]])
                turns[:, self.at(bone)] = matrices(sampled(times, values, at))
            elif path == "translation":
                moves[:, self.at(bone)] = sampled(times, values, at)
        return Pose(self, turns, moves)


@dataclass
class Pose:
    """Every bone's own turn and move, frame by frame. A bone is turned or moved in the figure's space, and all that hangs from it goes along."""

    body: Body
    turns: np.ndarray
    moves: np.ndarray

    def copy(self) -> Pose:
        return Pose(self.body, self.turns.copy(), self.moves.copy())

    def places(self) -> tuple[np.ndarray, np.ndarray]:
        """Each bone's turn and spot in the figure's space, by its number."""
        turns, spots = np.empty_like(self.turns), np.empty_like(self.moves)
        for place in self.body.order:
            above = self.body.above[place]
            if above is None:
                turns[:, place], spots[:, place] = self.turns[:, place], self.moves[:, place]
            else:
                turns[:, place] = turns[:, above] @ self.turns[:, place]
                spots[:, place] = spots[:, above] + (turns[:, above] @ self.moves[:, place, :, None])[..., 0]
        return turns, spots

    def place(self, bone: str) -> tuple[np.ndarray, np.ndarray]:
        turns, spots = self.places()
        return turns[:, self.body.at(bone)], spots[:, self.body.at(bone)]

    def turn_to(self, bone: str, turns: np.ndarray) -> None:
        """Turns a bone so that this is its turn in the figure's space."""
        place = self.body.at(bone)
        self.turns[:, place] = np.swapaxes(self.places()[0][:, self.body.above[place]], -1, -2) @ turns

    def turn_by(self, bone: str, turns: np.ndarray) -> None:
        """Turns a bone further about its own joint, along the figure's axes."""
        self.turn_to(bone, turns @ self.place(bone)[0])

    def move_to(self, bone: str, spots: np.ndarray) -> None:
        place, (turns, all_spots) = self.body.at(bone), self.places()
        above = self.body.above[place]
        self.moves[:, place] = (np.swapaxes(turns[:, above], -1, -2) @ (spots - all_spots[:, above])[..., None])[..., 0]

    def keys(self, times: np.ndarray, travels: Collection[str] = (HIPS, *SOCKETS)) -> dict:
        """The pose as a clip's keys: every bone's turn, and the moves of those that travel: the hips and what the hands hold."""
        found = {}
        for place, name in enumerate(self.body.names):
            if self.body.above[place] is None or self.body.nodes[place].get("mesh") is not None:
                continue
            found[(name, "rotation")] = (times, quaternions(self.turns[:, place]))
            if name in travels:
                found[(name, "translation")] = (times, self.moves[:, place])
        return found
