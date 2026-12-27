"""Hair and hats that are clear from near: hair in locks with dark between them, candles that burn and drip, iron with rust on it."""
import numpy as np
from by_hand import Folds, line, patches, tinted, torn
from clear_heads import both_marks, on_head
from draped import bell, within
from forms import Form, ball, both, hoop, limb
from heads import HEAD, set_on
from headwear import off_the_face
from paints import EMBER, FLAME, HAIR, HOOD, INSIDE, IRON, RUST, RUSTED, STRAP, WAX
from stand import Mark, Sculpted, Stand

Lock = tuple[list[tuple[float, float, float]], list[float]]
"""A lock of hair on the left: the places it runs through, and how thick it is at each."""


def cap(radii: tuple[float, float, float] = (0.121, 0.130, 0.142), *limits) -> Form:
    """Hair close on the skull, off the face."""
    return within(ball((0, 0.158, -0.025), radii, HEAD, HAIR), off_the_face, *limits)


def parting() -> list[Mark]:
    """The line where hair is parted, and those it is combed along from there."""
    combed = [line([(0.012, 0.285, ahead), (0.075, 0.262, ahead - 0.006), (0.122, 0.180, ahead - 0.020)], 0.008, HEAD, -1, (HAIR,)) for ahead in (0.055, 0.015, -0.030, -0.075, -0.115)]
    return [line([(0, 0.255, 0.095), (0, 0.292, 0.020), (0, 0.280, -0.080), (0, 0.200, -0.160)], 0.010, HEAD, -2, (HAIR,)), *both_marks(*combed)]


def locks(stand: Stand, left: list[Lock], middle: list[Lock] = []) -> tuple[list[Form], list[Mark]]:
    """Locks on both sides of the head, and those of its middle, every other one darker."""
    forms, marks = [], []
    for number, (way, thick) in enumerate([*left, *middle]):
        lock = limb(way, thick, HEAD, HAIR)
        sides = set_on(stand, both(lock) if number < len(left) else [lock])
        forms += sides
        marks += [tinted(form, -1 if number % 2 else 1, (HAIR,)) for form in sides if number % 4 != 2]
    return forms, marks


def matted(stand: Stand) -> Sculpted:
    """Long hair parted in the middle, hanging in lank locks beside the face and down the back."""
    beside = [
        ([(0.070, 0.225, 0.070), (0.102, 0.150, 0.074), (0.110, 0.050, 0.066), (0.098, -0.085, 0.088)], [0.018, 0.022, 0.021, 0.006]),
        ([(0.092, 0.220, 0.030), (0.120, 0.120, 0.044), (0.126, 0.000, 0.044), (0.124, -0.125, 0.066)], [0.022, 0.024, 0.023, 0.006]),
        ([(0.104, 0.200, -0.020), (0.130, 0.100, -0.006), (0.134, -0.020, 0.004), (0.122, -0.110, 0.022)], [0.024, 0.025, 0.024, 0.006]),
        ([(0.100, 0.190, -0.070), (0.124, 0.080, -0.056), (0.126, -0.040, -0.050), (0.120, -0.165, -0.036)], [0.026, 0.028, 0.026, 0.007]),
        ([(0.070, 0.190, -0.115), (0.092, 0.060, -0.112), (0.094, -0.060, -0.112), (0.086, -0.150, -0.096)], [0.028, 0.032, 0.030, 0.007]),
        ([(0.030, 0.190, -0.138), (0.040, 0.050, -0.140), (0.040, -0.070, -0.138), (0.034, -0.190, -0.118)], [0.028, 0.032, 0.030, 0.007]),
    ]
    forms, marks = locks(stand, beside)
    return Sculpted([*set_on(stand, [cap()]), *forms], [*on_head(stand, parting()), *marks])


def cropped(stand: Stand) -> Sculpted:
    """Hair hacked short, standing up in tufts."""
    tufts = []
    for turn, up, long in ((25, 38, 0.050), (75, 30, 0.042), (120, 34, 0.046), (165, 30, 0.044), (45, 62, 0.052), (110, 62, 0.050), (160, 58, 0.046), (0, 80, 0.054), (10, 50, 0.056)):
        side, high = np.radians(turn), np.radians(up)
        way = np.array([np.sin(side) * np.cos(high), np.sin(high), np.cos(side) * np.cos(high)])
        root = np.array([0, 0.160, -0.025]) + way * (0.108, 0.118, 0.126)
        tufts.append(limb([root, root + way * long + (0.010, 0.006, 0.004)], [0.026, 0.005], HEAD, HAIR))
    forms = set_on(stand, [cap((0.118, 0.128, 0.140), lambda points: 0.050 - points[:, 1]), *both(*tufts)])
    return Sculpted(forms, [tinted(form, 1, (HAIR,)) for form in forms[1::3]])


def braids(stand: Stand) -> Sculpted:
    """Hair parted into two braids as thick as ropes, down over the breast, each tied at its end."""
    links = []
    for link in range(8):
        x, up, ahead = 0.114 + 0.004 * link, 0.095 - 0.036 * link, 0.030 + 0.013 * link
        lean = 0.012 if link % 2 else -0.012
        links.append(limb([(x - 0.013, up + lean, ahead + 0.004), (x + 0.013, up - lean, ahead - 0.004)], [0.0225 - 0.0007 * link] * 2, HEAD, HAIR))
    tie, tail = ball((0.144, -0.195, 0.128), (0.024, 0.012, 0.024), HEAD, STRAP), limb([(0.144, -0.200, 0.128), (0.148, -0.262, 0.134)], [0.024, 0.007], HEAD, HAIR)
    forms = set_on(stand, [cap(), *both(*links, tie, tail)])
    return Sculpted(forms, [*on_head(stand, parting()), *(tinted(form, -1, (HAIR,)) for link in range(1, 8, 2) for form in forms[1 + 2 * link : 3 + 2 * link])])


def candle(at: tuple[float, float, float], high: float, thick: float, lean: tuple[float, float] = (0, 0)) -> tuple[list[Form], list[Mark]]:
    """A burning candle stuck fast in the wax that ran down it."""
    x, up, ahead = at
    top = (x + lean[0], up + high, ahead + lean[1])
    body = limb([at, top], [thick * 1.1, thick], HEAD, WAX)
    pool = ball(at, (thick * 1.8, thick * 0.75, thick * 1.8), HEAD, WAX, melt=0.008)
    runs = [limb([(top[0] + side * thick, top[1] - 0.004, top[2] + front * thick), (x + side * thick * 1.15, up + low * high, ahead + front * thick * 1.15)], [thick * 0.42, thick * 0.55], HEAD, WAX) for side, front, low in ((0.75, 0.65, 0.35), (-0.95, 0.2, 0.55))]
    flame = limb([(top[0], top[1] + 0.012, top[2]), (top[0], top[1] + 0.026, top[2]), (top[0] + 0.004, top[1] + 0.064, top[2])], [thick * 0.62, thick * 0.80, 0.003], HEAD, EMBER)
    heart = ball((top[0], top[1] + 0.022, top[2]), (thick * 0.52, 0.017, thick * 1.2), HEAD, FLAME)
    return [body, pool, *runs, flame], [Mark(heart, (EMBER,))]


def candles(stand: Stand) -> Sculpted:
    """An iron crown with thick candles burning on it, wax run down over its rim."""
    crown = hoop((0, 0.212, -0.025), (0, 1, 0), (0.134, 0.148), 0.024, 0.034, HEAD, RUSTED)
    forms, marks = [crown], [patches(0.045, 0.45, 5, IRON, (RUSTED,))]
    for turn, high in ((4, 0.080), (52, 0.052), (101, 0.070), (152, 0.055), (208, 0.075), (258, 0.050), (308, 0.066)):
        side = np.radians(turn)
        lit, hearts = candle((0.140 * np.sin(side), 0.226, 0.154 * np.cos(side) - 0.025), high, 0.0205)
        forms += lit
        marks += on_head(stand, hearts)
    return Sculpted(set_on(stand, forms), marks)


def kettle(stand: Stand) -> Sculpted:
    """A foot soldier's wide iron hat, rusted through, with candles stuck to its brim and its crown by their own wax."""
    brim = bell(stand, [(0.196, 0.222, 0.216, -0.030), (0.208, 0.228, 0.222, -0.030), (0.252, 0.138, 0.140, -0.033)], RUSTED, bones=(HEAD,), follow=None)
    dome = ball((0, 0.245, -0.033), (0.130, 0.118, 0.138), HEAD, RUSTED)
    ridge = limb([(0, 0.300, 0.085), (0, 0.366, 0.010), (0, 0.366, -0.075), (0, 0.290, -0.155)], [0.010, 0.012, 0.012, 0.010], HEAD, RUSTED, melt=0.010)
    band = hoop((0, 0.256, -0.033), (0, 1, 0), (0.132, 0.140), 0.012, 0.022, HEAD, IRON)
    nails = [ball((0.139 * np.sin(turn), 0.256, 0.147 * np.cos(turn) - 0.033), 0.0085, HEAD, IRON) for turn in np.radians(np.arange(20, 380, 45))]
    forms, marks = [brim, dome, ridge, band, *nails], [patches(0.060, 0.34, 11, IRON, (RUSTED,)), patches(0.050, 0.38, 4, RUST, (RUSTED, IRON)), Mark(set_on(stand, [ball((0, 0.165, -0.02), (0.40, 0.045, 0.40), HEAD, INSIDE)])[0], (RUSTED, IRON, RUST), (0, -1, 0))]
    for at, high, lean in (((0.150, 0.222, 0.060), 0.072, (0.006, 0)), ((0.078, 0.222, 0.128), 0.044, (0, 0.004)), ((-0.160, 0.220, 0.030), 0.060, (-0.008, 0)), ((0.004, 0.352, -0.030), 0.060, (0, 0)), ((-0.080, 0.222, -0.170), 0.055, (0, 0))):
        lit, hearts = candle(at, high, 0.0205, lean)
        forms += lit
        marks += on_head(stand, hearts)
    return Sculpted(set_on(stand, forms), marks)


def coif(stand: Stand) -> Sculpted:
    """A tight linen cap over the ears, its strings hanging loose beside the chin, its cloth down the nape in folds."""
    front = lambda points: np.minimum(points[:, 2] - 0.046, 0.262 - 0.30 * points[:, 2] - points[:, 1])
    close = within(ball((0, 0.153, -0.022), (0.124, 0.134, 0.146), HEAD, HOOD), front)
    side = limb([(0.112, 0.130, 0.020), (0.110, 0.055, 0.022), (0.096, 0.000, 0.030)], [(0.014, 0.046), (0.014, 0.036), (0.012, 0.016)], HEAD, HOOD, wide=(1, 0, 0))
    string = limb([(0.096, 0.004, 0.034), (0.098, -0.060, 0.060), (0.092, -0.130, 0.085)], [0.008, 0.0065, 0.006], HEAD, HOOD)
    nape = [limb([(x, 0.090, -0.128), (1.15 * x, -0.040, -0.146), (1.25 * x, -0.150 - low, -0.140)], [0.040, 0.036, 0.010], HEAD, HOOD, melt=0.012) for x, low in ((-0.075, 0.0), (-0.025, 0.03), (0.030, 0.01), (0.078, 0.035))]
    hem = Mark(within(ball((0, 0.153, -0.022), (0.150, 0.160, 0.170), HEAD, INSIDE), lambda points: np.abs(front(points) + 0.014) - 0.0035), (HOOD,), tone=-2)
    seam = line([(0, 0.285, 0.040), (0, 0.292, -0.040), (0, 0.220, -0.160)], 0.007, HEAD, -2, (HOOD,))
    return Sculpted(set_on(stand, [close, *both(side, string), *nape]), on_head(stand, [hem, seam]))


def hood(stand: Stand) -> Sculpted:
    """A great pointed hood, black inside, with a ragged mantle over the shoulders."""
    opening = ball((0, 0.090, 0.130), (0.106, 0.142, 0.200), HEAD, INSIDE)
    peak = limb([(0, 0.130, 0.010), (0, 0.255, -0.040), (0, 0.330, -0.130)], [(0.156, 0.170), (0.112, 0.125), (0.026, 0.026)], HEAD, HOOD)
    cowl = within(peak, lambda points: -opening.distance(points))
    dark = opening.but(distance=lambda points: opening.distance(points) - 0.010)
    rim = Mark(opening.but(distance=lambda points: np.abs(opening.distance(points) - 0.020) - 0.0045), (HOOD,), tone=1)
    creases = [line([(0, 0.300, 0.045), (0, 0.330, -0.040), (0, 0.250, -0.180)], 0.009, HEAD, -1, (HOOD,)), *both_marks(line([(0.115, 0.000, 0.060), (0.145, 0.090, 0.000), (0.110, 0.210, -0.080)], 0.010, HEAD, -1, (HOOD,)), line([(0.090, -0.040, 0.080), (0.150, 0.020, -0.020), (0.120, 0.110, -0.130)], 0.010, HEAD, -1, (HOOD,)))]
    return Sculpted([*set_on(stand, [cowl]), mantle(stand)], [*on_head(stand, [rim, *creases]), Mark(set_on(stand, [dark])[0], (HOOD,)), *mantle_folds(stand).marks(HOOD)])


def mantle_folds(stand: Stand) -> Folds:
    return Folds(11, 0.014 * stand.size, stand.at("head", 0, 0.0)[1], stand.at("spine_03", 0, 0.12)[1], seed=1.7)


def mantle(stand: Stand) -> Form:
    high, low = stand.at("head", 0, 0.0)[1], stand.at("spine_03", 0, 0.06)[1]
    cloth = bell(stand, [(high, *stand.metres(0.110, 0.115), 0.0), (stand.at("upperarm_l", 0, 0.050)[1], *stand.metres(0.225, 0.150), 0.0), (stand.at("upperarm_l", 0, -0.050)[1], *stand.metres(0.290, 0.190), 0.005), (low, *stand.metres(0.300, 0.205), 0.01)], HOOD, bones=("spine_03",), follow=None, melt=0.02)
    return within(mantle_folds(stand).on(cloth), torn(low, 0.085 * stand.size, 13, seed=4))
