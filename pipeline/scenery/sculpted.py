"""What no plank or pole can make: shapes sculpted in clay, as the grim figures are, then cut to a few triangles."""
from collections.abc import Sequence
from typing import Any

import bpy  # Before bmesh, which only it brings.
import numpy as np

import figure as sculptor
from figure import Attention, Piece
from forms import Box, Clay, Form
from part import Part, Vector


def evenly(points: np.ndarray) -> np.ndarray:
    """Every place of a surface alike worth its triangles."""
    return np.ones(len(points))


def sculpted(forms: Sequence[Form], step: float, triangles: int, at: Vector = (0, 0, 0), turn: np.ndarray | None = None, scale: float = 1.0, seed: int = 0, box: Box | None = None, attention: Attention = evenly, **more: Any) -> Part:
    """A part drawn from forms made about their own middle, in cells of this size, then put at a place, turned and made this many times larger. The forms' own names for their paints are used. With a `box` only what lies in it is drawn, open where the box cuts it."""
    clay = Clay(list(forms), box)
    piece = Piece(clay, "part", step, triangles)
    thing = sculptor.mesh_of(piece, "part", attention)
    own = sculptor.points_of(thing.data)
    faces = tuple(tuple(face.vertices) for face in thing.data.polygons)
    uvs, charts = laid_out(thing)
    bpy.data.objects.remove(thing)
    place = np.eye(3, dtype=np.float32) if turn is None else turn
    points = scale * own @ place.T + np.array(at, np.float32)
    return Part(points.astype(np.float32), own, faces, tuple(patch * scale for patch in uvs), charts, np.broadcast_to(place, (len(faces), 3, 3)).astype(np.float32), forms[0].paint, seed=seed, smooth=True, clay=clay, scale=scale, **more)


def laid_out(thing: bpy.types.Object) -> tuple[list[np.ndarray], np.ndarray]:
    """The faces of a sculpted mesh laid flat in patches, as large as they are."""
    from bpy_extras.mesh_utils import mesh_linked_uv_islands

    sculptor.select([thing])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh = thing.data
    layer = mesh.uv_layers.active.uv
    flat = [np.array([layer[loop].vector[:] for loop in face.loop_indices], np.float32) for face in mesh.polygons]
    area = sum(face.area for face in mesh.polygons)
    covered = sum(abs(np.cross(np.append(patch[1] - patch[0], 0), np.append(patch[2] - patch[0], 0))[2]) / 2 for patch in flat)
    size = np.sqrt(area / max(covered, 1e-12))
    charts = np.zeros(len(flat), np.int64)
    for number, island in enumerate(mesh_linked_uv_islands(mesh)):
        charts[list(island)] = number
    return [patch * size for patch in flat], charts
