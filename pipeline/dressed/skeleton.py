"""The bones of a figure's body, apart from the meshes that hang among them in its model."""
from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))
from glb import Glb
from moves import place_above, trs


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

    def under(self, bone: str) -> set[int]:
        """A bone and all that hang from it, by their numbers."""
        found = [next(place for place, node in enumerate(self.nodes) if node["name"] == bone)]
        for place in found:
            found += self.nodes[place].get("children", [])
        return {self.joints.index(place) for place in found if place in self.joints}


def holds(nodes: list[dict], place: int, wanted: set[int]) -> bool:
    """Whether a node is one of these or holds one, however far down."""
    return place in wanted or any(holds(nodes, child, wanted) for child in nodes[place].get("children", []))
