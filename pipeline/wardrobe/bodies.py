"""The bodies that the wardrobe dresses, each by how its bones are made ready and what it can wear. One of another shape than
a person's, on four legs or none, is a line in BODIES and a module of its own with its skin and its pieces: what makes and
writes them asks nothing else of a body."""
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from functools import partial

import bpy
import hands
import numpy as np
from build import SHAPES, build_of
from mathutils import Vector
from model import Made
from pieces import pieces_for
from stout import stout
from weights import Bones

Joints = Mapping[str, tuple[float, float, float]]


@dataclass(frozen=True)
class Body:
    ready: Callable[[bpy.types.Object], None]
    """Puts the bones of the rig it borrows where its own are."""
    moves: Callable[[bpy.types.Object], None]
    """Makes the rig's moves its own, such as with hands that stay closed."""
    pieces: Callable[[Bones], Mapping[str, Callable[[], Made]]]
    """How each piece it has is made on its bones, by the pieces' names: `body` is itself, the rest is what it can wear."""
    stout: Callable[[Bones, np.ndarray], np.ndarray] | None = None
    """How far each place moves outward on it once very stout; without it, it is never stout."""


def person(name: str) -> Body:
    """A body on people's bones, alive or dead, in the shape of this name."""
    shape = SHAPES[name]

    def ready(armature: bpy.types.Object) -> None:
        move_joints(armature, shape.moved)
        hands.give_grips(armature)

    def pieces(bones: Bones) -> Mapping[str, Callable[[], Made]]:
        build = build_of(name, bones)
        return {piece: partial(made, build) for piece, made in pieces_for(build).items()}

    return Body(ready, hands.close_hands, pieces, None if shape.fleshless else lambda bones, points: stout(build_of(name, bones), points))


BODIES = {name: person(name) for name in SHAPES}


def move_joints(armature: bpy.types.Object, moved: Joints) -> None:
    """Moves joints with all that hangs from them. Moves turn each bone anew, so they still fit."""
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (across, back, up) in moved.items():
        for bone, side in {name: 1, f"{name.removesuffix('_l')}_r": -1}.items() if name.endswith("_l") else [(name, 1)]:
            joint = armature.data.edit_bones[bone]
            for each in (joint, *joint.children_recursive):
                each.head += (way := Vector((side * across, back, up)))
                each.tail += way
    bpy.ops.object.mode_set(mode="OBJECT")
