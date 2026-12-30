"""Hats, hoods and masks that are clear from near: candles that burn and drip, iron with rust on it, linen in folds."""
import numpy as np
from by_hand import Folds, line, patches, torn
from draped import bell, within
from forms import Form, ball, both, hoop, limb, slab
from heads import HEAD, both_marks, on_head, set_on
from paints import EMBER, FLAME, HOOD, INSIDE, IRON, RUST, RUSTED, STRAP, WAX, WRAPS
from stand import Face, Mark, Sculpted, Stand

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


def iron_mask(stand: Stand) -> Sculpted:
    """An iron face, strapped on, nailed round its rim and blotched with rust: a hard brow, black slits with a glint in them, drawn out
    into a beak, holes to breathe through, and a guard for the chin."""
    plate = within(ball((0, 0.090, 0.020), (0.128, 0.150, 0.155), HEAD, IRON), lambda points: 0.040 - points[:, 2])
    ridge, brow = limb([(0, 0.172, 0.155), (0, 0.110, 0.182), (0, 0.040, 0.208), (0, 0.004, 0.170)], [0.014, 0.018, 0.022, 0.014], HEAD, IRON, melt=0.018), limb([(-0.090, 0.168, 0.115), (0, 0.160, 0.165), (0.090, 0.168, 0.115)], [0.020, 0.022, 0.020], HEAD, RUSTED, melt=0.01)
    strap = hoop((0, 0.140, -0.015), (0, 1, 0), (0.128, 0.150), 0.026, 0.040, HEAD, STRAP)
    guard = ball((0, -0.022, 0.078), (0.082, 0.048, 0.066), HEAD, IRON, melt=0.02)
    nails = both(*(ball((x, up, ahead), 0.0085, HEAD, IRON) for x, up, ahead in ((0.050, 0.205, 0.112), (0.098, 0.150, 0.095), (0.104, 0.080, 0.095), (0.080, 0.005, 0.095))))
    slits = both(slab((0.050, 0.118, 0.150), (0.036, 0.013, 0.080), HEAD, INSIDE))
    holes = both(*(ball((x, up, 0.150), (0.0075, 0.0075, 0.060), HEAD, INSIDE) for x, up in ((0.044, 0.058), (0.064, 0.044), (0.046, 0.030), (0.066, 0.014), (0.046, 0.002))))
    rust = [ball((0.085, 0.020, 0.110), (0.045, 0.050, 0.070), HEAD, RUST), ball((-0.055, 0.215, 0.110), (0.055, 0.030, 0.060), HEAD, RUSTED)]
    rusty = [patches(0.055, 0.45, 3, RUSTED, (IRON,)), patches(0.040, 0.36, 8, RUST, (RUSTED,))]
    return Sculpted(set_on(stand, [strap, plate, ridge, brow, guard, *nails]), [*rusty, *(Mark(form, (IRON, RUST, RUSTED)) for form in set_on(stand, [*rust, *slits, *holes]))], Face((0.050, 0.118, 0.140), (0.022, 0.013), "#f2dfae"))


def wet_cloth(stand: Stand) -> Sculpted:
    """A folded cloth laid wet over a goat's forehead and eyes, its ends hanging down beside the face."""
    over = [(-0.112, 0.030, 0.026), (-0.106, 0.110, 0.050), (-0.070, 0.150, 0.100), (0, 0.158, 0.126), (0.070, 0.150, 0.100), (0.106, 0.110, 0.050), (0.116, 0.010, 0.022)]
    laid = limb(over, [(0.024, 0.052)] * len(over), HEAD, WRAPS, wide=(0, 0.42, 0.9))
    fold = line([(1.2 * x, up - 0.010, ahead + 0.022) for x, up, ahead in over], 0.012, HEAD, -2, (WRAPS,))
    return Sculpted(set_on(stand, [laid]), on_head(stand, [fold]))
