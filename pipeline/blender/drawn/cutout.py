"""Cuts a drawn figure out of the plain background FLUX draws it on, with a cut-out model that has learned what a
figure is: IS-Net ("isnet-general-use", xuebinqin/DIS, Apache-2.0), run on the CPU by onnxruntime.

Cutting by the background's colour worked while the drawings had ink outlines, which fenced in the figure's own parts
drawn in that colour. Drawn without ink (2026-12-21), a white coif matched the light grey background and was cut away:
Pixal3D then invented the rest of the head, a hood with a hole and a band round the neck. Only the largest figure is
kept, so a speck can't widen a view's box. Used by prepare_views.py.

The model is downloaded the first time it is needed into the editor's tools folder (the user's cache), where the
editor keeps the Blender it downloads.
"""
import hashlib
import os
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

MODEL_URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx"
MODEL_SHA256 = "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a"
MODEL_SIDE = 1024  # the model reads and writes pictures of this size
MODEL_MEAN = (0.485, 0.456, 0.406)  # subtracted from each channel, read 0 to 1, as the model was trained
SOLID = 0.5  # alpha above which a pixel is the figure's, for finding its largest piece
KEEP_AROUND_PIXELS = 3  # the soft edge kept round the largest piece
BORDER_PIXELS = 4  # the picture's edge the background's colour is read from
DOWNLOAD_CHUNK = 1 << 20

_session = None


def tools_folder() -> Path:
    """The editor's tools folder, as admin/blender/chosenBlender.ts names it: the user's cache, then looting-hell/tools."""
    cache = os.environ.get("LOCALAPPDATA") or os.environ.get("XDG_CACHE_HOME") or str(Path.home() / ".cache")
    return Path(cache) / "looting-hell" / "tools"


def model_file() -> Path:
    path = tools_folder() / "models" / f"isnet-general-use-{MODEL_SHA256[:12]}.onnx"
    if path.exists():
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(".part")
    print("downloading the cut-out model (once; it is kept in", path.parent, ")")
    digest = hashlib.sha256()
    with urllib.request.urlopen(MODEL_URL) as answer, open(partial, "wb") as out:
        while chunk := answer.read(DOWNLOAD_CHUNK):
            digest.update(chunk)
            out.write(chunk)
    if digest.hexdigest() != MODEL_SHA256:
        partial.unlink()
        raise RuntimeError(f"the cut-out model downloaded from {MODEL_URL} isn't the one expected")
    partial.rename(path)
    return path


def session():
    global _session
    if _session is None:
        import onnxruntime

        _session = onnxruntime.InferenceSession(str(model_file()), providers=["CPUExecutionProvider"])
    return _session


def background_colour(rgb: np.ndarray) -> np.ndarray:
    edge = BORDER_PIXELS
    return np.median(np.concatenate([rgb[:edge].reshape(-1, 3), rgb[-edge:].reshape(-1, 3), rgb[:, :edge].reshape(-1, 3), rgb[:, -edge:].reshape(-1, 3)]), axis=0)


def _matte(rgb: np.ndarray) -> np.ndarray:
    """The model's alpha, 0 to 1, for a picture as integer RGB."""
    height, width, _ = rgb.shape
    small = np.asarray(Image.fromarray(rgb.astype(np.uint8), "RGB").resize((MODEL_SIDE, MODEL_SIDE), Image.Resampling.LANCZOS)).astype(np.float32)
    small = small / max(float(small.max()), 1e-6) - np.array(MODEL_MEAN, np.float32)
    model = session()
    out = np.asarray(model.run(None, {model.get_inputs()[0].name: small.transpose(2, 0, 1)[None]})[0])[0, 0]
    out = (out - out.min()) / max(float(out.max() - out.min()), 1e-6)
    return np.asarray(Image.fromarray((out * 255).astype(np.uint8), "L").resize((width, height), Image.Resampling.LANCZOS)).astype(float) / 255


def figure_alpha(rgb: np.ndarray) -> np.ndarray:
    """The figure's alpha, 0 to 1, for a picture as integer RGB: its largest piece and the soft edge round it."""
    alpha = _matte(rgb)
    labels, count = ndimage.label(alpha > SOLID)
    if count == 0:
        return np.zeros(alpha.shape)
    sizes = ndimage.sum(np.ones(alpha.shape), labels, range(1, count + 1))
    largest = ndimage.binary_dilation(labels == (1 + int(np.argmax(sizes))), iterations=KEEP_AROUND_PIXELS)
    return alpha * largest
