"""Which bones each point of a figure follows, and how much."""
import numpy as np

from forms import Clay, Form

SOFTNESS = 0.012
"""How gently one form's bones hand over to the next one's, in metres."""
STIFF_SOFTNESS = 0.0002
"""The same where each form moves with its own bones alone."""
MOST_BONES = 4
Bones = dict[str, tuple[np.ndarray, np.ndarray]]
"""Where each bone starts and ends, by its name."""


def bone_shares(clay: Clay, points: np.ndarray, bones: Bones, stiff: bool) -> tuple[list[str], np.ndarray]:
    """The bones' names, and how much each point follows each of them: a row a point, adding up to 1, with at most four bones in it."""
    names = list(bones)
    found = np.zeros((len(points), len(names)), np.float32)
    shares = clay.shares(points, STIFF_SOFTNESS if stiff else SOFTNESS)
    for index, form in enumerate(clay.forms):
        used = shares[:, index] > 0.001
        if used.any():
            along = held_by(form, points[used], bones)
            for column, name in enumerate(form.bones):
                found[used, names.index(name)] += shares[used, index] * along[:, column]
    dropped = np.argsort(found, -1)[:, :-MOST_BONES]
    np.put_along_axis(found, dropped, 0, -1)
    return names, found / found.sum(-1, keepdims=True)


def owned_shares(clay: Clay, owners: np.ndarray, points: np.ndarray, bones: Bones) -> tuple[list[str], np.ndarray]:
    """The same for points that each belong to one form."""
    names = list(bones)
    found = np.zeros((len(points), len(names)), np.float32)
    for index, form in enumerate(clay.forms):
        owned = owners == index
        found[np.ix_(owned, [names.index(name) for name in form.bones])] = held_by(form, points[owned], bones)
    return names, found


def held_by(form: Form, points: np.ndarray, bones: Bones) -> np.ndarray:
    return form.follow(points) if form.follow else along_bones(points, form.bones, bones)


def along_bones(points: np.ndarray, chain: tuple[str, ...], bones: Bones) -> np.ndarray:
    """How much each point follows each bone of a chain, which run one into the next: those it lies nearest, blending over a joint."""
    away = []
    for name, after in zip(chain, (*chain[1:], None)):
        start = bones[name][0]
        end = bones[after][0] if after else bones[name][1]
        line = end - start
        share = np.clip((points - start) @ line / max(line @ line, 1e-9), 0, 1)
        away.append(np.linalg.norm(points - start - share[:, None] * line, axis=-1))
    apart = np.stack(away, -1)
    nearest = apart.min(-1, keepdims=True)
    shares = np.exp(-(apart - nearest) / (0.15 * nearest + 0.008))
    return shares / shares.sum(-1, keepdims=True)
