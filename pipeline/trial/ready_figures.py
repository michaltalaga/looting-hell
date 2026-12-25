"""Readies whole figures made elsewhere, rigged and animated, for the trial battle: smaller pictures, only the moves the
battle plays, under the names it plays them by (the file of the rest, which `more_moves.py` writes, is named in the model), and either a bone where each figure's strike ends, which the battle
measures its reach by, or one in each hand that the game puts a weapon in. Shapes, weights and moves stay as made.

Usage: python ready_figures.py <figures.json> <originals folder> <out folder> [id ...]
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))
from glb import CHUNK_HEADER, HEADER, Glb
from moves import MOVES_IN

# The bone the battle measures a figure's reach from when it holds nothing the game put there.
STRIKE_BONE = "socket_hand_r"
FLOAT = 5126
JPEG_QUALITY = 88


class Figure:
    """A GLB being changed in place: its JSON, and the bytes of each of its views."""

    def __init__(self, path: Path) -> None:
        self.glb = Glb(path)
        self.json = self.glb.json
        self.views = [self.glb.binary[view.get("byteOffset", 0) :][: view["byteLength"]] for view in self.json["bufferViews"]]
        self.skin = self.json["skins"][0]
        self.all_binds: np.ndarray | None = None

    def shrink_pictures(self, side: int) -> None:
        for image in self.json["images"]:
            picture = Image.open(io.BytesIO(self.views[image["bufferView"]]))
            if picture.width <= side:
                continue
            small = io.BytesIO()
            picture.convert("RGB").resize((side, side), Image.LANCZOS).save(small, "JPEG", quality=JPEG_QUALITY)
            self.views[image["bufferView"]] = small.getvalue()
            image["mimeType"] = "image/jpeg"

    def keep_moves(self, moves: dict[str, str]) -> None:
        """Keeps these moves alone, given as the battle's name for each and the figure's own."""
        names = {own: name for name, own in moves.items()}
        self.json["animations"] = [{**clip, "name": names[clip["name"]]} for clip in self.json["animations"] if clip["name"] in names]

    def stretch_move(self, name: str, seconds: float) -> None:
        """Makes one of the moves kept last this long."""
        [clip] = [clip for clip in self.json["animations"] if clip["name"] == name]
        inputs = sorted({sampler["input"] for sampler in clip["samplers"]})
        end = max(self.glb.array(old).max() for old in inputs)
        stretched = {old: self.add_times(self.glb.array(old)[:, 0] * seconds / end) for old in inputs}
        for sampler in clip["samplers"]:
            sampler["input"] = stretched[sampler["input"]]

    def add_times(self, times: np.ndarray) -> int:
        kept = times.astype("<f4")
        self.views.append(kept.tobytes())
        self.json["accessors"].append({"bufferView": len(self.views) - 1, "componentType": FLOAT, "count": len(kept), "type": "SCALAR", "min": [float(kept.min())], "max": [float(kept.max())]})
        return len(self.json["accessors"]) - 1

    def name_moves(self, file: str) -> None:
        """Says in the model where the rest of its moves are."""
        [root] = self.json["scenes"][0]["nodes"]
        self.json["nodes"][root].setdefault("extras", {})[MOVES_IN] = file

    def mark_strike(self, bone: str, share: float) -> None:
        """Hangs the strike bone on this one, this share of the way to the furthest point that moves with it."""
        joint = self.joint(bone)
        _, into_bone = self.binds(joint)
        points = self.points_moved_by(joint)
        own = (into_bone @ np.c_[points, np.ones(len(points))].T).T[:, :3]
        self.add_bone(STRIKE_BONE, bone, own[np.linalg.norm(own, axis=1).argmax()] * share)

    def add_bone(self, name: str, parent: str, at: np.ndarray) -> None:
        """Hangs a bone on another, turned as it is, at this place along its axes."""
        joint = self.joint(parent)
        binds, into_bone = self.binds(joint)
        self.json["nodes"].append({"name": name, "translation": np.asarray(at, float).tolist()})
        added = len(self.json["nodes"]) - 1
        self.json["nodes"][self.skin["joints"][joint]].setdefault("children", []).append(added)
        self.skin["joints"].append(added)
        away = np.eye(4)
        away[:3, 3] = -np.asarray(at)
        self.set_binds(np.r_[binds, (away @ into_bone).T.reshape(1, 16)])

    def joint(self, bone: str) -> int:
        return [self.json["nodes"][node]["name"] for node in self.skin["joints"]].index(bone)

    def binds(self, joint: int) -> tuple[np.ndarray, np.ndarray]:
        """Every joint's matrix as glTF writes it, column by column, and this one's as it is read."""
        if self.all_binds is None:
            self.all_binds = self.glb.array(self.skin["inverseBindMatrices"]).astype(np.float32)
        return self.all_binds, self.all_binds[joint].reshape(4, 4).T

    def points_moved_by(self, joint: int) -> np.ndarray:
        """The figure's points that follow this joint more than any other."""
        found = []
        for mesh in self.json["meshes"]:
            for part in mesh["primitives"]:
                places, joints, weights = (self.glb.array(part["attributes"][name]) for name in ("POSITION", "JOINTS_0", "WEIGHTS_0"))
                found.append(places[joints[np.arange(len(joints)), weights.argmax(1)] == joint])
        return np.concatenate(found)

    def set_binds(self, binds: np.ndarray) -> None:
        self.all_binds = binds.astype(np.float32)
        self.views.append(binds.astype("<f4").tobytes())
        self.json["accessors"].append({"bufferView": len(self.views) - 1, "componentType": FLOAT, "count": len(binds), "type": "MAT4"})
        self.skin["inverseBindMatrices"] = len(self.json["accessors"]) - 1

    def write(self, path: Path) -> None:
        """Writes the figure with only the arrays and views still in use."""
        self.renumber_accessors()
        self.pack_views()
        text = json.dumps(self.json, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        total = HEADER + 2 * CHUNK_HEADER + len(text) + len(self.binary)
        path.write_bytes(b"glTF" + struct.pack("<II", 2, total) + struct.pack("<I", len(text)) + b"JSON" + text + struct.pack("<I", len(self.binary)) + b"BIN\0" + self.binary)

    def accessor_users(self) -> list[tuple[dict, str]]:
        """Every place in the JSON that names an accessor: what holds it, and under which key."""
        parts = [part for mesh in self.json["meshes"] for part in mesh["primitives"]]
        samplers = [sampler for clip in self.json["animations"] for sampler in clip["samplers"]]
        return [
            *((part, "indices") for part in parts),
            *((part["attributes"], name) for part in parts for name in part["attributes"]),
            *((sampler, end) for sampler in samplers for end in ("input", "output")),
            *((skin, "inverseBindMatrices") for skin in self.json["skins"]),
        ]

    def renumber_accessors(self) -> None:
        users = self.accessor_users()
        kept = sorted({holder[key] for holder, key in users})
        for holder, key in users:
            holder[key] = kept.index(holder[key])
        self.json["accessors"] = [self.json["accessors"][old] for old in kept]

    def pack_views(self) -> None:
        users = [*self.json["accessors"], *self.json["images"]]
        kept = sorted({user["bufferView"] for user in users})
        for user in users:
            user["bufferView"] = kept.index(user["bufferView"])
        body = bytearray()
        described = []
        for old in kept:
            body += bytes(-len(body) % 4)
            before = self.json["bufferViews"][old] if old < len(self.json["bufferViews"]) else {}
            layout = {key: before[key] for key in ("target", "byteStride") if key in before}
            described.append({**layout, "buffer": 0, "byteOffset": len(body), "byteLength": len(self.views[old])})
            body += self.views[old]
        body += bytes(-len(body) % 4)
        self.json["bufferViews"] = described
        self.json["buffers"] = [{"byteLength": len(body)}]
        self.binary = bytes(body)


def main(figures: Path, originals: Path, out: Path, wanted: list[str]) -> None:
    for name, spec in json.loads(figures.read_text()).items():
        if wanted and name not in wanted:
            continue
        figure = Figure(originals / spec["file"])
        if "picture" in spec:
            figure.shrink_pictures(spec["picture"])
        figure.keep_moves(spec["moves"])
        for move, seconds in spec.get("lasts", {}).items():
            figure.stretch_move(move, seconds)
        if "more" in spec:
            figure.name_moves(spec["more"])
        if "strikes" in spec:
            figure.mark_strike(spec["strikes"]["bone"], spec["strikes"].get("share", 1))
        for hand, bone in spec.get("holds", {}).items():
            figure.add_bone(hand, bone, np.zeros(3))
        ready = out / f"{name}.glb"
        ready.parent.mkdir(parents=True, exist_ok=True)
        figure.write(ready)
        print(name, ready.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4:])
