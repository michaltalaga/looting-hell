"""The bones of a figure's body, apart from the meshes that hang among them in its model."""
from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))
from glb import Glb
from moves import MOVES_IN, place_above, trs


LAST_BONE = 0.08
"""How long a bone with nothing after it is taken to be, in metres."""


@dataclass
class Skeleton:
    nodes: list[dict]
    """The bones and what holds them, as glTF nodes."""
    joints: list[int]
    """The bones' nodes, in the order that meshes number bones."""
    root: int

    @staticmethod
    def of(body: Glb) -> Skeleton:
        old = body.json["nodes"]
        joints = body.json["skins"][0]["joints"]
        kept = [place for place in range(len(old)) if holds(old, place, set(joints))]
        nodes = [{key: value for key, value in old[place].items() if key not in ("mesh", "skin", "extras", "children")} for place in kept]
        for node, place in zip(nodes, kept):
            children = [kept.index(child) for child in old[place].get("children", []) if child in kept]
            if children:
                node["children"] = children
        held = {child for node in nodes for child in node.get("children", [])}
        return Skeleton(nodes, [kept.index(joint) for joint in joints], next(place for place in range(len(nodes)) if place not in held))

    @property
    def names(self) -> list[str]:
        """The bones' names, in the order that meshes number them."""
        return [self.nodes[joint]["name"] for joint in self.joints]

    def place_of(self, joint: int) -> np.ndarray:
        """A bone's place at rest, in the figure's own space."""
        return place_above(self.nodes, self.joints[joint]) @ trs(self.nodes[self.joints[joint]])

    def lines(self) -> dict[str, tuple[np.ndarray, np.ndarray]]:
        """Where each bone starts and ends at rest, by its name: it ends where those that hang from it start."""
        places = {name: self.place_of(joint) for joint, name in enumerate(self.names)}

        def end_of(name: str) -> np.ndarray:
            children = self.nodes[self.joints[self.names.index(name)]].get("children", [])
            after = [places[each][:3, 3] for child in children if (each := self.nodes[child]["name"]) in places and not each.startswith("socket")]
            return np.mean(after, 0) if after else places[name][:3, 3] + places[name][:3, 1] * LAST_BONE

        return {name: (place[:3, 3], end_of(name)) for name, place in places.items()}

    def with_bone(self, name: str, parent: str, place: np.ndarray) -> Skeleton:
        """The same bones and one more, hung from another at this place at rest."""
        above = self.names.index(parent)
        nodes = [dict(node) for node in self.nodes]
        nodes.append({"name": name, "matrix": (np.linalg.inv(self.place_of(above)) @ place).T.reshape(16).tolist()})
        holder = nodes[self.joints[above]]
        holder["children"] = [*holder.get("children", []), len(nodes) - 1]
        return Skeleton([as_moves_need(node) for node in nodes], [*self.joints, len(nodes) - 1], self.root)

    def binds(self) -> np.ndarray:
        """What takes a point of the figure at rest into each bone's own space, as glTF writes it: column by column."""
        return np.array([np.linalg.inv(self.place_of(joint)).T.reshape(16) for joint in range(len(self.joints))], np.float32)

    def shifted(self, spots: list[np.ndarray]) -> Skeleton:
        """The same bones with their joints at these spots, each turned as it was: moves turn every bone anew, so they still fit."""
        places = [self.place_of(joint) for joint in range(len(self.joints))]
        for place, spot in zip(places, spots):
            place[:3, 3] = spot[:3]
        nodes = [dict(node) for node in self.nodes]
        for joint, place in enumerate(places):
            parent = next((above for above, node in enumerate(self.nodes) if self.joints[joint] in node.get("children", [])), None)
            if parent in self.joints:
                nodes[self.joints[joint]]["translation"] = (np.linalg.inv(places[self.joints.index(parent)]) @ place)[:3, 3].tolist()
        return Skeleton(nodes, self.joints, self.root)

    def with_moves_in(self, file: str) -> Skeleton:
        """The same bones, on which a model names the file of the moves it leaves out."""
        return self.noting({self.nodes[self.root]["name"]: {MOVES_IN: file}})

    def noting(self, said: dict[str, dict]) -> Skeleton:
        """The same bones, on which a model notes these things of some, by their names, in their glTF extras."""
        return Skeleton([{**node, "extras": node.get("extras", {}) | said[node["name"]]} if node.get("name") in said else node for node in self.nodes], self.joints, self.root)

    def under(self, bone: str) -> set[int]:
        """A bone and all that hang from it, by their numbers."""
        found = [next(place for place, node in enumerate(self.nodes) if node["name"] == bone)]
        for place in found:
            found += self.nodes[place].get("children", [])
        return {self.joints.index(place) for place in found if place in self.joints}


def as_moves_need(node: dict) -> dict:
    """A node with its place given as a turn and a move, which clips can change, rather than as a matrix."""
    if "matrix" not in node:
        return node
    matrix = np.array(node["matrix"]).reshape(4, 4).T
    return {key: value for key, value in node.items() if key != "matrix"} | {"rotation": turn_of(matrix[:3, :3]), "translation": matrix[:3, 3].tolist()}


def turn_of(axes: np.ndarray) -> list[float]:
    """A turn, whose columns are the axes it leaves, as a quaternion."""
    # Its four numbers are the way that this grid stretches most.
    (a, b, c), (d, e, f), (g, h, i) = axes
    grid = np.array([[a - e - i, 0, 0, 0], [d + b, e - a - i, 0, 0], [g + c, h + f, i - a - e, 0], [h - f, c - g, d - b, a + e + i]]) / 3
    values, ways = np.linalg.eigh(grid)
    return ways[:, values.argmax()].tolist()


def holds(nodes: list[dict], place: int, wanted: set[int]) -> bool:
    """Whether a node is one of these or holds one, however far down."""
    return place in wanted or any(holds(nodes, child, wanted) for child in nodes[place].get("children", []))
