"""A thing that people hold, made larger for a creature that is."""
from pathlib import Path

import numpy as np
from glb import Glb, write_glb


def write_enlarged(source: Path, larger: float, path: Path) -> None:
    """Writes the same model with all its points so much further from its grip, and nothing else changed."""
    model = Glb(source)
    binary = bytearray(model.binary)
    for index in {part["attributes"]["POSITION"] for mesh in model.json["meshes"] for part in mesh["primitives"]}:
        accessor = model.json["accessors"][index]
        first = model.json["bufferViews"][accessor["bufferView"]].get("byteOffset", 0) + accessor.get("byteOffset", 0)
        places = (model.array(index) * larger).astype(np.float32)
        binary[first : first + places.nbytes] = places.tobytes()
        accessor |= {"min": places.min(0).tolist(), "max": places.max(0).tolist()}
    write_glb(path, model.json, binary)
