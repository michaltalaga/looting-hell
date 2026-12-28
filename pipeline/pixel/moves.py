"""The moves of figures small enough to be pixel art, or made of one mesh for a battle: clips of a skeleton taken from
its library, kept on the spot, aimed, and written with few keys."""
from collections.abc import Callable, Collection
from pathlib import Path

import numpy as np

from glb import GlbWriter

# Keys a second kept of each clip: enough for figures a few dozen pixels tall.
KEYS_A_SECOND = 12
# As many as the game shows.
ALL_KEYS_A_SECOND = 30
# What is held moves quickly in the hand whose bone it hangs from at this many metres a second, such as a bow that the left
# hand holds while the right one takes an arrow. It is put away, and not seen, this many metres off.
QUICK, IN_REACH = 1.0, 3.0
# What the bone that the whole body hangs from is called, on people and on beasts, and the only clips in which it may leave
# its spot: everywhere else the game moves the fighter, and a swing that walks on by itself (some of the library's do, by up
# to 2.7 metres) goes through its target.
HIPS = ("pelvis", "hips")
# What the bones that hold things in the hands are called.
HELD = "socket_hand"
# The ways a figure falls dead: the library's own, onto the back, and those made for it (`pipeline/handling/falls.py`).
FALLS = ("death", "death-front", "death-side", "death-crumpled")
TRAVELLING = {*FALLS, "knockback", "get-up"}
# How far from its spot the hips may sway in the others, in metres.
SWAY = 0.06
# Which way fighters face, and which way parts held in a hand lie along its socket.
AHEAD = np.array([0.0, 0.0, 1.0])
ALONG_HELD = np.array([0.0, 1.0, 0.0])
# A bone that turns or moves less than this over a clip holds still in it, in quaternion units and metres.
STILL = 0.0015
# The glTF extra by which a model names the file of the moves it leaves out, from its own folder. A model holds only what a
# battle plays of it: the rest, kept beside it, isn't downloaded there.
MOVES_IN = "clips"


def trs(node: dict) -> np.ndarray:
    """A node's own matrix, for columns of points."""
    x, y, z, w = node.get("rotation", [0, 0, 0, 1])
    turn = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    matrix = np.eye(4)
    matrix[:3, :3] = turn * np.array(node.get("scale", [1, 1, 1]))
    matrix[:3, 3] = node.get("translation", [0, 0, 0])
    return matrix


def sampled(times: np.ndarray, values: np.ndarray, at: np.ndarray) -> np.ndarray:
    """The values at these times, on straight lines between the keys."""
    return np.stack([np.interp(at, times, values[:, axis]) for axis in range(values.shape[1])], 1)


def on_the_spot(keys: dict, nodes: list[dict]) -> dict:
    """The clip with its hips kept over the fighter's spot: they sway, rise, sink and turn, but go nowhere."""
    travels = next((place for place, node in enumerate(nodes) if node["name"] in HIPS and (node["name"], "translation") in keys), None)
    if travels is None:
        return keys
    path, to_world = (nodes[travels]["name"], "translation"), place_above(nodes, travels)
    times, values = keys[path]
    world = values @ to_world[:3, :3].T + to_world[:3, 3]
    world[:, [0, 2]] = np.clip(world[:, [0, 2]], -SWAY, SWAY)
    return keys | {path: (times, (world - to_world[:3, 3]) @ np.linalg.inv(to_world[:3, :3]).T)}


def place_above(nodes: list[dict], place: int) -> np.ndarray:
    """Where a node's parent stands in the model."""
    parent = next((above for above, node in enumerate(nodes) if place in node.get("children", [])), None)
    return np.eye(4) if parent is None else place_above(nodes, parent) @ trs(nodes[parent])


def aimed(keys: dict, nodes: list[dict], socket: str) -> dict:
    """The clip with what hangs at a hand's socket turned in the hand, so that it points straight ahead halfway through the
    clip: the library's shot is a pistol's, and what is made to be swung stands up in that hand."""
    place = next(at for at, node in enumerate(nodes) if node["name"] == socket)
    halfway = max(times[-1] for times, _ in keys.values()) / 2
    posed = [node | {path: sampled(*keys[(node["name"], path)], at=np.array([halfway]))[0].tolist() for path in ("rotation", "translation") if (node["name"], path) in keys} for node in nodes]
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


def write_clip(writer: GlbWriter, name: str, keys: dict, nodes: list[dict], seconds: float | None, keys_a_second: int = KEYS_A_SECOND, travels: Collection[str] = HIPS) -> dict:
    """One clip: turns of bones as small whole numbers, the moves of those that travel as given; `seconds` stretches it to last so long. It keeps all its keys where few can't show what the hands hold."""
    place_of = {node["name"]: place for place, node in enumerate(nodes)}
    if slips_quickly(keys):
        keys_a_second = ALL_KEYS_A_SECOND
    end = max(times[-1] for times, _ in keys.values())
    at = np.linspace(0, end, max(2, round(end * keys_a_second) + 1))
    shown = at * (seconds / end if seconds else 1)
    moving, still = writer.add_key(shown.astype(np.float32), bounds=True), writer.add_key(np.zeros(1, np.float32), bounds=True)
    clip = {"name": name, "samplers": [], "channels": []}
    for (bone, path), (times, values) in keys.items():
        # A bone keeps its own length: only the hips travel, and what a hand holds slides through it.
        if bone not in place_of or path == "scale" or (path == "translation" and bone not in travels and not bone.startswith(HELD)):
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


def slips_quickly(keys: dict) -> bool:
    """Whether what hangs from a hand's bone moves quickly in it: between two keys the hand and the thing each go straight
    on by themselves, so with few of them they part."""
    return any(quickest(times, places) > QUICK for (bone, path), (times, places) in keys.items() if path == "translation" and bone.startswith(HELD))


def quickest(times: np.ndarray, places: np.ndarray) -> float:
    """How fast something goes at its fastest, in metres a second, while it is in reach."""
    seen = np.linalg.norm(places, axis=1) < IN_REACH
    speeds = np.linalg.norm(np.diff(places, axis=0), axis=1) / np.diff(times)
    return speeds[seen[1:] & seen[:-1]].max(initial=0)


def write_moves(path: Path, nodes: list[dict], root: int, clips: Callable[[GlbWriter], list[dict]]) -> None:
    """Writes the moves that a model on these bones leaves out, with the bones they turn and nothing to see."""
    writer = GlbWriter()
    bones = [{key: value for key, value in node.items() if key not in ("mesh", "skin", "extras")} for node in nodes]
    writer.json |= {"scene": 0, "scenes": [{"nodes": [root]}], "nodes": bones}
    writer.json["animations"] = clips(writer)
    path.parent.mkdir(parents=True, exist_ok=True)
    writer.write(path)
