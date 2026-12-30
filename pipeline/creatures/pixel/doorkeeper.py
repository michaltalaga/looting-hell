"""One of the two who keep the last door of Hell, for pixel art: the flayer grey as ash, in the red of the law, with a great brass key before it."""
from by_hand import patches
from flayer import CHAR, COLOURS, FUR_DARK, HOOF, RAW, shapes
from forms import hoop, slab
from paints import BLOOD, BRASS, CLOTH, FILTH, FUR, HORN
from pixel_model import FRONT, Pixels
from stand import Mark, Sculpted, Stand

ASHEN = COLOURS | {CHAR: "#8b8078", RAW: "#7a3a30", FUR: "#4a4340", FUR_DARK: "#2c2726", HORN: "#e0cd9f", HOOF: "#1d1614", CLOTH: "#8a1c17", BRASS: "#dcae4a"}


def great_key(stand: Stand) -> list[Mark]:
    """The key to the last door, painted on the cloth where the one for ordinary 3D hangs before it: as clay it came out a lump."""
    at = lambda x, y: stand.at("pelvis", x, y, 0.2)
    deep = 0.3 * stand.size
    forms = [
        hoop(at(0, -0.160), (0, 0, 1), stand.metres(0.052, 0.052), 0.030 * stand.size, deep, "pelvis", BRASS, up=(0, 1, 0)),
        *(slab(at(x, y), (wide * stand.size, high * stand.size, deep), "pelvis", BRASS) for x, y, wide, high in ((0, -0.295, 0.013, 0.090), (0.046, -0.300, 0.042, 0.012), (0.046, -0.362, 0.042, 0.014))),
    ]
    return [Mark(form, (CLOTH, FILTH, BLOOD), FRONT) for form in forms]


def figure(stand: Stand) -> Sculpted:
    whole = shapes(stand)
    return Sculpted(whole.forms, [*whole.marks, *great_key(stand), patches(0.10, 0.30, 21, on=(CHAR,), tone=-1)], whole.face)


PIXELS = Pixels(figure, ASHEN)
