"""Makes pieces of the wardrobe for a body, each a model of its own on the body's bones; the piece `clips` is the moves they all share, and the body `held` makes what is carried.

Usage: python make.py <model with the body's bones.glb> <body> <folder the models go into> <piece>...
For what is carried, the first is the folder of the game's plain parts instead.
"""
import sys
from functools import partial
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent / "sculpt")]
from bodies import BODIES, Body
from figure import load_rig
from model import bones_of, write, write_held
from pieces import HELD

CLIPS = "clips.glb"


def make_clips(rig: Path, body: Body, folder: Path) -> None:
    """Writes the moves that all pieces of a body share."""
    # Imported last: it puts Blender's own folder of scripts first, whose `atlas` is another than the sculptor's.
    sys.path.append(str(HERE.parent / "blender" / "drawn"))
    import family_clips

    armature = load_rig(rig)
    body.ready(armature)
    body.moves(armature)
    family_clips.write_clips(str(folder / CLIPS))


def make_piece(rig: Path, body: Body, piece: str, folder: Path) -> None:
    """Writes one piece, or the bare body, at rest on the body's bones."""
    armature = load_rig(rig)
    body.ready(armature)
    for clip in list(armature.animation_data.nla_tracks) if armature.animation_data else []:
        armature.animation_data.nla_tracks.remove(clip)
    armature.data.pose_position = "REST"
    if piece == "body":
        armature["clips"] = CLIPS  # The skeleton's glTF extra that names the file of its moves.
    bones = bones_of(armature)
    write(body.pieces(bones)[piece](), bones, body.stout and partial(body.stout, bones), armature, folder / f"{piece}.glb")


if __name__ == "__main__":
    source, name, folder, *wanted = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    for piece in wanted:
        if name == "held":
            write_held(HELD[piece](Path(source)), Path(folder) / f"{piece}.glb")
        elif piece == "clips":
            make_clips(Path(source), BODIES[name], Path(folder))
        else:
            make_piece(Path(source), BODIES[name], piece, Path(folder))
