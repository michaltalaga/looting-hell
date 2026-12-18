# Side experiment: project painted views onto the head's texture.
# Each texel takes the colour each view's painting shows at its place, weighted by how squarely that
# view sees it (and not at all where something hides it); texels no view sees take the nearest seen colour.
# Usage: python project.py <out dir> <texture.png> view=painting.png [view=painting.png ...]
import json, sys
import cv2
import numpy as np
from scipy import sparse
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

out, target = sys.argv[1], sys.argv[2]
paintings = dict(a.split("=", 1) for a in sys.argv[3:])
info = json.load(open(f"{out}/views.json"))
SHARP = 4.0          # how fast a view's weight falls off as the surface turns away from it
SEEN = 0.05          # total weight under which a texel counts as unseen
BACKGROUND_TOLERANCE = 10  # colour steps from the corner's colour that still count as background
OUTLINE_PIXELS = 8   # how far into the figure the ink line round it reaches
NECK_FADE = 0.035    # metres above the neck's lower edge over which the head's colours fade into the body's
# How far each view is trusted where several see a texel: the front painting holds the face's features,
# which the other paintings draw a little out of place.
FRONT_TRUST = 4.0
HEAD_TRUST = 3.0     # a head view's painting is sharper on the head than a whole-body view's
# Colour matching between views: each view's colours are moved to those of the views before it wherever
# both see the head, by a smooth field (Gaussian over the surface) that fades out beyond the overlap.
MATCH_SIGMA = 0.02   # metres: how widely the correction is smoothed and how far it fades
MATCH_SAMPLES = 20000
MATCH_FULL = 0.15    # overlap weight, summed over the smoothing, at which a texel takes the whole correction

pos = np.load(f"{out}/position.npy")
nrm = np.load(f"{out}/normal.npy")
valid = np.linalg.norm(nrm, axis=2) > 0.5
P = pos[valid]


def sample(view, img):
    cam = info["cameras"][view]
    rel = P - np.array(cam["centre"])
    h, w = img.shape[:2]
    x = (rel @ np.array(cam["right"]) / cam["scale"] + 0.5) * w - 0.5
    y = (0.5 - rel @ np.array(cam["up"]) / cam["scale"]) * h - 0.5
    inside = (x > 0) & (x < w - 1) & (y > 0) & (y < h - 1)
    return np.stack([map_coordinates(img[..., c], [y, x], order=1, mode="nearest") for c in range(3)], 1), inside


def trust(view):
    return (FRONT_TRUST if view.endswith("front") else 1.0) * (HEAD_TRUST if view.startswith("head-") and info["mode"] == "body" else 1.0)


def figure_mask(img):
    """Where the painting shows the figure: not its plain background, and not the ink line round it."""
    u8 = (img * 255).astype(np.uint8)
    h, w = u8.shape[:2]
    flood = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        cv2.floodFill(u8.copy(), flood, (x, y), 0, (BACKGROUND_TOLERANCE,) * 3, (BACKGROUND_TOLERANCE,) * 3, cv2.FLOODFILL_MASK_ONLY | 4 | (255 << 8))
    background = cv2.dilate(flood[1:-1, 1:-1], np.ones((OUTLINE_PIXELS * 2 + 1,) * 2, np.uint8))
    return (background == 0).astype(np.float32)


def weight(view):
    see = np.load(f"{out}/{info['cameras'][view]['see']}.npy")[..., 0][valid]
    return np.clip(see / max(see.max(), 1e-6), 0, 1) ** SHARP * trust(view)


class SurfaceSmoother:
    """Gaussian smoothing over the head's surface, through a random sample of texels (texture space has seams)."""

    def __init__(self, points):
        rng = np.random.default_rng(0)
        self.idx = rng.choice(len(points), min(MATCH_SAMPLES, len(points)), replace=False)
        tree = cKDTree(points[self.idx])
        pairs = tree.sparse_distance_matrix(tree, 3 * MATCH_SIGMA, output_type="coo_matrix")
        pairs.data = np.exp(-pairs.data ** 2 / (2 * MATCH_SIGMA ** 2))
        self.kernel = (pairs + sparse.identity(len(self.idx))).tocsr()
        dist, self.near = tree.query(points, k=6)
        self.spread = 1.0 / np.maximum(dist, 1e-4)
        self.spread /= self.spread.sum(1, keepdims=True)

    def __call__(self, values, w):
        """Weighted sums of values and of w, smoothed, at every texel."""
        num = self.kernel @ (values[self.idx] * w[self.idx, None])
        den = self.kernel @ w[self.idx]
        return (num[self.near] * self.spread[..., None]).sum(1), (den[self.near] * self.spread).sum(1)


def match_colours(colour, w, ref_colour, ref_w, smooth):
    """Move a view's colours towards the reference's where both see the head, fading out beyond."""
    both = np.minimum(w, ref_w)
    num, den = smooth(ref_colour - colour, both)
    shift = num / np.maximum(den, 1e-6)[:, None]
    return np.clip(colour + shift * np.clip(den / MATCH_FULL, 0, 1)[:, None], 0, 1)


views = list(paintings)
colours, weights = {}, {}
for view in views:
    img = cv2.cvtColor(cv2.imread(paintings[view]), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    colours[view], inside = sample(view, img)
    on_figure = sample(view, np.repeat(figure_mask(img)[..., None], 3, 2))[0][:, 0]
    weights[view] = weight(view) * np.clip(on_figure, 0, 1) * inside
smooth = SurfaceSmoother(P)
ref_colour, ref_w = colours[views[0]], weights[views[0]] / trust(views[0])
for view in views[1:]:
    w = weights[view] / trust(view)
    colours[view] = match_colours(colours[view], w, ref_colour, ref_w, smooth)
    ref_colour = (ref_colour * ref_w[:, None] + colours[view] * w[:, None]) / np.maximum(ref_w + w, 1e-6)[:, None]
    ref_w = ref_w + w

total = sum(weights.values())
mixed = sum(colours[v] * weights[v][:, None] for v in views) / np.maximum(total, 1e-6)[:, None]
seen = total > SEEN
if (~seen).any():
    tree = cKDTree(P[seen])
    _, nearest = tree.query(P[~seen])
    mixed[~seen] = mixed[seen][nearest]
print(f"unseen texels: {(~seen).mean():.1%}")

# Fade the neck's lower edge into one skin colour, which the body takes too, so the join doesn't show.
neck_colour = None
if info["rim"]:
    lo = np.array(info["lo"])
    rim = P[:, 2] < lo[2] + 0.01
    neck_colour = np.median(mixed[rim], axis=0) if rim.any() else mixed.mean(0)
    fade = np.clip((P[:, 2] - lo[2]) / NECK_FADE, 0, 1)[:, None]
    mixed = mixed * fade + neck_colour * (1 - fade)
tex = np.zeros(pos.shape, np.float32)
tex[valid] = mixed
img = (np.clip(tex, 0, 1) * 255).astype(np.uint8)
# Fill the gaps between islands so mip levels don't bleed the background in.
for _ in range(8):
    grown = cv2.dilate(img, np.ones((3, 3), np.uint8))
    empty = (img.sum(2) == 0)
    img[empty] = grown[empty]
cv2.imwrite(target, cv2.cvtColor(img, cv2.COLOR_RGB2BGR))
# Which view each texel came from, for checking: front red, left green, right blue, back yellow, others grey; unseen black.
KEY = {"front": (1, 0, 0), "left": (0, 1, 0), "right": (0, 0, 1), "back": (1, 1, 0)}
cover = sum(np.array(KEY.get(v.split("-")[-1], (0.5, 0.5, 0.5)))[None] * weights[v][:, None] for v in views) / np.maximum(total, 1e-6)[:, None]
cover[~seen] = 0
dbg = np.zeros(pos.shape, np.float32)
dbg[valid] = cover
cv2.imwrite(target.replace(".png", "-cover.png"), cv2.cvtColor((dbg * 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
json.dump({"neck": None if neck_colour is None else neck_colour.tolist()}, open(target + ".json", "w"))
print("PROJECT DONE")
