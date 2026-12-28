"""Writes the moves of the trial battle's figures that a battle doesn't play, each rig's in a file that the figures on it
name: those its maker gave it, those put together from them, and those lent by the wardrobe's library.

Usage: python more_moves.py <moves.json> <originals folder> <out folder> [rig ...]
"""
import json
import sys
from pathlib import Path

import numpy as np

PIPELINE = Path(__file__).parent.parent
sys.path[:0] = [str(PIPELINE / folder) for folder in ("pixel", "handling")]
from body import Body, Pose
from glb import Glb
from lent import lent
from moves import write_clip, write_moves
from turns import UP

FRAMES_A_SECOND = 30
WARDROBE = PIPELINE.parent / "game" / "public" / "models" / "wardrobe"
ASIDE = np.array([1.0, 0.0, 0.0])
"""A figure's left, along the game's axes."""
LANDED = 0.62
"""When one who is thrown down is back on the ground, as a share of the move."""


def thrown_down(body: Body, hips: str, fall: str, until: float, seconds: float, high: float) -> tuple[np.ndarray, Pose]:
    """The first `until` seconds of a fall in fewer, the feet knocked off the ground on the way. It ends as the fall does, so getting up follows it."""
    times = frames(seconds)
    share = times / seconds
    pose = body.posed(fall, share * until)
    pose.move_to(hips, pose.place(hips)[1] + high * np.sin(np.pi * np.clip(share / LANDED, 0, 1))[:, None] * UP)
    return times, pose


def hopped_aside(body: Body, hips: str, jump: str, far: float, high: float, seconds: float) -> tuple[np.ndarray, Pose]:
    """A quick low hop to the left and one back, out of a jump on the spot: it travels only while its feet are off the ground."""
    times = frames(seconds)
    long = body.lasts(jump)
    way = 2 * times / seconds
    pose = body.posed(jump, np.where(way < 1, way, way - 1) * long)
    spots = pose.place(hips)[1]
    risen = spots[:, 1] - spots[0, 1]
    up = np.maximum(risen, 0)
    done = np.cumsum(up) / up.sum()
    out = 1 - np.abs(2 * done - 1)
    pose.move_to(hips, spots + ((high - 1) * up)[:, None] * UP + (far * (3 - 2 * out) * out**2)[:, None] * ASIDE)
    return times, pose


def frames(seconds: float) -> np.ndarray:
    return np.linspace(0, seconds, round(seconds * FRAMES_A_SECOND) + 1)


MADE = {"thrown-down": thrown_down, "hopped-aside": hopped_aside}
"""The ways a move is put together from a figure's own."""


def moves_of(spec: dict, original: Glb) -> dict[str, dict]:
    """The keys of each of a rig's moves."""
    body, travels = Body(original), spec["travels"]
    made = {name: original.clip(clip) for name, clip in spec.get("own", {}).items()}
    for name, how in spec.get("made", {}).items():
        times, pose = MADE[how["way"]](body, travels[0], **{key: value for key, value in how.items() if key != "way"})
        made[name] = pose.keys(times, travels)
    if "lent" in spec:
        library = Body(Glb(WARDROBE / spec["lent"]["build"] / "clips.glb"))
        for name, clip in spec["lent"]["moves"].items():
            times, pose = lent(body, library, clip, spec["lent"]["bones"], spec["lent"]["stands"], spec["lent"].get("strides", {}).get(name, 1))
            made[name] = pose.keys(times, travels)
    return made


def main(specs: Path, originals: Path, out: Path, wanted: list[str]) -> None:
    for name, spec in json.loads(specs.read_text()).items():
        if wanted and name not in wanted:
            continue
        path = out / f"{name}.glb"
        made = make(spec, Glb(originals / spec["file"]), path)
        print(name, ", ".join(made), path.stat().st_size // 1024, "KB")


def make(spec: dict, original: Glb, path: Path) -> list[str]:
    """Writes a figure's moves, and says their names."""
    [root] = original.json["scenes"][0]["nodes"]
    moves = moves_of(spec, original)
    write_moves(path, original.json["nodes"], root, lambda writer: [write_clip(writer, move, keys, original.json["nodes"], None, FRAMES_A_SECOND, spec["travels"]) for move, keys in moves.items()])
    return list(moves)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4:])
