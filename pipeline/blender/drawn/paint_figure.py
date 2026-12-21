"""Paints a cleaned figure from FLUX's repainting of its clay views: a multi-view model blends its colours from all its
views and blurs a face or a hand, so each painted view is put back onto the model's texture wherever the model faces
it squarely and nothing hides it. Where no view faces the surface squarely (the top of a head, of the shoulders), the
views seen at a slant paint it instead: Pixal3D's own colours there were often wrong (a white coif's top came out
brown, 2026-12-21). Only what every view's light misses keeps the model's own colours.

Each of the sheet's four cells is lined up with the clay view it was painted over first: scaled so its height meets
the clay's (FLUX draws a little bigger or smaller at times) and moved sideways to where its outline overlaps the clay's
most (whiskers or a tail drawn past the clay would throw off a box), with the clay's outline as its alpha, less any
background FLUX drew inside it. Each view is then put on the model by the clay's own box, which is the model's.

Usage: blender --background --python paint_figure.py -- <clean.glb> <clay prefix> <repainted sheet.png> <out.glb>
(the clay prefix is clay_views.py's, of the same model)
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parent.parent))

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
from scipy import ndimage  # noqa: E402

import blib  # noqa: E402
from cutout import figure_alpha  # noqa: E402

CELL = 1024
TURNS = (0, 90, 180, -90)  # as clay_views.py's
SOLID = 128
SHIFT_SEARCH = 60  # pixels either side of the boxes' centres searched for the best overlap
SHIFT_STEP = 2
SHARP = 4.0  # how fast a view's weight falls off as the surface turns away from it
FULL_WEIGHT = 0.35  # weight at which a texel takes the views' colour alone
SLANT_SHARP = 1.0  # the same falloff for the views seen at a slant, which paint what no view faces squarely
SLANT_FULL_WEIGHT = 0.2  # weight at which a texel takes the slanted views' colour over the model's own
OUTLINE_PIXELS = 4  # the ink line round the drawn figure, left out
# thin parts (fingers) land a few pixels off the drawing's: past the drawn figure its nearest colour is used, trusted
# fully this many pixels out and not at all beyond the next
NEAR_PIXELS, FAR_PIXELS = 3, 10
SEEN = 0.05
BAKE_MARGIN = 4
SHADOW_OFFSET = 0.5
JPEG_QUALITY = 92


def box(mask: np.ndarray) -> tuple[int, int, int, int]:
    ys, xs = np.nonzero(mask)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def placed(image: Image.Image, scale: float, x: float, y: float, resample) -> Image.Image:
    return image.transform((CELL, CELL), Image.AFFINE, (1 / scale, 0, -x / scale, 0, 1 / scale, -y / scale), resample)


def unplaced(image: Image.Image, scale: float, x: float, y: float, resample) -> Image.Image:
    """A clay view seen in the frame of the cell that placed() moves onto it."""
    return image.transform((CELL, CELL), Image.AFFINE, (scale, 0, x, 0, scale, y), resample)


def lined_up(cell: Image.Image, clay: np.ndarray) -> np.ndarray:
    """One painted cell moved onto its clay view: RGB, where it is painted, and the clay's own outline."""
    rgb = np.asarray(cell).astype(int)
    clay_solid = clay[..., 3] > SOLID
    # lined up by the drawn outline alone, every closed-in gap kept: a white coif drawn in the background's colour
    # can't cut its top off
    outline = figure_alpha(rgb, np.ones(clay_solid.shape, bool)) > SOLID / 255
    clay_box, drawn_box = box(clay_solid), box(outline)
    scale = (clay_box[3] - clay_box[1]) / (drawn_box[3] - drawn_box[1])
    y = clay_box[1] - drawn_box[1] * scale
    outline_mask = Image.fromarray((outline * 255).astype(np.uint8))
    centred = (clay_box[0] + clay_box[2]) / 2 - (drawn_box[0] + drawn_box[2]) / 2 * scale
    shift = max(range(-SHIFT_SEARCH, SHIFT_SEARCH + 1, SHIFT_STEP), key=lambda dx: ((np.asarray(placed(outline_mask, scale, centred + dx, y, Image.NEAREST)) > SOLID) & clay_solid).sum())
    x = centred + shift
    # the clay, seen in the cell, tells the cut-out which closed-in gaps are the figure's own and which are background
    # (FLUX drew a part smaller than the clay, a shorter loincloth)
    body = np.asarray(unplaced(Image.fromarray(clay[..., 3]), scale, x, y, Image.NEAREST)) > SOLID
    drawn = Image.fromarray((figure_alpha(rgb, body) * 255).astype(np.uint8))
    moved = np.asarray(placed(cell, scale, x, y, Image.BICUBIC))
    alpha = np.asarray(placed(drawn, scale, x, y, Image.BILINEAR))
    print("view lined up: scale", round(scale, 3), "moved", shift, "pixels")
    return np.dstack([moved, np.minimum(clay[..., 3], alpha), clay[..., 3]]).astype(np.uint8)


def painted_views(sheet_path: str, clay_prefix: str) -> list[np.ndarray]:
    sheet = Image.open(sheet_path).convert("RGB").resize((2 * CELL, 2 * CELL), Image.LANCZOS)
    views = []
    for i in range(len(TURNS)):
        clay = np.asarray(Image.open(f"{clay_prefix}-{i}.png").convert("RGBA"))
        cell = sheet.crop(((i % 2) * CELL, (i // 2) * CELL, (i % 2 + 1) * CELL, (i // 2 + 1) * CELL))
        views.append(lined_up(cell, clay))
    return views


class Baker:
    """Bakes what the figure's surface sees into float images the size of its texture."""

    def __init__(self, figure: bpy.types.Object, size: int) -> None:
        self.figure = figure
        self.size = size
        scene = bpy.context.scene
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = 1
        scene.render.bake.margin = BAKE_MARGIN
        blib.set_active(figure)
        figure.cycles.shadow_terminator_geometry_offset = SHADOW_OFFSET
        self.material = bpy.data.materials.new("bake")
        self.material.use_nodes = True
        nodes = self.material.node_tree.nodes
        nodes.clear()
        self.out = nodes.new("ShaderNodeOutputMaterial")
        self.geometry = nodes.new("ShaderNodeNewGeometry")
        self.emission = nodes.new("ShaderNodeEmission")
        self.diffuse = nodes.new("ShaderNodeBsdfDiffuse")
        self.diffuse.inputs["Color"].default_value = (1, 1, 1, 1)
        self.target = nodes.new("ShaderNodeTexImage")
        nodes.active = self.target

    def _baked(self, name: str, bake) -> np.ndarray:
        own = self.figure.data.materials[0]
        self.figure.data.materials[0] = self.material
        image = bpy.data.images.new(f"bake-{name}", self.size, self.size, float_buffer=True)
        self.target.image = image
        links = self.material.node_tree.links
        for link in list(links):
            links.remove(link)
        bake(links)
        self.figure.data.materials[0] = own
        return np.array(image.pixels[:], np.float32).reshape(self.size, self.size, 4)

    def geometry_of(self, socket: str) -> np.ndarray:
        def bake(links) -> None:
            links.new(self.geometry.outputs[socket], self.emission.inputs["Color"])
            links.new(self.emission.outputs[0], self.out.inputs["Surface"])
            bpy.ops.object.bake(type="EMIT")

        return self._baked(socket, bake)[..., :3]

    def light_from(self, turn: float) -> np.ndarray:
        """How directly a sun shining along a camera's view from this side lights each texel, shadows included."""
        sun = blib.link(bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")))
        sun.data.energy = 1.0
        sun.data.angle = 0.0
        sun.rotation_euler = (math.pi / 2, 0, turn)

        def bake(links) -> None:
            links.new(self.diffuse.outputs[0], self.out.inputs["Surface"])
            bpy.context.scene.cycles.samples = 4
            bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT"})
            bpy.context.scene.cycles.samples = 1

        light = self._baked("light", bake)[..., 0]
        bpy.data.objects.remove(sun, do_unlink=True)
        return light


def view_colours(view: np.ndarray, places: np.ndarray, turn: float, model: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The view's colour at each texel's place, lined up with the model by the clay's box, and how much it is trusted.
    The clay is the model itself seen from that side, so its box is the model's, whatever parts the painting left out
    (a coif top missing from the painted outline once moved the whole back view down onto the wrong parts)."""
    right = np.array([math.cos(turn), math.sin(turn), 0.0])  # the picture's left-to-right, seen from that side
    across = model @ right
    core = ndimage.binary_erosion(view[..., 3] >= SOLID, iterations=OUTLINE_PIXELS)
    distance, (iy, ix) = ndimage.distance_transform_edt(~core, return_indices=True)
    filled = view[iy, ix]
    near = np.clip(1 - (distance - NEAR_PIXELS) / (FAR_PIXELS - NEAR_PIXELS), 0, 1).astype(np.float32)
    rows = np.where(view[..., 4].max(1) >= SOLID)[0]
    cols = np.where(view[..., 4].max(0) >= SOLID)[0]
    bottom, top = model[:, 2].min(), model[:, 2].max()
    scale = (rows.max() - rows.min()) / (top - bottom)
    u = (cols.min() + cols.max()) / 2 + (places @ right - (across.min() + across.max()) / 2) * scale
    v = rows.max() - (places[:, 2] - bottom) * scale
    colour = np.stack([ndimage.map_coordinates(filled[..., c].astype(np.float32) / 255, [v, u], order=1, mode="nearest") for c in range(3)], 1)
    return colour, ndimage.map_coordinates(near, [v, u], order=1, mode="constant")


class Blend:
    """Colours from several views, each weighted by how much it is trusted at each texel."""

    def __init__(self, count: int) -> None:
        self.total = np.zeros((count, 3), np.float32)
        self.weight = np.zeros(count, np.float32)

    def add(self, colour: np.ndarray, trust: np.ndarray) -> None:
        self.total += colour * trust[:, None]
        self.weight += trust

    def over(self, under: np.ndarray, full_weight: float) -> np.ndarray:
        """The blended colours laid over others, fully where the views' weight reaches full_weight."""
        share = np.clip(self.weight / full_weight, 0, 1)[:, None]
        return under * (1 - share) + self.total / np.maximum(self.weight, 1e-6)[:, None] * share


def paint(figure: bpy.types.Object, views: list[np.ndarray]) -> None:
    image = next(node for node in figure.data.materials[0].node_tree.nodes if node.type == "TEX_IMAGE").image
    size = image.size[0]
    baker = Baker(figure, size)
    places = baker.geometry_of("Position")
    surface = np.linalg.norm(baker.geometry_of("Normal"), axis=2) > 0.5
    places = places[surface]
    model = np.array([tuple(figure.matrix_world @ v.co) for v in figure.data.vertices])
    own = np.array(image.pixels[:], np.float32).reshape(size, size, 4)[..., :3]
    square, slant = Blend(surface.sum()), Blend(surface.sum())
    for view, degrees in zip(views, TURNS):
        turn = math.radians(degrees)
        light = baker.light_from(turn)[surface]
        colour, near = view_colours(view, places, turn, model)
        lit = np.clip(light / max(light.max(), 1e-6), 0, 1)
        square.add(colour, lit**SHARP * near)
        slant.add(colour, lit**SLANT_SHARP * near)
        print("view from", degrees, "degrees paints", round(float((lit**SHARP * near > SEEN).mean() * 100), 1), "% of the texture")
    fallback = slant.over(own[surface], SLANT_FULL_WEIGHT)
    print("seen only at a slant:", round(float(((square.weight < SEEN) & (slant.weight > SEEN)).mean() * 100), 1), "% of the texture")
    painted = own.copy()
    painted[surface] = square.over(fallback, FULL_WEIGHT)
    image.pixels[:] = np.concatenate([painted, np.ones((size, size, 1), np.float32)], 2).ravel()
    image.pack()


def main(clean: str, clay_prefix: str, sheet: str, out: str) -> None:
    views = painted_views(sheet, clay_prefix)
    blib.reset_scene()
    bpy.ops.import_scene.gltf(filepath=clean)
    figure = next(obj for obj in bpy.data.objects if obj.type == "MESH")
    paint(figure, views)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=JPEG_QUALITY)
    print("painted figure", out)


if __name__ == "__main__":
    main(*blib.script_args()[:4])
