"""A model of the camp's as it was written, and which of its corners are of which of the parts it was made from: what `raising.py`, `wind.py` and `stands.py` tell the game about it goes by that."""
from collections.abc import Sequence
from pathlib import Path

import numpy as np

from glb import Glb, write_glb
from part import Part, Prop


def standing(prop: Prop) -> list[Part]:
    """A prop's parts as they stand in its model."""
    import bake

    points = np.concatenate([part.points for part in prop.parts])
    low, high = points.min(0), points.max(0)
    return bake.standing(prop, (*(high - low)[:2].tolist(), float(high[2])))


class Model:
    """A model of one mesh in a GLB, whose JSON can be written anew."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.glb = Glb(path)
        self.mesh = self.glb.json["meshes"][0]["primitives"][0]

    @property
    def corners(self) -> np.ndarray:
        """Where its corners are, on the axes it was made on: z up, y to its back."""
        x, y, z = self.glb.array(self.mesh["attributes"]["POSITION"]).T
        return np.stack([x, -z, y], -1)

    @property
    def triangles(self) -> np.ndarray:
        return self.glb.array(self.mesh["indices"]).reshape(-1, 3)

    def note(self, name: str, said: object) -> None:
        """Writes a note into its node's extras; one that says nothing is taken out."""
        extras = self.glb.json["nodes"][0].setdefault("extras", {})
        if extras.get(name) == said:
            return
        extras[name] = said
        if said is None:
            del extras[name]
        write_glb(self.path, self.glb.json, self.glb.binary)


def runs(model: Model, things: Sequence[np.ndarray]) -> list[range]:
    """Which of the model's corners are of each of these things, given by their points; none of one that nobody can see. The model keeps its corners in the order of the parts."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    corners, triangles = model.corners, model.triangles
    at: dict[bytes, set[int]] = {}
    for index, points in enumerate(things):
        for point in points + 0.0:
            at.setdefault(point.astype(np.float32).tobytes(), set()).add(index)
    joined = coo_matrix((np.ones(2 * len(triangles)), (triangles[:, [0, 1]].ravel(), triangles[:, [1, 2]].ravel())), (len(corners),) * 2)
    count, patch = connected_components(joined, directed=False)
    # Two things may meet at a corner, never at a whole patch.
    whose: list[set[int] | None] = [None] * count
    for corner, part_of in zip(corners + 0.0, patch):
        there = at.get(corner.astype(np.float32).tobytes(), set())
        held = whose[part_of]
        whose[part_of] = there if held is None else held & there
    owners: list[int] = []
    for part_of in patch:
        possible = [index for index in whose[part_of] or () if index >= (owners[-1] if owners else 0)]
        if not possible:
            raise ValueError(f"{model.path.stem} isn't made of these parts: make it anew")
        owners.append(min(possible))
    starts = np.searchsorted(owners, range(len(things) + 1)).tolist()
    return [range(first, after) for first, after in zip(starts, starts[1:])]
