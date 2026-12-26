"""How a building, or a grave, goes up: which piece each corner of its model belongs to, how such a piece is put up, and when its turn comes.

A building is raised out of its own model: its stone comes out of the ground, its posts are stood up, its boards are
knocked on and its cloth is hauled up. Written into the model itself, as `raising` in its node's glTF extras: for each
piece, in the order its corners lie in the model, how it goes up, how many corners it has, and when its turn comes, from
0 to 1; one that stood in the building at the level below as well also says which it was there, and how far off and how
much larger it stood. The game moves the pieces (`game/src/presentation/camp/babylon/raising/`).

Usage: python raising.py [--to <folder>] [<name> ...]
It writes this into models that are made already, a second or two each; `make.py` runs it for those it made.
"""
import argparse
import json
import re
import struct
import sys
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
PIPELINE = HERE.parent
sys.path[:0] = [str(HERE), *(str(PIPELINE / folder) for folder in ("scenery", "wardrobe", "sculpt"))]

from part import Part, Prop  # noqa: E402  The folders come first.

STONE = {"masonry", "masonry_up", "great_masonry", "rock"}
CLOTH = {"sailcloth", "bandage", "red_cloth", "red_stripes", "gold_stripes", "sacking", "cloth", "black_cloth", "parchment", "blanket"}
LIGHTS = {"ember", "coals", "flame", "soul"}
EARTH, PIT = "soil", "pit"
"""The paint of what was dug, and that of the black floor of a hole."""
LINING = "charred"
"""The paint of the dark sheets inside a wall, behind its boards."""
SMALL, LONG, GREAT = 0.7, 1.0, 1.6
"""A piece no larger than the first is set down by hand; timber as long as the second is raised; what is sculpted as large as the third was dug up on the spot. In metres."""
SLAB, HEAVY = 0.25, 2.0
"""Stone that lies upon something is fitted in if it is thinner than the first, let down if it is smaller than the second, and built up from the ground with the rest if it is larger. In metres."""
THIN = 0.5
"""A plank is less than this thick for its width; a post or a beam isn't. A post is also less than this wide for its length."""
UPRIGHT = 0.8
"""How far up what stands upright points, from 0 for what lies flat to 1."""
TOUCHING = 0.03
"""Small parts no further apart than this are one thing, such as a keg, in metres."""
ON_THE_GROUND = 0.2
"""What starts lower than this stands on the ground, in metres."""
EFFORT = {"heap": 20.0, "dig": 30.0, "rise": 3.0, "line": 0.5, "stand": 2.4, "lower": 1.4, "knock": 1.0, "hoist": 4.0, "unroll": 1.2, "set": 0.6, "kindle": 0.4}
"""How each sort of piece goes up, and how long it is until the next one's turn, next to the others: earth is heaped up ever higher, a hole dug ever wider, stone and great bones rise out of the ground, a wall's dark lining goes up behind its boards, posts are stood up, beams let down into place, planks and shingles knocked on, a tent's cloth hauled up from the ground, other cloth unrolled from its top, small things set down, and fires lit."""
SAME = 0.06
"""Two pieces are the same one if their corners lie no further apart than this, for the larger's size."""
MOST_MOVED = 1.2
"""And if it moved no further than this from one level to the next, in metres."""


@dataclass
class Piece:
    """One thing that goes up at once: a part, or some small ones that make up a thing."""

    parts: list[Part]
    way: str
    turn: float
    """What decides whose turn is first: about how high it stands, in metres."""
    corners: int = 0
    """How many of the model's corners are its."""
    held_by: "list[Piece]" = field(default_factory=list)
    """What a small thing lies on or hangs on."""
    is_edging: bool = False
    """Whether it lies on the ground round a hole, on nothing else."""

    @property
    def points(self) -> np.ndarray:
        return np.concatenate([part.points for part in self.parts])


def pieces_of(parts: Sequence[Part]) -> list[Piece]:
    """The pieces a building is put up from, in the order of its parts."""
    pitched = in_tents(parts)
    top = max(float(part.points[:, 2].max()) for part in parts)
    made: list[Piece] = []
    for part, in_tent in zip(parts, pitched):
        way = way_of(part, in_tent)
        before = made[-1] if made else None
        if before and before.way == way == "set" and near(before.points, part.points):
            before.parts.append(part)
        else:
            made.append(Piece([part], way, 0))
    is_dug = any(part.paint == PIT for part in parts)
    for piece in made:
        piece.is_edging = is_dug and piece.way == "set" and lowest(piece) < ON_THE_GROUND
        piece.turn = turn_of(piece, top, pitched_top(parts, pitched), is_dug)
    after_what_holds_them(made)
    return made


def after_what_holds_them(pieces: Sequence[Piece]) -> None:
    """Small things that lie on others, or hang on them, go there after them."""
    holding = [piece for piece in pieces if piece.way not in ("kindle", "dig")]
    for piece in from_below(pieces):
        if piece.is_edging:
            continue
        low = lowest(piece)
        piece.held_by = [other for other in holding if other is not piece and (other.way == "rise" or lowest(other) < low) and near(other.points, piece.points)]
        piece.turn = max([piece.turn, *(other.turn + 0.01 for other in piece.held_by)])


def from_below(pieces: Sequence[Piece]) -> list[Piece]:
    """The small things among them, the lowest first, so that each comes after those that hold it."""
    return sorted((piece for piece in pieces if piece.way == "set"), key=lowest)


def way_of(part: Part, in_tent: bool) -> str:
    size = np.ptp(part.points, 0)
    if part.paint in LIGHTS:
        return "kindle"
    if part.paint == PIT:
        return "dig"
    if part.paint == EARTH and part.clay:
        return "heap"
    if part.paint in STONE:
        if part.points[:, 2].min() < ON_THE_GROUND or size.max() >= HEAVY:
            return "rise"
        return "knock" if size.min() < SLAB else "lower"
    if in_tent:
        return "hoist"
    if part.clay or size.max() < (LONG if part.paint == "bone" else SMALL):
        return "rise" if size.max() >= GREAT else "set"
    if part.paint in CLOTH:
        return "unroll"
    if part.paint == LINING and np.sort(size)[1] >= LONG:
        return "line"
    long, wide, up = lie_of(part)
    if long < LONG or part.half[2] < THIN * min(part.half[1], 1):
        return "knock"
    return "stand" if up > UPRIGHT and wide < THIN * long else "lower"


def lie_of(part: Part) -> tuple[float, float, float]:
    """How long and how wide a part is, and how far up it points along its length."""
    middle = part.points - part.points.mean(0)
    ways = np.linalg.svd(middle, full_matrices=False)[2]
    return float(np.ptp(middle @ ways[0])), float(np.ptp(middle @ ways[1])), abs(float(ways[0][2]))


def in_tents(parts: Sequence[Part]) -> list[bool]:
    """Which parts are the cloth of a tent: sheets joined along their edges into one that comes down to the ground."""
    sheets = [index for index, part in enumerate(parts) if part.paint in CLOTH and not part.clay and np.ptp(part.points, 0).max() >= SMALL]
    places = {index: {tuple(point) for point in np.round(parts[index].points, 3).tolist()} for index in sheets}
    grounded = {index for index in sheets if parts[index].points[:, 2].min() < ON_THE_GROUND}
    reached = set(grounded)
    while grounded:
        grounded = {index for index in sheets if index not in reached and any(places[index] & places[other] for other in grounded)}
        reached |= grounded
    return [index in reached for index in range(len(parts))]


def pitched_top(parts: Sequence[Part], pitched: Sequence[bool]) -> float:
    return max((float(part.points[:, 2].max()) for part, in_tent in zip(parts, pitched) if in_tent), default=0)


def turn_of(piece: Piece, top: float, tent_top: float, is_dug: bool) -> float:
    """What a thing stands on goes up before it: whatever starts lower first, a great sculpted thing once the building is half as high as it, a tent's cloth once all its poles stand, what lies about on the ground after the building, and the fires last. Earth is heaped up before anything is stood in it. A hole and the earth out of it are the last, so that they are the first to go as it is filled in, and what lies round its edge after them."""
    points = piece.points
    low = lowest(piece)
    match piece.way:
        case "heap":
            return top + 1.1 if is_dug else low - 2
        case "dig":
            return top + 1
        case "rise" if piece.parts[0].clay:
            return float(points[:, 2].mean())
        case "rise":
            return low - 1 if low < ON_THE_GROUND else low
        case "stand":
            return low - 0.5
        case "hoist":
            return tent_top - 0.1
        case "set" if piece.is_edging:
            return low
        case "set":
            return top + 0.5 if low < ON_THE_GROUND else low + 0.6
        case "kindle":
            return top + 1
        case _:
            return low


def near(one: np.ndarray, other: np.ndarray) -> bool:
    """Whether the boxes round two parts all but touch."""
    return bool((np.maximum(one.min(0), other.min(0)) - np.minimum(one.max(0), other.max(0)) < TOUCHING).all())


def standing(prop: Prop) -> list[Part]:
    """A prop's parts as they stand in its model."""
    import bake
    from part import warped

    points = np.concatenate([part.points for part in prop.parts])
    low, high = points.min(0), points.max(0)
    return bake.fitted([warped(part, prop.warp) if prop.warp else part for part in prop.parts], (*(high - low)[:2].tolist(), float(high[2])))


class Model:
    """A model of one mesh in a GLB, whose JSON can be written anew."""

    def __init__(self, path: Path) -> None:
        self.path = path
        data = path.read_bytes()
        long = struct.unpack("<I", data[12:16])[0]
        self.json = json.loads(data[20 : 20 + long])
        self.binary = data[20 + long :]
        self.mesh = self.json["meshes"][0]["primitives"][0]

    def numbers(self, accessor: int) -> np.ndarray:
        about = self.json["accessors"][accessor]
        view = self.json["bufferViews"][about["bufferView"]]
        kind = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[about["componentType"]]
        wide = {"SCALAR": 1, "VEC3": 3}[about["type"]]
        start = 8 + view.get("byteOffset", 0) + about.get("byteOffset", 0)
        return np.frombuffer(self.binary, kind, about["count"] * wide, start).reshape(-1, wide)

    @property
    def corners(self) -> np.ndarray:
        """Where its corners are, on the axes it was made on: z up, y to its back."""
        x, y, z = self.numbers(self.mesh["attributes"]["POSITION"]).T
        return np.stack([x, -z, y], -1)

    @property
    def triangles(self) -> np.ndarray:
        return self.numbers(self.mesh["indices"]).reshape(-1, 3)

    def note(self, name: str, said: object) -> None:
        """Writes a note into its node's extras."""
        self.json["nodes"][0].setdefault("extras", {})[name] = said
        text = json.dumps(self.json, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        whole = 20 + len(text) + len(self.binary)
        self.path.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, whole, len(text), b"JSON") + text + self.binary)


def counted(model: Model, pieces: Sequence[Piece]) -> list[Piece]:
    """The pieces with how many of the model's corners are theirs, without those nobody can see. The model keeps its corners in the order of the parts."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    corners, triangles = model.corners, model.triangles
    at: dict[bytes, set[int]] = {}
    for index, piece in enumerate(pieces):
        for point in piece.points + 0.0:
            at.setdefault(point.astype(np.float32).tobytes(), set()).add(index)
    joined = coo_matrix((np.ones(2 * len(triangles)), (triangles[:, [0, 1]].ravel(), triangles[:, [1, 2]].ravel())), (len(corners),) * 2)
    count, patch = connected_components(joined, directed=False)
    # Two pieces may meet at a corner, never at a whole patch.
    whose: list[set[int] | None] = [None] * count
    for corner, part_of in zip(corners + 0.0, patch):
        there = at.get(corner.astype(np.float32).tobytes(), set())
        held = whose[part_of]
        whose[part_of] = there if held is None else held & there
    owners = []
    for part_of in patch:
        possible = [index for index in whose[part_of] or () if index >= (owners[-1] if owners else 0)]
        if not possible:
            raise ValueError(f"{model.path.stem} isn't made of these parts: make it anew")
        owners.append(min(possible))
    for index, piece in enumerate(pieces):
        piece.corners = owners.count(index)
    return [piece for piece in pieces if piece.corners]


def turns(pieces: Sequence[Piece]) -> dict[int, float]:
    """When each piece's turn comes, from 0 to 1, by its place among them: one after another, longer after those that take longer."""
    order = sorted(range(len(pieces)), key=lambda index: pieces[index].turn)
    efforts = np.array([EFFORT[pieces[index].way] for index in order])
    before = np.concatenate([[0], np.cumsum(efforts)[:-1]]) / efforts.sum()
    return {index: round(float(share), 3) for index, share in zip(order, before)}


def same(one: Piece, other: Piece) -> tuple[np.ndarray, float] | None:
    """How far a piece moved from one level to the next, and how much larger it became, if it is the same one."""
    if [(part.paint, len(part.points), len(part.faces)) for part in one.parts] != [(part.paint, len(part.points), len(part.faces)) for part in other.parts]:
        return None
    (before, middle), (after, moved) = ((piece.points - piece.points.mean(0), piece.points.mean(0)) for piece in (one, other))
    size = np.linalg.norm(after, axis=1).max()
    larger = float(np.linalg.norm(after) / max(np.linalg.norm(before), 1e-9))
    if np.linalg.norm(moved - middle) > MOST_MOVED or np.abs(after - before * larger).max() > SAME * size:
        return None
    return moved - middle, larger


def staying(pieces: Sequence[Piece], old: Sequence[Piece]) -> dict[int, tuple[int, np.ndarray, float]]:
    """Which pieces stood in the building at the level below: which of its pieces each was, how far it moved since and how much larger it became. One that would be left hanging in the air as the rest is taken down, and a small thing on something new, go there anew."""
    left = dict(enumerate(old))
    found: dict[int, tuple[int, np.ndarray, float]] = {}
    for index, piece in enumerate(pieces):
        for number, before in left.items():
            if moved := same(before, piece):
                found[index] = (number, *moved)
                del left[number]
                break
    firm: list[Piece] = []
    for index, (number, *_) in sorted(found.items(), key=lambda each: lowest(old[each[1][0]])):
        before = old[number]
        if lowest(before) < ON_THE_GROUND or any(near(other.points, before.points) for other in firm):
            firm.append(before)
        else:
            del found[index]
    places = {id(piece): index for index, piece in enumerate(pieces)}
    for piece in from_below(pieces):
        if any(id(other) in places and places[id(other)] not in found for other in piece.held_by):
            found.pop(places[id(piece)], None)
    return found


def lowest(piece: Piece) -> float:
    return float(piece.points[:, 2].min())


def write(names: Sequence[str], folder: Path) -> None:
    """Writes into these models how they go up."""
    import shapes

    for name in names:
        pieces = counted(Model(folder / f"{name}.glb"), pieces_of(standing(shapes.SHAPES[name]())))
        below = level_below(name)
        old = counted(Model(folder / f"{below}.glb"), pieces_of(standing(shapes.SHAPES[below]()))) if below in shapes.SHAPES else []
        stayed = staying(pieces, old)
        due = turns(pieces)
        said = []
        for index, piece in enumerate(pieces):
            line = [piece.way, piece.corners, due[index]]
            if index in stayed:
                number, by, larger = stayed[index]
                # Where it stood, from where it stands now, on the model's axes: y up, z to its front.
                line.append([number, *(round(float(way), 3) for way in (-by[0], -by[2], by[1])), round(1 / larger, 3)])
            said.append(line)
        Model(folder / f"{name}.glb").note("raising", said)
        print(name, len(said), "pieces,", len(stayed), "of", len(old), "stay", flush=True)


def level_below(name: str) -> str:
    """The model of a building at the level below, or a name no model has."""
    found = re.fullmatch(r"(.+)-(\d+)", name)
    return f"{found[1]}-{int(found[2]) - 1}" if found else ""


def goes_up(name: str) -> bool:
    """Whether a model is raised in the game: a building at any of its levels, the plot it is raised on, and a grave, open or filled in."""
    return name in ("empty-plot", "open-grave") or re.fullmatch(r".+-\d+|grave-.+", name) is not None


def raised_from(made: Sequence[str]) -> list[str]:
    """The models that say how they go up in words of these: they themselves, and each building at the level above."""
    import shapes

    return [name for name in shapes.SHAPES if goes_up(name) and (name in made or level_below(name) in made)]


if __name__ == "__main__":
    import bpy
    import shapes

    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("names", nargs="*")
    asked.add_argument("--to", type=Path, default=PIPELINE.parent / "game" / "public" / "models" / "camp")
    given = asked.parse_args()
    bpy.ops.wm.read_homefile(use_empty=True)
    write([name for name in raised_from(given.names or list(shapes.SHAPES)) if (given.to / f"{name}.glb").exists()], given.to)
