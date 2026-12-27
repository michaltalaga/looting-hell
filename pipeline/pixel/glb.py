"""Reads and writes the small GLB files of pixel fighters: one skinned mesh, one picture, a few clips."""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

HEADER = 12
CHUNK_HEADER = 8
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
CODES = {np.dtype(kind): code for code, kind in TYPES.items()}
WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
SHAPES = {width: name for name, width in WIDTHS.items()}


def fill(binary: bytearray) -> int:
    """Fills these bytes up to where the next may begin, as glTF asks for whole fours, and says where that is."""
    binary += bytes(-len(binary) % 4)
    return len(binary)


def write_glb(path: Path, said: dict, binary: bytes | bytearray) -> None:
    """Writes a model: what it says of itself, and the numbers and pictures that names."""
    text = json.dumps(said, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = HEADER + 2 * CHUNK_HEADER + len(text) + len(binary)
    path.write_bytes(b"glTF" + struct.pack("<II", 2, total) + struct.pack("<I", len(text)) + b"JSON" + text + struct.pack("<I", len(binary)) + b"BIN\0" + bytes(binary))


class Glb:
    """A GLB as read: its JSON, and its arrays by accessor."""

    def __init__(self, path: Path) -> None:
        data = path.read_bytes()
        length = struct.unpack("<I", data[HEADER : HEADER + 4])[0]
        self.json = json.loads(data[HEADER + CHUNK_HEADER : HEADER + CHUNK_HEADER + length])
        self.binary = data[HEADER + 2 * CHUNK_HEADER + length :]

    def array(self, index: int) -> np.ndarray:
        """An accessor's numbers, a row for each element; normalised whole numbers come back as fractions."""
        accessor = self.json["accessors"][index]
        view = self.json["bufferViews"][accessor["bufferView"]]
        kind = np.dtype(TYPES[accessor["componentType"]])
        width = WIDTHS[accessor["type"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride", kind.itemsize * width)
        values = np.ndarray((accessor["count"], width), kind, self.binary, start, (stride, kind.itemsize)).copy()
        return values / np.iinfo(kind).max if accessor.get("normalized") else values

    def picture(self, index: int = 0) -> np.ndarray:
        view = self.json["bufferViews"][self.json["images"][index]["bufferView"]]
        start = view.get("byteOffset", 0)
        return np.array(Image.open(io.BytesIO(self.binary[start : start + view["byteLength"]])).convert("RGB"))

    def names(self) -> list[str]:
        return [node.get("name", "") for node in self.json["nodes"]]

    def clip(self, name: str) -> dict[tuple[str, str], tuple[np.ndarray, np.ndarray]]:
        """A clip's keys by bone and what moves: their times and values."""
        found = next(clip for clip in self.json["animations"] if clip["name"] == name)
        names = self.names()
        keys = {}
        for channel in found["channels"]:
            sampler = found["samplers"][channel["sampler"]]
            target = channel["target"]
            keys[(names[target["node"]], target["path"])] = (self.array(sampler["input"])[:, 0], self.array(sampler["output"]))
        return keys


class GlbWriter:
    """Gathers arrays into one binary chunk, then writes it with its JSON."""

    def __init__(self) -> None:
        self.json: dict = {"asset": {"version": "2.0"}, "bufferViews": [], "accessors": []}
        self.binary = bytearray()
        self.shared = bytearray()
        self.shared_view: int | None = None

    def view(self, data: bytes) -> int:
        self.json["bufferViews"].append({"buffer": 0, "byteOffset": fill(self.binary), "byteLength": len(data)})
        self.binary += data
        return len(self.json["bufferViews"]) - 1

    def add(self, values: np.ndarray, normalised: bool = False, bounds: bool = False) -> int:
        """An accessor for these rows; `bounds` writes its least and most, which glTF asks of places and times."""
        width = 1 if values.ndim == 1 else values.shape[1]
        accessor = {"bufferView": self.view(values.tobytes()), "componentType": CODES[values.dtype], "count": len(values), "type": SHAPES[width]}
        if normalised:
            accessor["normalized"] = True
        if bounds:
            flat = values.reshape(len(values), width)
            accessor |= {"min": flat.min(0).tolist(), "max": flat.max(0).tolist()}
        self.json["accessors"].append(accessor)
        return len(self.json["accessors"]) - 1

    def add_key(self, values: np.ndarray, normalised: bool = False, bounds: bool = False) -> int:
        """As `add`, but for a clip's many small arrays, which share one view: a view each would weigh more than they do."""
        if self.shared_view is None:
            self.json["bufferViews"].append({"buffer": 0})
            self.shared_view = len(self.json["bufferViews"]) - 1
        width = 1 if values.ndim == 1 else values.shape[1]
        accessor = {"bufferView": self.shared_view, "byteOffset": len(self.shared), "componentType": CODES[values.dtype], "count": len(values), "type": SHAPES[width]}
        self.shared += values.tobytes()
        if normalised:
            accessor["normalized"] = True
        if bounds:
            accessor |= {"min": [float(values.min())], "max": [float(values.max())]}
        self.json["accessors"].append(accessor)
        return len(self.json["accessors"]) - 1

    def add_picture(self, picture: np.ndarray) -> int:
        """A picture of few colours, as a small indexed PNG; one with a fourth channel says how opaque each point is."""
        data = io.BytesIO()
        ways = {"method": Image.Quantize.FASTOCTREE} if picture.shape[2] == 4 else {}
        Image.fromarray(picture).quantize(256, dither=Image.Dither.NONE, **ways).save(data, "PNG")
        return self.add_image(data.getvalue(), "image/png")

    def add_photo(self, picture: np.ndarray, quality: int) -> int:
        """A picture of many colours, as a JPEG with its colours as sharp as its light."""
        data = io.BytesIO()
        Image.fromarray(picture).save(data, "JPEG", quality=quality, subsampling=0)
        return self.add_image(data.getvalue(), "image/jpeg")

    def add_image(self, data: bytes, kind: str) -> int:
        images = self.json.setdefault("images", [])
        images.append({"bufferView": self.view(data), "mimeType": kind})
        return len(images) - 1

    def write(self, path: Path) -> None:
        if self.shared_view is not None:
            self.json["bufferViews"][self.shared_view] |= {"byteOffset": fill(self.binary), "byteLength": len(self.shared)}
            self.binary += self.shared
        self.json["buffers"] = [{"byteLength": fill(self.binary)}]
        write_glb(path, self.json, self.binary)
