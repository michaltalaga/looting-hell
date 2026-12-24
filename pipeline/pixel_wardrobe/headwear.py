"""Hair, beards, hats, hoods and masks for pixel art, made along the head's own axes."""
import numpy as np
from draped import bell, within
from forms import ball, both, hoop, limb, slab
from heads import HEAD, set_on
from paints import BEARD, EMBER, HAIR, HOOD, INSIDE, IRON, RUST, RUSTED, SPIKE, STRAP, WAX
from stand import Face, Mark, Sculpted, Stand


def off_the_face(points: np.ndarray) -> np.ndarray:
    """How far points are past the hairline: in front of the ears and under the brow."""
    _, up, ahead = points.T
    return np.minimum(ahead - 0.015, 0.225 - 0.35 * ahead - up)


def cropped(stand: Stand) -> Sculpted:
    """Hair hacked short, a dark cap that stands up a little."""
    cap = within(ball((0, 0.160, -0.025), (0.128, 0.138, 0.148), HEAD, HAIR), off_the_face, lambda points: 0.03 - points[:, 1])
    return Sculpted(set_on(stand, [cap]))


def matted(stand: Stand) -> Sculpted:
    """Long hair hanging in thick matted locks on both sides of the face and down the back."""
    cap = within(ball((0, 0.155, -0.025), (0.126, 0.135, 0.145), HEAD, HAIR), off_the_face)
    locks = both(limb([(0.105, 0.150, 0.030), (0.125, 0.040, 0.050), (0.120, -0.090, 0.075)], [0.030, 0.036, 0.016], HEAD, HAIR), limb([(0.075, 0.130, -0.110), (0.090, 0.000, -0.120), (0.085, -0.140, -0.095)], [0.055, 0.058, 0.022], HEAD, HAIR))
    return Sculpted(set_on(stand, [cap, *locks]))


def braids(stand: Stand) -> Sculpted:
    """Hair parted into two braids as thick as ropes, down over the breast, each tied at its end."""
    cap = within(ball((0, 0.155, -0.025), (0.126, 0.135, 0.145), HEAD, HAIR), off_the_face)
    plaits = [ball((0.118 + 0.004 * link, 0.085 - 0.058 * link, 0.035 + 0.020 * link), (0.036, 0.038, 0.036), HEAD, HAIR) for link in range(5)]
    tie, tail = ball((0.138, -0.195, 0.130), (0.030, 0.016, 0.030), HEAD, STRAP), limb([(0.138, -0.205, 0.132), (0.142, -0.260, 0.135)], [0.028, 0.012], HEAD, HAIR)
    return Sculpted(set_on(stand, [cap, *both(*plaits, tie, tail)]))


def topknot(stand: Stand) -> Sculpted:
    """Long hair bound up hard into a knot on the crown, its end falling behind."""
    cap = within(ball((0, 0.157, -0.025), (0.122, 0.130, 0.142), HEAD, HAIR), off_the_face, lambda points: 0.07 - points[:, 1])
    band, knot = ball((0, 0.295, -0.055), (0.040, 0.020, 0.040), HEAD, STRAP), ball((0, 0.340, -0.065), (0.058, 0.046, 0.058), HEAD, HAIR)
    tail = limb([(0, 0.355, -0.090), (0, 0.330, -0.175), (0, 0.215, -0.215)], [0.036, 0.034, 0.010], HEAD, HAIR)
    return Sculpted(set_on(stand, [cap, band, knot, tail]))


def beard(stand: Stand) -> Sculpted:
    """A full beard from ear to ear, combed to a blunt point on the breast, under a drooping moustache."""
    jaw = within(ball((0, 0.030, 0.045), (0.108, 0.075, 0.105), HEAD, BEARD), lambda points: points[:, 1] - 0.012 - 0.9 * np.abs(points[:, 0]) * (points[:, 2] < 0.11), lambda points: -0.005 - points[:, 2])
    point = limb([(0, -0.010, 0.095), (0, -0.080, 0.118), (0, -0.155, 0.110)], [(0.076, 0.050), (0.058, 0.040), (0.016, 0.014)], HEAD, BEARD, melt=0.02)
    moustache = limb([(0.004, 0.044, 0.135), (0.050, 0.030, 0.118), (0.072, -0.010, 0.095)], [0.014, 0.017, 0.012], HEAD, BEARD)
    return Sculpted(set_on(stand, [jaw, point, *both(moustache)]))


def candles(stand: Stand) -> Sculpted:
    """An iron crown with thick candles burning on it, wax run down over its rim."""
    crown = hoop((0, 0.215, -0.025), (0, 1, 0), (0.138, 0.152), 0.034, 0.036, HEAD, IRON)
    lights, runs = [], []
    for turn, high in ((0, 0.085), (55, 0.060), (120, 0.080), (180, 0.065), (240, 0.075), (305, 0.070)):
        x, z = 0.142 * np.sin(np.radians(turn)), 0.156 * np.cos(np.radians(turn)) - 0.025
        lights += [limb([(x, 0.215, z), (x, 0.235 + high, z)], [0.026, 0.024], HEAD, WAX), limb([(x, 0.240 + high, z), (x, 0.300 + high, z)], [0.022, 0.006], HEAD, EMBER)]
        runs.append(ball((x, 0.215, z), (0.022, 0.030, 0.022), HEAD, WAX))
    return Sculpted(set_on(stand, [crown, *lights]), [Mark(form, (IRON,)) for form in set_on(stand, runs)])


def coif(stand: Stand) -> Sculpted:
    """A tight linen cap over the ears, tied under the chin, its cloth hanging down the nape."""
    cap = within(ball((0, 0.150, -0.020), (0.130, 0.138, 0.150), HEAD, HOOD), lambda points: np.minimum(points[:, 2] - 0.050, 0.265 - 0.30 * points[:, 2] - points[:, 1]))
    side = limb([(0.118, 0.120, 0.015), (0.112, 0.030, 0.030), (0.060, -0.035, 0.050), (0.000, -0.045, 0.055)], [(0.016, 0.048), (0.016, 0.036), (0.016, 0.026), (0.016, 0.024)], HEAD, HOOD, wide=(1, 0, 0))
    nape = limb([(0, 0.090, -0.120), (0, -0.050, -0.140), (0, -0.160, -0.150)], [(0.115, 0.040), (0.130, 0.036), (0.120, 0.014)], HEAD, HOOD, melt=0.02)
    return Sculpted(set_on(stand, [cap, *both(side), nape]))


def iron_mask(stand: Stand) -> Sculpted:
    """An iron face, strapped on, eaten by rust: a hard brow, black slits with a glint in them, a ridge for a nose, and holes to breathe through."""
    plate = within(ball((0, 0.090, 0.020), (0.128, 0.150, 0.155), HEAD, IRON), lambda points: 0.040 - points[:, 2])
    ridge, brow = limb([(0, 0.170, 0.158), (0, 0.045, 0.190)], [0.016, 0.026], HEAD, IRON, melt=0.015), limb([(-0.090, 0.168, 0.115), (0, 0.160, 0.165), (0.090, 0.168, 0.115)], [0.020, 0.022, 0.020], HEAD, RUSTED, melt=0.01)
    strap = hoop((0, 0.140, -0.015), (0, 1, 0), (0.128, 0.150), 0.026, 0.040, HEAD, STRAP)
    slits = both(slab((0.050, 0.118, 0.150), (0.036, 0.016, 0.080), HEAD, INSIDE))
    holes = [ball((x, up, 0.170), (0.011, 0.011, 0.060), HEAD, INSIDE) for x, up in ((-0.050, 0.040), (0.050, 0.040), (-0.030, 0.000), (0.030, 0.000))]
    rust = [ball((0.085, 0.020, 0.110), (0.045, 0.050, 0.070), HEAD, RUST), ball((-0.055, 0.215, 0.110), (0.055, 0.030, 0.060), HEAD, RUSTED)]
    return Sculpted(set_on(stand, [strap, plate, ridge, brow]), [Mark(form, (IRON, RUST, RUSTED)) for form in set_on(stand, [*rust, *slits, *holes])], Face((0.050, 0.118, 0.160), (0.022, 0.018), "#f2dfae"))


def spiked_kettle(stand: Stand) -> Sculpted:
    """A wide hat of rusted iron, bare metal where it was struck, with spikes on it like a crown."""
    brim = bell(stand, [(0.200, 0.232, 0.222, -0.032), (0.222, 0.236, 0.226, -0.032), (0.262, 0.140, 0.140, -0.035)], RUSTED, bones=(HEAD,), follow=None)
    dome = ball((0, 0.245, -0.035), (0.134, 0.115, 0.138), HEAD, RUSTED)
    spikes = [limb([(0, 0.33, -0.035), (0, 0.480, -0.035)], [0.034, 0.008], HEAD, SPIKE)]
    for turn in np.radians((35, 145, 215, 325)):
        x, z = 0.160 * np.sin(turn), 0.160 * np.cos(turn)
        spikes.append(limb([(x, 0.240, z - 0.035), (1.30 * x, 0.380, 1.30 * z - 0.035)], [0.032, 0.008], HEAD, SPIKE))
    under = ball((0, 0.17, -0.02), (0.40, 0.045, 0.40), HEAD, INSIDE)
    bare = [ball((0.09, 0.27, 0.06), (0.06, 0.05, 0.06), HEAD, IRON), ball((-0.17, 0.215, 0.09), (0.07, 0.04, 0.06), HEAD, IRON), ball((-0.05, 0.26, -0.15), (0.08, 0.05, 0.06), HEAD, IRON)]
    return Sculpted(set_on(stand, [brim, dome, *spikes]), [*(Mark(form, (RUSTED,)) for form in set_on(stand, bare)), Mark(set_on(stand, [under])[0], (RUSTED,), (0, -1, 0))])


def hood(stand: Stand) -> Sculpted:
    """A great pointed hood, black inside, with a mantle over the shoulders."""
    face = ball((0, 0.090, 0.130), (0.112, 0.150, 0.200), HEAD, INSIDE)
    peak = limb([(0, 0.130, 0.010), (0, 0.255, -0.040), (0, 0.330, -0.130)], [(0.165, 0.175), (0.115, 0.125), (0.030, 0.030)], HEAD, HOOD)
    cowl = within(peak, lambda points: -face.distance(points))
    dark = face.but(distance=lambda points: face.distance(points) - 0.012)
    high, low = stand.at("head", 0, 0.0)[1], stand.at("spine_03", 0, 0.10)[1]
    mantle = bell(stand, [(high, *stand.metres(0.13, 0.13), 0.0), (stand.at("upperarm_l", 0, 0.045)[1], *stand.metres(0.245, 0.165), 0.0), (low, *stand.metres(0.325, 0.215), 0.01)], HOOD, bones=("spine_03",), follow=None, melt=0.02)
    return Sculpted([*set_on(stand, [cowl]), mantle], [Mark(set_on(stand, [dark])[0], (HOOD,))])
