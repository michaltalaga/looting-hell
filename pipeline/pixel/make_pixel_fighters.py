"""Makes the pixel fighters of the hex battle out of a few finished ones: each fighter type takes a figure, its own
colours and build, and the moves the battle plays.

Usage: python make_pixel_fighters.py <fighters.json> <out folder> [id ...]

fighters.json holds the figures (which colours of their picture belong to what, by the part of the body they are on)
and the fighters (their figure, colours, build and clips). The figures are GLBs beside it. Every fighter made is
listed in the out folder's made.json with what it was made from.
"""
import json
import sys
from pathlib import Path

import numpy as np

import oklab
from glb import Glb, GlbWriter

# Bones hang their eyes and what fighters wear and hold at these; the face moves with the head's.
HEAD_SOCKET = "socket_head"
# Keys a second kept of each clip: enough for figures a few dozen pixels tall.
KEYS_A_SECOND = 12
# The bone the whole body hangs from, and the only clips in which it may leave its spot: everywhere else the game moves
# the fighter, and a swing that walks on by itself (some of the library's do, by up to 2.7 metres) goes through its target.
HIPS = "pelvis"
TRAVELLING = {"death"}
# How far from its spot the hips may sway in the others, in metres.
SWAY = 0.06
# Which way fighters face, and which way parts held in a hand lie along its socket.
AHEAD = np.array([0.0, 0.0, 1.0])
ALONG_HELD = np.array([0.0, 1.0, 0.0])
# A bone that turns or moves less than this over a clip holds still in it, in quaternion units and metres.
STILL = 0.0015
# An eye's width and height, in metres.
EYE_SIZE = [0.016, 0.03]
SHARES = 65535
BYTE_SHARES = 255


def hex_to_rgb(text: str) -> np.ndarray:
    return np.array([int(text[place : place + 2], 16) for place in (1, 3, 5)], np.uint8)


def trs(node: dict) -> np.ndarray:
    """A node's own matrix, for columns of points."""
    x, y, z, w = node.get("rotation", [0, 0, 0, 1])
    turn = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    matrix = np.eye(4)
    matrix[:3, :3] = turn * np.array(node.get("scale", [1, 1, 1]))
    matrix[:3, 3] = node.get("translation", [0, 0, 0])
    return matrix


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


def sampled(times: np.ndarray, values: np.ndarray, at: np.ndarray) -> np.ndarray:
    """The values at these times, on straight lines between the keys."""
    return np.stack([np.interp(at, times, values[:, axis]) for axis in range(values.shape[1])], 1)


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


def on_the_spot(keys: dict, nodes: list[dict]) -> dict:
    """The clip with its hips kept over the fighter's spot: they sway, rise, sink and turn, but go nowhere."""
    if (HIPS, "translation") not in keys:
        return keys
    to_world = place_above(nodes, next(place for place, node in enumerate(nodes) if node["name"] == HIPS))
    times, values = keys[(HIPS, "translation")]
    world = values @ to_world[:3, :3].T + to_world[:3, 3]
    world[:, [0, 2]] = np.clip(world[:, [0, 2]], -SWAY, SWAY)
    return keys | {(HIPS, "translation"): (times, (world - to_world[:3, 3]) @ np.linalg.inv(to_world[:3, :3]).T)}


def place_above(nodes: list[dict], place: int) -> np.ndarray:
    """Where a node's parent stands in the model."""
    parent = next((above for above, node in enumerate(nodes) if place in node.get("children", [])), None)
    return np.eye(4) if parent is None else place_above(nodes, parent) @ trs(nodes[parent])


def aimed(keys: dict, nodes: list[dict], socket: str) -> dict:
    """The clip with what hangs at a hand's socket turned in the hand, so that it points straight ahead halfway through the
    clip: the library's shot is a pistol's, and what is made to be swung stands up in that hand."""
    place = next(at for at, node in enumerate(nodes) if node["name"] == socket)
    halfway = max(times[-1] for times, _ in keys.values()) / 2
    posed = [node | {path: sampled(*keys[(node["name"], path)], np.array([halfway]))[0].tolist() for path in ("rotation", "translation") if (node["name"], path) in keys} for node in nodes]
    ahead = (place_above(posed, place) @ trs(posed[place]))[:3, :3].T @ AHEAD
    turn = turn_between(ALONG_HELD, ahead / np.linalg.norm(ahead))
    times, values = keys.get((socket, "rotation"), (np.zeros(1), np.array([nodes[place].get("rotation", [0, 0, 0, 1])])))
    return keys | {(socket, "rotation"): (times, np.array([turned(value, turn) for value in values]))}


def turn_between(start: np.ndarray, end: np.ndarray) -> np.ndarray:
    """The shortest turn that takes one direction to another, as a quaternion."""
    turn = np.append(np.cross(start, end), 1 + start @ end)
    return turn / np.linalg.norm(turn)


def turned(first: np.ndarray, then: np.ndarray) -> np.ndarray:
    """One quaternion times another: `then` is made in the axes `first` leaves."""
    (a, d), (b, e) = (first[:3], first[3]), (then[:3], then[3])
    return np.append(d * b + e * a + np.cross(a, b), d * e - a @ b)


def write_clip(writer: GlbWriter, name: str, keys: dict, nodes: list[dict], seconds: float | None) -> dict:
    """One clip: turns of bones as small whole numbers, the hips' moves as given; `seconds` stretches it to last so long."""
    place_of = {node["name"]: place for place, node in enumerate(nodes)}
    end = max(times[-1] for times, _ in keys.values())
    at = np.linspace(0, end, max(2, round(end * KEYS_A_SECOND) + 1))
    shown = at * (seconds / end if seconds else 1)
    moving, still = writer.add_key(shown.astype(np.float32), bounds=True), writer.add_key(np.zeros(1, np.float32), bounds=True)
    clip = {"name": name, "samplers": [], "channels": []}
    for (bone, path), (times, values) in keys.items():
        # A bone keeps its own length: only the hips travel.
        if bone not in place_of or path == "scale" or (path == "translation" and bone != HIPS):
            continue
        if path == "rotation":
            # Neighbouring keys take the short way round.
            signs = np.cumprod(np.where((values[1:] * values[:-1]).sum(1) < 0, -1, 1))
            values = np.concatenate([values[:1], values[1:] * signs[:, None]])
        values = sampled(times, values, at)
        holds = np.ptp(values, axis=0).max() < STILL
        values = values[:1] if holds else values
        if path == "rotation":
            values = values / np.linalg.norm(values, axis=1, keepdims=True)
            packed = writer.add_key(np.round(values * 32767).astype(np.int16), normalised=True)
        else:
            packed = writer.add_key(values.astype(np.float32))
        clip["samplers"].append({"input": still if holds else moving, "output": packed})
        clip["channels"].append({"sampler": len(clip["samplers"]) - 1, "target": {"node": place_of[bone], "path": path}})
    return clip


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
        fighter = {**fighter, "clips": {**spec["clips"], **fighter.get("clips", {})}}
        make(figures[fighter["figure"]], spec["figures"][fighter["figure"]], fighter, moves, out / f"{name}.glb")
        made[name] = {"figure": fighter["figure"], "colours": fighter["colours"], "build": fighter["build"], "clips": fighter["clips"]}
        print(name, (out / f"{name}.glb").stat().st_size // 1024, "KB")
    made_path.write_text(json.dumps(dict(sorted(made.items())), indent=2) + "\n")


main()
