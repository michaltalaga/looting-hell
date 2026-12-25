"""Makes the pixel fighters of the hex battle out of a few finished ones: each fighter type takes a figure, its own
colours and build, and the moves the battle plays.

Usage: python make_pixel_fighters.py <fighters.json> <out folder> [id ...]

fighters.json holds the figures (which colours of their picture belong to what, by the part of the body they are on, and
the clips they need from elsewhere) and the fighters (their figure, colours, build and clips). The figures are GLBs beside it. Every fighter made is
listed in the out folder's made.json with what it was made from.
"""
import json
import sys
from pathlib import Path

import numpy as np

import oklab
from glb import Glb, GlbWriter
from moves import TRAVELLING, aimed, on_the_spot, trs, write_clip

# Bones hang their eyes and what fighters wear and hold at these; the face moves with the head's.
HEAD_SOCKET = "socket_head"
# An eye's width and height, in metres.
EYE_SIZE = [0.016, 0.03]
SHARES = 65535
BYTE_SHARES = 255


def hex_to_rgb(text: str) -> np.ndarray:
    return np.array([int(text[place : place + 2], 16) for place in (1, 3, 5)], np.uint8)


class Figure:
    """A finished fighter: its mesh with each triangle's bone, its picture, and its skeleton."""

    def __init__(self, glb: Glb, spec: dict) -> None:
        self.glb = glb
        primitive = glb.json["meshes"][0]["primitives"][0]
        fields = primitive["attributes"]
        self.places = glb.array(fields["POSITION"]).astype(np.float32)
        self.normals = glb.array(fields["NORMAL"]).astype(np.float32)
        self.uvs = glb.array(fields["TEXCOORD_0"]).astype(np.float32)
        self.joints = glb.array(fields["JOINTS_0"]).astype(np.uint8)
        self.weights = glb.array(fields["WEIGHTS_0"]).astype(np.float64)
        self.triangles = glb.array(primitive["indices"]).reshape(-1, 3)
        self.picture = glb.picture()
        names = glb.names()
        self.joint_names = [names[node] for node in glb.json["skins"][0]["joints"]]
        self.without(spec.get("without", []))

    def bones(self) -> np.ndarray:
        """The bone each triangle follows most."""
        most = self.joints[np.arange(len(self.joints)), self.weights.argmax(1)]
        return most[self.triangles[:, 0]]

    def without(self, bones: list[str]) -> None:
        """Takes away the triangles that follow these bones, such as a third arm."""
        gone = {place for place, name in enumerate(self.joint_names) if name in bones}
        if gone:
            self.triangles = self.triangles[[bone not in gone for bone in self.bones()]]


def texel_bones(figure: Figure) -> np.ndarray:
    """The bone each texel of the picture lies on, spread a few texels past the triangles' edges; -1 where none is."""
    size = figure.picture.shape[0]
    owner = np.full((size, size), -1, int)
    for corners, bone in zip(figure.uvs[figure.triangles] * size, figure.bones(), strict=True):
        low = np.clip(np.floor(corners.min(0) - 1), 0, size - 1).astype(int)
        high = np.clip(np.ceil(corners.max(0) + 1), 0, size - 1).astype(int)
        columns, rows = np.meshgrid(np.arange(low[0], high[0] + 1) + 0.5, np.arange(low[1], high[1] + 1) + 0.5)
        a, b, c = corners
        whole = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(whole) < 1e-9:
            continue
        u = ((columns - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (rows - a[1])) / whole
        v = ((b[0] - a[0]) * (rows - a[1]) - (columns - a[0]) * (b[1] - a[1])) / whole
        inside = (u >= -0.1) & (v >= -0.1) & (u + v <= 1.1)
        owner[low[1] : high[1] + 1, low[0] : high[0] + 1][inside] = bone
    for _ in range(3):
        for axis, way in ((0, 1), (0, -1), (1, 1), (1, -1)):
            beside = np.roll(owner, way, axis)
            owner = np.where(owner < 0, beside, owner)
    return owner


def recoloured(figure: Figure, areas: list[dict], colours: dict[str, str]) -> np.ndarray:
    """The picture with each area in its new colour, its shades as far from it as they were from the old one."""
    owner = texel_bones(figure)
    result = figure.picture.copy()
    done = np.zeros(owner.shape, bool)
    for area in areas:
        own = np.zeros(owner.shape, bool)
        for colour in area["colours"]:
            own |= (figure.picture == hex_to_rgb(colour)).all(2)
        if "bones" in area:
            own &= np.isin(owner, [place for place, name in enumerate(figure.joint_names) if name.rstrip("lr").rstrip("_") in area["bones"]])
        own &= ~done
        colour = colours.get(area["name"])
        if not colour and area.get("optional"):
            continue
        done |= own
        if not colour or not own.any():
            continue
        shades = oklab.from_rgb(figure.picture[own]) - oklab.from_rgb(hex_to_rgb(area["colours"][0])[None])
        shades[:, 1:] *= 0.5
        result[own] = oklab.to_rgb(oklab.from_rgb(hex_to_rgb(colour)[None]) + shades)
    return result


def skeleton_nodes(figure: Figure, spec: dict, build: list[float]) -> list[dict]:
    """The figure's nodes with its build and its face, which moves from the head to the head's socket."""
    nodes = json.loads(json.dumps(figure.glb.json["nodes"]))
    by_name = {node["name"]: node for node in nodes}
    gone = spec.get("without", [])
    for node in nodes:
        node.pop("mesh", None), node.pop("skin", None)
        extras = node.pop("extras", {})
        if "face" in extras:
            by_name[HEAD_SOCKET]["extras"] = {"face": face_at_socket(extras["face"], by_name[HEAD_SOCKET])}
    mesh = by_name["fighter"]
    mesh |= {"mesh": 0, "skin": 0}
    root = nodes[figure.glb.json["scenes"][0]["nodes"][0]]
    # Width, height and depth: the whole skeleton is scaled, so what the fighter holds grows with them.
    root["scale"] = [build[0], build[1], build[0]]
    for node in nodes:
        if "children" in node:
            node["children"] = [child for child in node["children"] if nodes[child]["name"] not in gone]
            if not node["children"]:
                del node["children"]
    return nodes


def face_at_socket(face: dict, socket: dict) -> dict:
    """The face measured from the head's socket, as the game reads it."""
    inverse = np.linalg.inv(trs(socket))
    turn = inverse[:3, :3]
    points = [(inverse @ [*eye, 1])[:3] for eye in face["eyes"]]
    return {
        "eyes": [np.round(point, 5).tolist() for point in points],
        "ahead": np.round(turn @ face["ahead"], 4).tolist(),
        "side": np.round(turn @ face["side"], 4).tolist(),
        "size": EYE_SIZE,
        "ink": face["dark"],
    }


def make(figure: Figure, spec: dict, fighter: dict, moves: dict[str, Glb], out: Path) -> None:
    picture = recoloured(figure, spec["areas"], fighter["colours"])
    writer = GlbWriter()
    used = np.unique(figure.triangles)
    renumbered = np.zeros(len(figure.places), np.uint16)
    renumbered[used] = np.arange(len(used))
    nodes = skeleton_nodes(figure, spec, fighter["build"])
    joints = figure.glb.json["skins"][0]["joints"]
    kept = [place for place, name in enumerate(figure.joint_names) if name not in spec.get("without", [])]
    joint_at = np.zeros(len(joints), np.uint8)
    joint_at[kept] = np.arange(len(kept))
    weights = figure.weights[used] * np.isin(figure.joints[used], kept)
    weights /= weights.sum(1, keepdims=True)
    fields = {
        "POSITION": writer.add(figure.places[used], bounds=True),
        "NORMAL": writer.add(figure.normals[used]),
        "TEXCOORD_0": writer.add(np.round(np.clip(figure.uvs[used], 0, 1) * SHARES).astype(np.uint16), normalised=True),
        "JOINTS_0": writer.add(joint_at[figure.joints[used]] * (weights > 0).astype(np.uint8)),
        "WEIGHTS_0": writer.add(np.round(weights * BYTE_SHARES).astype(np.uint8), normalised=True),
    }
    binds = figure.glb.array(figure.glb.json["skins"][0]["inverseBindMatrices"]).astype(np.float32)[kept]
    writer.json |= {
        "scene": 0,
        "scenes": figure.glb.json["scenes"],
        "nodes": nodes,
        "meshes": [{"name": "fighter", "primitives": [{"attributes": fields, "indices": writer.add(renumbered[figure.triangles].reshape(-1)), "material": 0}]}],
        "skins": [{"joints": [joints[place] for place in kept], "inverseBindMatrices": writer.add(binds)}],
        "materials": [{"name": "paint", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": writer.add_picture(picture)}, "metallicFactor": 0}}],
        "textures": [{"source": 0, "sampler": 0}],
        "samplers": [{"magFilter": 9728, "minFilter": 9728}],
    }
    writer.json["animations"] = []
    for name, clip in fighter["clips"].items():
        keys = clip_keys(figure, moves, clip)
        if name not in TRAVELLING:
            keys = on_the_spot(keys, nodes)
        if "aims" in clip:
            keys = aimed(keys, nodes, clip["aims"])
        writer.json["animations"].append(write_clip(writer, name, keys, nodes, clip.get("seconds")))
    writer.write(out)


def clip_keys(figure: Figure, moves: dict[str, Glb], clip: dict) -> dict:
    """A clip of the figure's own, or of another body on the same skeleton, whose head's nod is left out: it isn't this head's."""
    if "from" not in clip:
        return figure.glb.clip(clip["clip"])
    return {key: value for key, value in moves[clip["from"]].clip(clip["clip"]).items() if key[0] != "head"}


def main() -> None:
    spec_path, out = Path(sys.argv[1]), Path(sys.argv[2])
    wanted = set(sys.argv[3:])
    spec = json.loads(spec_path.read_text())
    out.mkdir(parents=True, exist_ok=True)
    figures = {name: Figure(Glb(spec_path.parent / figure["file"]), figure) for name, figure in spec["figures"].items()}
    moves = {name: Glb(spec_path.parent / file) for name, file in spec["moves"].items()}
    made_path = out / "made.json"
    made = json.loads(made_path.read_text()) if made_path.exists() else {}
    for name, fighter in spec["fighters"].items():
        if wanted and name not in wanted:
            continue
        fighter = {**fighter, "clips": {**spec["clips"], **spec["figures"][fighter["figure"]].get("clips", {}), **fighter.get("clips", {})}}
        make(figures[fighter["figure"]], spec["figures"][fighter["figure"]], fighter, moves, out / f"{name}.glb")
        made[name] = {"figure": fighter["figure"], "colours": fighter["colours"], "build": fighter["build"], "clips": fighter["clips"]}
        print(name, (out / f"{name}.glb").stat().st_size // 1024, "KB")
    made_path.write_text(json.dumps(dict(sorted(made.items())), indent=2) + "\n")


if __name__ == "__main__":
    main()
