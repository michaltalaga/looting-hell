"""Adds to a build's library of moves those it lacks: a run at the pace of a battle, and those for what it holds: weapons for both hands, and blows of one.

Usage: python make.py [--build <build>] [--to <folder>]

Run it after `pipeline/wardrobe/make.py` has written the library afresh, which leaves these moves out.
"""
import argparse
import sys
from pathlib import Path

import numpy as np

REPOSITORY = Path(__file__).parent.parent.parent
sys.path[:0] = [str(REPOSITORY / "pipeline" / "pixel")]
import greatsword
import gun
import one_hand
import pole
from body import HIPS, SOCKETS, Body
from glb import Glb, GlbWriter
from jog import JOG, jogged
from motion import FRAMES_A_SECOND, played
from moves import write_clip

WARDROBE = REPOSITORY / "game" / "public" / "models" / "wardrobe"
CLIPS = "clips.glb"
MOVES = one_hand.MOVES | gun.MOVES | pole.MOVES | greatsword.MOVES
FAR = 0.02
"""How far off its hold a hand may be before it is said, in metres."""


def builds() -> list[str]:
    """The wardrobe's bodies that have hands to hold things in."""
    return sorted(library.parent.name for library in WARDROBE.glob(f"*/{CLIPS}") if set(SOCKETS) <= set(Glb(library).names()))


def with_moves(library: Glb) -> GlbWriter:
    """The library with these moves in it, new or in place of those it had."""
    body = Body(library)
    writer = GlbWriter()
    writer.json |= {key: value for key, value in library.json.items() if key in ("scene", "scenes", "nodes")}
    kept = [clip["name"] for clip in library.json["animations"] if clip["name"] not in (JOG, *MOVES)]
    times, pose = jogged(body)
    body.learned[JOG] = in_place(body) | pose.keys(times, (HIPS,))
    clips = [(name, in_place(body) | body.clip(name)) for name in (*kept, JOG)]
    for name, move in MOVES.items():
        times, pose, off = played(body, move)
        print(f"  {name}: {times[-1]:.2f} s" + (f", a hand is off by {off * 100:.0f} cm" if off > FAR else ""))
        body.learned[name] = pose.keys(times)
        clips.append((name, body.learned[name]))
    writer.json["animations"] = [write_clip(writer, name, keys, body.nodes, None, FRAMES_A_SECOND) for name, keys in clips]
    return writer


def in_place(body: Body) -> dict:
    """Keys that leave what the hands hold where it is at rest: a library's move that said nothing of it would leave it as the move before did."""
    rest = body.posed("idle", np.zeros(1)).keys(np.zeros(1))
    return {(bone, path): keys for (bone, path), keys in rest.items() if bone in SOCKETS}


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("--build", choices=builds(), help="only this build")
    asked.add_argument("--to", type=Path, default=WARDROBE)
    given = asked.parse_args()
    for build in [given.build] if given.build else builds():
        print(build)
        path = given.to / build / CLIPS
        path.parent.mkdir(parents=True, exist_ok=True)
        with_moves(Glb(WARDROBE / build / CLIPS)).write(path)
