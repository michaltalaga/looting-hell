"""Cuts a drawn figure out of the plain background FLUX draws it on.

The background is what joins the picture's border in the background's colour, with the gaps the figure closes round
(between its legs and a tail) in that colour, and the soft grey ground shadow at its feet; only the largest figure is
kept. A closed-in gap lying on the body the drawing was made over is the figure's own (a white coif's top, drawn in
the background's colour): taken for background, it left Pixal3D views of a woman with no top to her head, 2026-12-21.
Used by prepare_views.py and paint_figure.py.
"""
import numpy as np
from scipy import ndimage

BORDER_PIXELS = 4  # the picture's edge the background's colour is read from
NEAR_BACKGROUND = 40  # summed channel difference within which a pixel is the background's colour
PALE_GREY, PALE_BRIGHT = 26, 180  # a pale grey without colour (FLUX's backgrounds vary a little) is background too
HOLE_COLOUR = 30  # a closed-in gap this close to the background's colour on average is background seen through the figure
HOLE_MIN_SHARE = 0.0002  # of the picture; smaller closed-in specks are the figure's own highlights
HOLE_ON_BODY = 0.5  # a closed-in gap with more than this share of it on the body underneath is the figure's own
FEET_SHARE = 0.12  # of the figure's height, from its lowest point: where a ground shadow lies
SHADOW_GREY = 20  # most minus least of a pixel's channels: a shadow has no colour
SHADOW_DARKEST = 55  # a shadow is lighter than the ink outline, which stops it at the feet
SHADOW_GROWTH = 200  # pixels the shadow is followed out from the background
EDGE_BLUR = 0.7  # pixels of softening at the figure's edge


def background_colour(rgb: np.ndarray) -> np.ndarray:
    edge = BORDER_PIXELS
    return np.median(np.concatenate([rgb[:edge].reshape(-1, 3), rgb[-edge:].reshape(-1, 3), rgb[:, :edge].reshape(-1, 3), rgb[:, -edge:].reshape(-1, 3)]), axis=0)


def background_like(rgb: np.ndarray, background: np.ndarray) -> np.ndarray:
    """Pixels in the background's colour, or a pale colourless grey."""
    return (np.abs(rgb - background).sum(axis=2) < NEAR_BACKGROUND) | ((rgb.max(axis=2) - rgb.min(axis=2) < PALE_GREY) & (rgb.mean(axis=2) > PALE_BRIGHT))


def _background(rgb: np.ndarray, background: np.ndarray, body: np.ndarray | None) -> np.ndarray:
    labels, count = ndimage.label(background_like(rgb, background))
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    found = np.isin(labels, border[border > 0])
    difference = np.abs(rgb - background).sum(axis=2)
    for k in range(1, count + 1):
        region = labels == k
        if found[region].any() or region.sum() < HOLE_MIN_SHARE * region.size:
            continue
        if body is not None and body[region].mean() > HOLE_ON_BODY:
            continue
        if difference[region].mean() < HOLE_COLOUR:
            found |= region
    return found


def _with_ground_shadow(rgb: np.ndarray, background: np.ndarray, found: np.ndarray) -> np.ndarray:
    rows = np.nonzero((~found).any(axis=1))[0]
    if not len(rows):
        return found
    feet_top = rows[-1] - int(FEET_SHARE * (rows[-1] - rows[0]))
    lum = rgb.mean(axis=2)
    grey = (rgb.max(axis=2) - rgb.min(axis=2) < SHADOW_GREY) & (lum < background.mean() + 5) & (lum > SHADOW_DARKEST)
    grey[:feet_top] = False
    for _ in range(SHADOW_GROWTH):
        grown = ndimage.binary_dilation(found) & grey & ~found
        if not grown.any():
            break
        found |= grown
    return found


def figure_alpha(rgb: np.ndarray, body: np.ndarray | None = None) -> np.ndarray:
    """The figure's alpha, 0 to 1, for a picture as integer RGB; body, where known, is the outline of the body it was
    drawn over (the clay views' figure), lined up with the picture."""
    background = background_colour(rgb)
    figure = ~_with_ground_shadow(rgb, background, _background(rgb, background, body))
    labels, count = ndimage.label(figure)
    if count == 0:
        return np.zeros(figure.shape)
    sizes = ndimage.sum(figure, labels, range(1, count + 1))
    figure = ndimage.binary_opening(labels == (1 + int(np.argmax(sizes))), iterations=1)
    return np.clip(ndimage.gaussian_filter(figure.astype(float), EDGE_BLUR), 0, 1)
