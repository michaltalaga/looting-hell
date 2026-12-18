# Fit check: scores painted four-view sheets against the mesh and names the best.
# A view fits when the painted figure covers the same place as the mesh (outline overlap) and its ink lines
# lie on the mesh's features: the eyes, nose, mouth and ears (mean distance from each feature edge to ink).
# Usage: python fit.py <out dir> <view,view,view,view> <sheet.png> [sheet.png ...]   (views as laid out: top left,
# top right, bottom left, bottom right). Prints JSON: scores, and the best sheet.
import json, sys
import cv2
import numpy as np

FRONT_WEIGHT = 2.0                # the front carries the face, so its fit counts double
FEATURE_WEIGHT = 0.05             # outline overlap lost per percent of picture an ink line is off
BACKGROUND_TOLERANCE = 10
INK = 80                          # grey level under which a painted pixel counts as ink
FEATURE_EDGES = (40, 90)          # Canny thresholds on the direction render


def figure_of(painting):
    h, w = painting.shape[:2]
    flood = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        cv2.floodFill(painting.copy(), flood, (x, y), 0, (BACKGROUND_TOLERANCE,) * 3, (BACKGROUND_TOLERANCE,) * 3, cv2.FLOODFILL_MASK_ONLY | 4 | (255 << 8))
    return flood[1:-1, 1:-1] == 0


def alpha(path, size):
    a = cv2.imread(path, cv2.IMREAD_UNCHANGED)[..., 3]
    return cv2.resize(a, (size, size)) > 128


def view_fit(out, view, painting):
    size = painting.shape[0]
    figure = alpha(f"{out}/figure-{view}.png", size)
    head = cv2.erode(alpha(f"{out}/focus-{view}.png", size).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    painted = figure_of(painting)
    overlap = (painted & figure).sum() / max((painted | figure).sum(), 1)
    features = cv2.resize(cv2.imread(f"{out}/features-{view}.png"), (size, size))
    edges = (cv2.Canny(features, *FEATURE_EDGES) > 0) & head
    ink = cv2.cvtColor(painting, cv2.COLOR_BGR2GRAY) < INK
    off = cv2.distanceTransform((~ink).astype(np.uint8), cv2.DIST_L2, 3)
    feature_off = float(off[edges].mean() / size * 100) if edges.any() else 0.0
    return {"overlap": round(float(overlap), 3), "featureOff": round(feature_off, 2), "fit": float(overlap) - FEATURE_WEIGHT * feature_off}


def sheet_fit(out, grid, path):
    sheet = cv2.imread(path)
    cell = sheet.shape[0] // 2
    views, total, weights = {}, 0.0, 0.0
    for r, row in enumerate(grid):
        for c, view in enumerate(row):
            views[view] = view_fit(out, view, sheet[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell])
            w = FRONT_WEIGHT if view.endswith("front") else 1.0
            total += views[view]["fit"] * w
            weights += w
    return {"sheet": path, "fit": round(total / weights, 4), "views": views}


if __name__ == "__main__":
    out, views = sys.argv[1], sys.argv[2].split(",")
    grid = [views[:2], views[2:]]
    scores = sorted((sheet_fit(out, grid, p) for p in sys.argv[3:]), key=lambda s: -s["fit"])
    print(json.dumps({"best": scores[0]["sheet"], "scores": scores}, indent=1))
