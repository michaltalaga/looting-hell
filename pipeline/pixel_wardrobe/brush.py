"""How a figure that is clear from near is painted, as a pixel artist would by hand: each colour in a few tones, darker and
colder where little sky reaches and in creases, lighter and warmer along edges, and a dark line where one thing lies on another."""
from collections.abc import Sequence

import numpy as np
from cut_down import Skin
from forms import Clay, Form
from shade import at_spots, sky

DARKEST, LIGHTEST = -4, 2
"""How many tones a colour may go down and up."""
BY_SKY = ((0.06, -3), (0.16, -2), (0.30, -1), (0.80, 0), (9.0, 1))
"""How many tones up or down a place goes that sees less of the sky than this."""
CREASED, EDGED = -0.0012, 0.0021
"""How far off the skin its surroundings lie on the mean, in metres, where there is a crease, and where there is an edge."""
ROUND, LOOKS = 0.016, 8
"""How far round itself a place looks for that, in metres, and in how many ways."""
EDGE_LIT_FROM = 0.36
"""How much sky an edge must see to be light."""
LINE, LINE_TONE = 0.0055, -3
"""How far from what lies on it a line is drawn on what is under, in metres, and how dark."""
DOWN, UP = np.array([-0.062, 0.006, -0.010]), np.array([0.050, 0.000, 0.010])
"""What a tone down and a tone up do to a colour, in Oklab."""
FLESH_DOWN = np.array([-0.050, 0.013, 0.004])
"""What a tone down does to skin, which goes redder in the shade, not greyer."""
BLACKEST = 0.13
"""The least lightness that a tone leaves."""


def lit_tones(cut: Skin, clay: Clay, on_skin: np.ndarray, points: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """How many tones up or down each of these points of the clay goes, whose places on the cut skin are `on_skin`: by the sky it sees there, its creases and its edges."""
    seen = sky(cut, on_skin, normals)
    limits, by = zip(*BY_SKY)
    found = np.array(by)[np.searchsorted(limits[:-1], seen, side="right")]
    bent = at_spots(points, normals, lambda spots, ways: bend(clay, spots, ways), apart=0.005, wide=0.006)
    return found + np.where((bent > EDGED) & (seen > EDGE_LIT_FROM), 1, 0) - np.where(bent < CREASED, 1, 0)


def bend(clay: Clay, points: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """How far off the skin lies what is round each point, level with it, on the mean: more than 0 on an edge, less in a crease."""
    aside = np.cross(normals, np.where(np.abs(normals[:, 1:2]) < 0.9, [[0.0, 1.0, 0.0]], [[1.0, 0.0, 0.0]]))
    aside /= np.linalg.norm(aside, axis=1, keepdims=True)
    along = np.cross(normals, aside)
    turns = np.arange(LOOKS) * 2 * np.pi / LOOKS
    ring = points[None] + ROUND * (np.cos(turns)[:, None, None] * aside + np.sin(turns)[:, None, None] * along)
    off = clay.distance(np.concatenate([points[None], ring]).reshape(-1, 3).astype(np.float32), 0.03).reshape(LOOKS + 1, -1)
    return off[1:].mean(0) - off[0]


def lines(away: np.ndarray, owners: np.ndarray, paints: np.ndarray, forms: Sequence[Form], pieces: Sequence[str]) -> np.ndarray:
    """Which points lie right beside something put on over what they are of, in another paint or of another piece; `away` is how far each is from each form, `paints` what it is painted now, and `pieces` what each form is a part of."""
    found = np.zeros(len(owners), bool)
    own, of = away[np.arange(len(owners)), owners], np.array(pieces)[owners]
    for number, (form, piece) in enumerate(zip(forms, pieces)):
        found |= (owners < number) & (away[:, number] - own < LINE) & ((of != piece) | (paints != form.paint))
    return found


def in_tone(colour: np.ndarray, tone: np.ndarray, is_flesh: np.ndarray) -> np.ndarray:
    """Colours, in Oklab, this many tones down or up."""
    steps = np.clip(tone, DARKEST, LIGHTEST)[:, None]
    shown = colour + np.where(steps < 0, -steps * np.where(is_flesh[:, None], FLESH_DOWN, DOWN), steps * UP)
    shown[:, 0] = np.maximum(shown[:, 0], np.minimum(colour[:, 0], BLACKEST))
    return shown
