"""Makes one fighter from a character kit's ready-made pieces: a base body, outfit pieces and hair, all rigged
to one skeleton, recoloured, reshaped to the fighter's build and made one mesh with one texture, with the
game's sockets, as one GLB. Its clips are not in it: every fighter on the kit's base body shares one file of
them (make_clips.py), which the model names.

Usage: blender --background --python make_kit_fighter.py -- <spec.json> <sources folder> <out.glb>
(or a Python with the bpy module: python make_kit_fighter.py <spec.json> <sources folder> <out.glb>)

The spec holds, with every file a path in the sources folder and every colour sRGB from 0 to 1:
- base: {model, skin}: the base body, whose head, hands and whatever no piece covers show, and its skin colour;
- pieces: [{slot, model, colour, skin}]: each outfit piece, the colour its cloth is dyed (null keeps it), and,
  for a piece that shows skin, a sample of that skin's colour in its texture (or null);
- hair: {models, colour}: hair, beard and eyebrows, all in one colour;
- build: {height, girth}: how much taller, and how much wider round each bone (by name), than the base body;
- triangles: about how many triangles the fighter may have at most;
- texture: the side of its texture, in pixels;
- clips: where the file of its clips is, from the model's own folder, named in the model for the game.
The script prints one line starting with REPORT and a JSON object: seconds taken and triangles per mesh.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import atlas  # noqa: E402
import blib  # noqa: E402
import recolour  # noqa: E402
import sockets  # noqa: E402

BONE_SHAPE = "Icosphere"  # the kit's files carry a sphere for drawing bones, which isn't part of the figure
SIZE_KEY = "Size"  # each piece's shape key that fits it to the base body
COVER_REACH = 0.05  # metres out from the skin within which a piece over it hides it
TAKEN_REACH = 0.03  # metres from a piece within which the skin is the piece's to show
TAKEN_SHARE = 0.5  # share of a bone's skin pieces take for them to take all of it
OWN_SKIN = {"head", "neck_01"}  # bones whose skin is always the body's own, under a hood too
HEAD_BONES = {"head"}  # what follows these (face, hair, hood) is looked at most, so it keeps more triangles and texture
CLIPS = "clips"  # the model's property naming its clips' file
ROUGHNESS = 0.85


def load(path: Path) -> list[bpy.types.Object]:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    added = [obj for obj in bpy.data.objects if obj not in before]
    for obj in [o for o in added if o.name.startswith(BONE_SHAPE)]:
        added.remove(obj)
        bpy.data.objects.remove(obj, do_unlink=True)
    return added


def fitted(obj: bpy.types.Object) -> None:
    """The piece's shape key that fits it to the base body, made its shape."""
    keys = obj.data.shape_keys
    if not keys:
        return
    if SIZE_KEY in keys.key_blocks:
        basis, size = keys.key_blocks[0], keys.key_blocks[SIZE_KEY]
        shape = [size.data[i].co.copy() for i in range(len(basis.data))]
    else:
        shape = [v.co.copy() for v in obj.data.vertices]
    obj.shape_key_clear()
    for vertex, co in zip(obj.data.vertices, shape):
        vertex.co = co


def onto(rig: bpy.types.Object, added: list[bpy.types.Object], name: str) -> list[bpy.types.Object]:
    """A piece's meshes moved onto the base body's skeleton (the kit rigs every piece to the same one), named for their slot."""
    meshes = [obj for obj in added if obj.type == "MESH"]
    for index, obj in enumerate(meshes):
        fitted(obj)
        world = obj.matrix_world.copy()
        obj.parent = rig
        obj.matrix_world = world
        for modifier in obj.modifiers:
            if modifier.type == "ARMATURE":
                modifier.object = rig
        obj.name = name if index == 0 else f"{name}.{index}"
    for obj in added:
        if obj.type == "ARMATURE":
            bpy.data.objects.remove(obj, do_unlink=True)
    return meshes


def widen(obj: bpy.types.Object, rig: bpy.types.Object, girth: dict[str, float]) -> None:
    """Each vertex pushed away from (or towards) the bones it follows, by how much wider each bone's part is, as its weights mix them."""
    groups = {g.index: g.name.lower() for g in obj.vertex_groups}
    bones = {b.name.lower(): (np.array(b.head_local), np.array(b.tail_local)) for b in rig.data.bones}
    wider = {name.lower(): factor - 1 for name, factor in girth.items() if name.lower() in bones and factor != 1}
    if not wider:
        return
    for vertex in obj.data.vertices:
        point = np.array(vertex.co)
        push = np.zeros(3)
        for g in vertex.groups:
            name = groups.get(g.group)
            if name not in wider:
                continue
            head, tail = bones[name]
            axis = tail - head
            along = np.clip(np.dot(point - head, axis) / max(np.dot(axis, axis), 1e-9), 0, 1)
            push += g.weight * wider[name] * (point - (head + along * axis))
        vertex.co = point + push


def taller(rig: bpy.types.Object, height: float) -> None:
    """The whole figure scaled from the ground, as its skeleton's own scale, so its bones stay those its kit's clips were made for."""
    rig.scale = (height, height, height)


def drop_covered_skin(body: bpy.types.Object, pieces: list[bpy.types.Object]) -> None:
    """The body's skin dropped wherever a piece takes its place: a kit's pieces are themselves the body under the clothes
    (a sleeve holds its arm, trousers their legs), so skin near a piece, or under one, would only poke through it."""
    vertices, faces = [], []
    for obj in pieces:
        start = len(vertices)
        vertices += [tuple(obj.matrix_world @ v.co) for v in obj.data.vertices]
        faces += [[start + i for i in face.vertices] for face in obj.data.polygons]
    if not faces:
        return
    cloth = BVHTree.FromPolygons(vertices, faces)
    hidden = []
    for vertex in body.data.vertices:
        hit, normal, _, _ = cloth.ray_cast(vertex.co + vertex.normal * 0.001, vertex.normal, COVER_REACH)
        under = hit is not None and normal.dot(vertex.normal) > 0
        hidden.append(under or cloth.find_nearest(vertex.co, TAKEN_REACH)[0] is not None)
    # Where pieces take most of a bone's skin (a thigh in trousers), they take all of it: a piece is slimmer than the body here and there.
    bones = dominant_bones(body)
    taken = {bone for bone in set(bones) if bone and bone not in OWN_SKIN and np.mean([h for h, b in zip(hidden, bones) if b == bone]) > TAKEN_SHARE}
    hidden = [h or b in taken for h, b in zip(hidden, bones)]
    blib.keep_faces(body, lambda indices: not all(hidden[i] for i in indices))


def dominant_bones(obj: bpy.types.Object) -> list[str | None]:
    """The bone each vertex follows most, by lower-case name."""
    return [max(weights, key=weights.get).lower() if weights else None for weights in blib.group_weights(obj)]


def uv_triangles(obj: bpy.types.Object) -> np.ndarray:
    obj.data.calc_loop_triangles()
    uv = obj.data.uv_layers.active.data
    return np.array([[tuple(uv[loop].uv) for loop in tri.loops] for tri in obj.data.loop_triangles], dtype=float).reshape(-1, 3, 2)


def base_colour_image(obj: bpy.types.Object) -> str | None:
    """The file name of the mesh's own base colour texture: the first image found walking back from the base colour (the importer may mix it with other nodes)."""
    for material in obj.data.materials:
        if not material or not material.node_tree:
            continue
        for node in material.node_tree.nodes:
            if node.type != "BSDF_PRINCIPLED":
                continue
            waiting = [link.from_node for link in node.inputs["Base Color"].links]
            while waiting:
                source = waiting.pop(0)
                if source.type == "TEX_IMAGE" and source.image:
                    return Path(source.image.filepath or source.image.name).name
                waiting += [link.from_node for socket in source.inputs for link in socket.links]
    return None


class Textures:
    """The fighter's textures, one per file of the kit, read once at the fighter's size and recoloured piece by piece."""

    def __init__(self, folder: Path, size: int):
        self.folder, self.size = folder, size
        self.pixels: dict[str, np.ndarray] = {}

    def of(self, name: str) -> np.ndarray:
        if name not in self.pixels:
            image = bpy.data.images.load(str(self.folder / name))
            image.scale(self.size, self.size)
            flat = np.empty(self.size * self.size * 4, dtype=np.float32)
            image.pixels.foreach_get(flat)
            self.pixels[name] = flat.reshape(self.size, self.size, 4)[::-1, :, :3].astype(float).copy()
            bpy.data.images.remove(image)
        return self.pixels[name]

    def material(self, name: str) -> bpy.types.Material:
        """A plain material showing the texture as recoloured, its colour only: the game lights it itself."""
        rgba = np.concatenate([self.of(name), np.ones((self.size, self.size, 1))], axis=2)[::-1].astype(np.float32)
        image = bpy.data.images.new(Path(name).stem, self.size, self.size)
        image.pixels.foreach_set(rgba.ravel())
        image.pack()
        material = bpy.data.materials.new(Path(name).stem)
        material.use_nodes = True
        nodes = material.node_tree.nodes
        bsdf = nodes["Principled BSDF"]
        bsdf.inputs["Roughness"].default_value = ROUGHNESS
        bsdf.inputs["Metallic"].default_value = 0
        texture = nodes.new("ShaderNodeTexImage")
        texture.image = image
        material.node_tree.links.new(texture.outputs["Color"], bsdf.inputs["Base Color"])
        return material


def paint(textures: Textures, jobs: list[tuple[bpy.types.Object, list | None, list | None]]) -> None:
    """Each mesh's cloth dyed its colour (and its skin, where a sample says where, the skin's), then every mesh given the material of its texture."""
    for obj, colour, sample in jobs:
        name = base_colour_image(obj)
        if not name or not (textures.folder / name).is_file():
            continue
        if colour is not None:
            changed = recolour.recolour_area(textures.of(name), recolour.area_mask(uv_triangles(obj), textures.size), colour, sample)
            print(f"recoloured {obj.name}: {changed} pixels", flush=True)
        else:
            textures.of(name)
        obj["texture"] = name
    materials = {name: textures.material(name) for name in textures.pixels}
    for obj, _, _ in jobs:
        if "texture" in obj:
            obj.data.materials.clear()
            obj.data.materials.append(materials[obj["texture"]])
            del obj["texture"]


def main(spec_path: str, sources: str, out: str) -> None:
    started = time.time()
    spec = json.loads(Path(spec_path).read_text(encoding="utf-8"))
    root = Path(sources)
    blib.reset_scene()
    base_objects = load(root / spec["base"]["model"])
    rig = next(obj for obj in base_objects if obj.type == "ARMATURE")
    base_meshes = [obj for obj in base_objects if obj.type == "MESH"]
    body = max(base_meshes, key=lambda obj: len(obj.data.vertices))
    body.name = "body"
    pieces = [(piece, onto(rig, load(root / piece["model"]), piece["slot"])) for piece in spec["pieces"]]
    hair = [mesh for model in spec["hair"]["models"] for mesh in onto(rig, load(root / model), "hair")]
    piece_meshes = [mesh for _, meshes in pieces for mesh in meshes]
    everything = [*base_meshes, *piece_meshes, *hair]
    for obj in everything:
        widen(obj, rig, spec["build"]["girth"])
    drop_covered_skin(body, piece_meshes)
    for obj in everything:
        bones = dominant_bones(obj)
        atlas.mark_looked_at(obj, lambda indices, bones=bones: all(bones[i] in HEAD_BONES for i in indices))
    textures = Textures(root / Path(spec["base"]["model"]).parent, spec["texture"])
    hair_colour = spec["hair"]["colour"]
    jobs = [(body, spec["base"]["skin"], None)]
    jobs += [(obj, hair_colour, None) for obj in base_meshes if obj is not body and obj.data.materials and "Hair" in obj.data.materials[0].name]
    jobs += [(obj, None, None) for obj in base_meshes if obj is not body and not any(obj is job[0] for job in jobs)]
    for piece, meshes in pieces:
        for obj in meshes:
            jobs.append((obj, piece["colour"], None))
            if piece.get("skin"):
                jobs.append((obj, spec["base"]["skin"], piece["skin"]))
    jobs += [(obj, hair_colour, None) for obj in hair]
    paint(textures, jobs)
    atlas.one_mesh([obj for obj in everything if obj.data.materials], rig, spec["triangles"], spec["texture"], "fighter")
    for obj in [obj for obj in bpy.data.objects if obj.type == "MESH" and obj.name != "fighter"]:
        bpy.data.objects.remove(obj, do_unlink=True)
    sockets.add_sockets(rig)
    taller(rig, spec["build"]["height"])
    rig.name = f"{spec.get('name', 'fighter')}.rig"
    rig[CLIPS] = spec["clips"]
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=False, export_extras=True, export_image_format="JPEG")
    report = {"seconds": round(time.time() - started, 1), "triangles": {o.name: blib.triangles(o) for o in bpy.data.objects if o.type == "MESH"}}
    print("REPORT " + json.dumps(report), flush=True)


if __name__ == "__main__":
    main(*blib.script_args()[:3])
