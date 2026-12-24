"""What makes a face read when it is ten art pixels wide: eyes, which the game draws itself on whole pixels, and a few
marks painted large on the skin."""
from dataclasses import dataclass

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

import oklab
from outfit import Layer
from proportions import GROWN
from skeleton import Skeleton

HEAD, SOCKET = "head", "socket_head"
INK = "#1f1210"
EYE_SIZE = (0.016, 0.03)
"""An eye's width and height, in metres, on the head as it has grown."""
EYEBALL = (0.022, 0.05)
"""How wide an eyeball is, in metres, on the grown head, and how round: its widest side at most this many times its narrowest."""
ROUND = 1.3
SCARRED = "-scarred"
"""What the name of a head with a scar ends in: its face is that of the head without."""
THIRD_EYE = "third-eye"
THIRD_EYE_COLOUR = "#ff5a2a"


@dataclass(frozen=True)
class Face:
    eyes: np.ndarray
    """The middles of its two eyes, the one at its right hand first."""
    ahead: np.ndarray
    size: tuple[float, float]
    ink: str
    head: str
    spec: dict

    def extras(self, skeleton: Skeleton) -> dict:
        """The face measured from the head's socket, as the game reads it."""
        inverse = np.linalg.inv(skeleton.place_of(skeleton.names.index(SOCKET)))
        way = lambda direction: np.round(inverse[:3, :3] @ direction, 4).tolist()
        return {
            "eyes": [np.round((inverse @ [*eye, 1])[:3], 5).tolist() for eye in self.eyes],
            "ahead": way(self.ahead),
            "side": way(np.array([1.0, 0.0, 0.0])),
            "size": list(self.size),
            "ink": self.ink,
        }


def face_of(skeleton: Skeleton, layers: list[Layer], faces: dict) -> Face | None:
    """The face of a grown figure, by its head's name in faces.json; none where that names no head of it, as for a body whose own head has its eyes painted."""
    head = next((layer.piece for layer in layers if layer.piece.removesuffix(SCARRED) in faces), None)
    if head is None:
        return None
    spec = faces[head.removesuffix(SCARRED)]
    growth = next(growth for growth in GROWN if growth.bone == HEAD)
    joint = skeleton.place_of(skeleton.names.index(HEAD))[:3, 3]
    tip = growth.about(joint)
    ahead = tip[:3, 2] / np.linalg.norm(tip[:3, 2])
    if "sockets" in spec:
        x, up, forward = spec["sockets"]
        eyes = np.array([(tip @ [*(joint + [side * x, up, forward]), 1])[:3] for side in (-1, 1)])
    else:
        eyes = eyeballs([layer for layer in layers if layer.piece == head])
    return Face(eyes, ahead, tuple(spec.get("size", EYE_SIZE)), spec.get("ink", INK), head, spec)


def eyeballs(head: list[Layer]) -> np.ndarray:
    """The middles of the head's two round lumps of an eye's size."""
    found = []
    for layer in head:
        for points in lumps(layer):
            size = np.ptp(points, axis=0)
            if EYEBALL[0] < size.max() < EYEBALL[1] and size.max() < ROUND * size.min():
                found.append(points.mean(0))
    right, left = sorted(found, key=lambda middle: middle[0])
    return np.array([right, left])


def lumps(layer: Layer) -> list[np.ndarray]:
    """The points of each piece of a mesh that hangs together."""
    points, same = np.unique(layer.points.round(5), axis=0, return_inverse=True)
    one, two, three = same.reshape(-1)[layer.triangles].T
    links = coo_matrix((np.ones(2 * len(one)), (np.r_[one, two], np.r_[two, three])), shape=(len(points),) * 2)
    count, lump = connected_components(links, directed=False)
    return [points[lump == number] for number in range(count)]


CHEEKS = 1.9
"""How far beside the eyes, in shares of half the gap between them, the face is cleared to plain skin, and how far above and below, in metres."""
CLEARED = (0.035, 0.12)
BROW = dict(up=0.032, half=(0.026, 0.0075), slope=-0.35)
MOUTH = dict(down=0.088, half=(0.026, 0.007))
BROW_TONE = np.array([-0.34, 0.0, -0.01])
MOUTH_TONE = np.array([-0.16, 0.05, 0.01])
THIRD_EYE_SIZE = 0.024


def marked(face: Face, colours: np.ndarray, points: np.ndarray, normals: np.ndarray, skin: np.ndarray, skin_colour: np.ndarray, layers: list[Layer]) -> np.ndarray:
    """The colours at the picture's points, with the face's marks: `skin` says which points are the head's bare skin."""
    result = colours.copy()
    middle, half = face.eyes.mean(0), abs(face.eyes[1][0] - face.eyes[0][0]) / 2
    up = np.cross(face.ahead, [1.0, 0.0, 0.0])
    beside, above, front = points[:, 0] - middle[0], (points - middle) @ up, normals @ face.ahead > 0.1
    bare = skin & front
    if face.spec.get("mouth") or face.spec.get("brows"):
        result[bare & (np.abs(beside) < CHEEKS * half) & (above < CLEARED[0]) & (above > -CLEARED[1])] = skin_colour
    if face.spec.get("brows"):
        for side in (-1, 1):
            along = (beside - side * half) * side
            line = above - BROW["up"] + BROW["slope"] * -along
            result[bare & (np.abs(along) < BROW["half"][0]) & (np.abs(line) < BROW["half"][1])] = skin_colour + BROW_TONE
    if face.spec.get("mouth"):
        result[bare & (np.abs(beside) < MOUTH["half"][0]) & (np.abs(above + MOUTH["down"]) < MOUTH["half"][1])] = skin_colour + MOUTH_TONE
    third = [layer.points.mean(0) for layer in layers if layer.piece == THIRD_EYE and layer.mesh == "plain"]
    for eye in third:
        result[np.linalg.norm(points - eye, axis=1) < THIRD_EYE_SIZE] = oklab.from_rgb(np.array([[int(THIRD_EYE_COLOUR[place : place + 2], 16) for place in (1, 3, 5)]], float))[0]
    return result
