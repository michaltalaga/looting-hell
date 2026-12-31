"""Adds to a build's library of moves those it lacks: a run at the pace of a battle, more ways to fall dead, and those for what it holds: weapons for both hands, and blows of one.
Adds to the camp's clips of that build what is done after a battle, at a grave, at an anvil, with crossed arms, on a ladder, at the desk of Hell's customs and before it, by whoever measures the others, and by whoever carries somebody, tips them into their grave or loses them on the way, or carries what marks a grave.

Makes the camp's clips of the stray dog, on four legs, from nothing (`dog_tricks.py`), the trot among them that its model takes from there.

Usage: python make.py [--build <build>] [--to <folder>]

Run it after `pipeline/wardrobe/make.py` has written the library afresh, or `pipeline/blender/make_clips.py` the camp's clips, which leaves these moves out.
"""
import argparse
import sys
from pathlib import Path

import numpy as np

REPOSITORY = Path(__file__).parent.parent.parent
sys.path[:0] = [str(REPOSITORY / "pipeline" / "pixel")]
import after_battle
import bearers
import bow
import chores
import climb
import crossbow
import customs
import dog_tricks
import falls
import folded_arms
import graveside
import greatsword
import gun
import loot
import markers
import measuring
import one_hand
import paperwork
import peel
import pole
import sickbed
import smithy
import spilling
import tipping
from body import HIPS, SOCKETS, Body
from glb import Glb, GlbWriter
from jog import JOG, jogged
from motion import FRAMES_A_SECOND, Move, played
from moves import write_clip, write_moves
from on_paws import short_of

WARDROBE = REPOSITORY / "game" / "public" / "models" / "wardrobe"
CLIPS = "clips.glb"
CAMP = REPOSITORY / "game" / "public" / "models" / "camp"
STRAY, STRAYS_BONES = "cur", REPOSITORY / "game" / "public" / "models" / "trial" / "dog.glb"
"""The camp's dog, and the model whose bones it stands on."""
ARMS_FULL = REPOSITORY / "game" / "public" / "models" / "moves"
"""Where the moves are of whoever carries something in both arms through a battle, for a fighter to be lent once there is such a thing."""
MOVES = one_hand.MOVES | gun.MOVES | bow.MOVES | crossbow.MOVES | pole.MOVES | greatsword.MOVES | paperwork.MOVES
CAMP_MOVES = after_battle.MOVES | graveside.MOVES | bearers.MOVES | tipping.MOVES | spilling.MOVES | markers.MOVES | smithy.MOVES | sickbed.MOVES | chores.MOVES | customs.MOVES | measuring.MOVES
SLOW = {*sickbed.MOVES, *chores.MOVES, *measuring.MOVES, *customs.IDLE_MOVES}
FOLD_ARMS = "fold-arms"
RIGHT_FINGERS = tuple(f"_0{joint}_r" for joint in (1, 2, 3))
FAR = 0.02
"""How far off its hold a hand may be before it is said, in metres."""
UNHURRIED = 15
"""How many times a second it is written how the body is in a chore or asleep, or as somebody is measured: half as often as in other moves, as nothing there is quick."""


def builds() -> list[str]:
    """The wardrobe's bodies that have hands to hold things in."""
    return sorted(library.parent.name for library in WARDROBE.glob(f"*/{CLIPS}") if set(SOCKETS) <= set(Glb(library).names()))


def with_moves(library: Glb) -> GlbWriter:
    """The library with these moves in it, new or in place of those it had."""
    body = Body(library)
    writer = GlbWriter()
    writer.json |= {key: value for key, value in library.json.items() if key in ("scene", "scenes", "nodes")}
    kept = [clip["name"] for clip in library.json["animations"] if clip["name"] not in (JOG, *falls.FALLS, *MOVES)]
    times, pose = jogged(body)
    body.learned[JOG] = in_place(body) | pose.keys(times, (HIPS,))
    for name, postures in falls.FALLS.items():
        times, pose = falls.fallen(body, postures)
        body.learned[name] = pose.keys(times)
    clips = [(name, in_place(body) | body.clip(name)) for name in (*kept, *body.learned)]
    clips += [(name, made(body, name, move)) for name, move in MOVES.items()]
    writer.json["animations"] = [write_clip(writer, name, keys, body.nodes, None, FRAMES_A_SECOND) for name, keys in clips]
    return writer


def with_camp_moves(library: Glb, camp: Glb) -> GlbWriter:
    """The camp's clips with its own moves in them, made on top of the library's."""
    body, theirs = Body(library), Body(camp)
    for name in (chores.KNEEL, customs.SITS):
        body.learned[name] = theirs.clip(name)
    writer = GlbWriter()
    writer.json |= {key: value for key, value in camp.json.items() if key in ("scene", "scenes", "nodes")}
    moves = CAMP_MOVES | climb.moves(body) | peel.moves(body) | {name: move for name, move in loot.moves(body).items() if name in loot.AFTERWARDS}
    clips = [(clip["name"], theirs.clip(clip["name"])) for clip in camp.json["animations"] if clip["name"] not in (*moves, FOLD_ARMS)]
    times, pose = folded_arms.arms_folded(body)
    clips.append((FOLD_ARMS, pose.keys(times)))
    clips += [(name, still_holding(move, made(body, name, move))) for name, move in moves.items()]
    writer.json["animations"] = [write_clip(writer, name, keys, theirs.nodes, None, UNHURRIED if name in SLOW else FRAMES_A_SECOND) for name, keys in clips]
    return writer


def with_arms_full(library: Glb, camp: Glb) -> GlbWriter:
    """The moves of whoever has both arms round something, on the bones that the camp's clips name."""
    body, theirs = Body(library), Body(camp)
    writer = GlbWriter()
    writer.json |= {key: value for key, value in camp.json.items() if key in ("scene", "scenes", "nodes")}
    times, pose = jogged(body)
    body.learned[JOG] = in_place(body) | pose.keys(times, (HIPS,))
    clips = [(name, still_holding(move, made(body, name, move))) for name, move in loot.moves(body).items() if name in loot.IN_BATTLE]
    writer.json["animations"] = [write_clip(writer, name, keys, theirs.nodes, None, FRAMES_A_SECOND) for name, keys in clips]
    return writer


def write_tricks(bones: Glb, path: Path) -> None:
    """Writes what the stray does, on its bones."""
    body = Body(bones)

    def clips(writer: GlbWriter) -> list[dict]:
        written = []
        for name, (times, pose, track) in dog_tricks.tricks(body).items():
            off = {leg: f"{far * 100:.0f} cm" for leg, far in short_of(pose, track).items() if far > FAR}
            print(f"  {name}: {times[-1]:.2f} s" + (f", paws are off by {off}" if off else ""))
            written.append(write_clip(writer, name, pose.keys(times, dog_tricks.TRAVELS), body.nodes, None, FRAMES_A_SECOND if name == dog_tricks.TROT else UNHURRIED))
        return written

    write_moves(path, body.nodes, bones.json["scenes"][0]["nodes"][0], clips)


def made(body: Body, name: str, move: Move) -> dict:
    """A move's keys on this body, which others may then be made on top of; says how long it lasts, and whether a hand misses its hold."""
    times, pose, off = played(body, move)
    print(f"  {name}: {times[-1]:.2f} s" + (f", a hand is off by {off * 100:.0f} cm" if off > FAR else ""))
    body.learned[name] = pose.keys(times)
    return body.learned[name]


def still_holding(move: Move, keys: dict) -> dict:
    """A move's keys without those of the right hand's fingers, which go on holding what they hold, unless the move says itself how they are."""
    return keys if move.closed is not None else {key: values for key, values in keys.items() if not key[0].endswith(RIGHT_FINGERS)}


def in_place(body: Body) -> dict:
    """Keys that leave what the hands hold where it is at rest: a library's move that said nothing of it would leave it as the move before did."""
    rest = body.posed("idle", np.zeros(1)).keys(np.zeros(1))
    return {(bone, path): keys for (bone, path), keys in rest.items() if bone in SOCKETS}


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("--build", choices=[*builds(), STRAY], help="only this build")
    asked.add_argument("--to", type=Path, default=WARDROBE)
    given = asked.parse_args()
    camps = CAMP if given.to == WARDROBE else given.to
    if given.build in (None, STRAY):
        print(STRAY)
        write_tricks(Glb(STRAYS_BONES), camps / f"clips-{STRAY}.glb")
    for build in builds() if given.build is None else [] if given.build == STRAY else [given.build]:
        print(build)
        path = given.to / build / CLIPS
        path.parent.mkdir(parents=True, exist_ok=True)
        library = Glb(WARDROBE / build / CLIPS)
        camp = CAMP / f"clips-{build}.glb"
        if camp.exists():
            with_camp_moves(library, Glb(camp)).write(camps / camp.name)
            full = (ARMS_FULL if given.to == WARDROBE else given.to) / f"arms-full-{build}.glb"
            full.parent.mkdir(parents=True, exist_ok=True)
            with_arms_full(library, Glb(camp)).write(full)
        with_moves(library).write(path)
