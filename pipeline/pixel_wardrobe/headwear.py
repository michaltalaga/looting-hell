"""Hair, hats and hoods for pixel art, made along the head's own axes."""
import numpy as np
from draped import bell, within
from forms import ball, both, limb
from heads import HEAD, set_on
from paints import HAIR, HOOD, INSIDE, IRON, RUSTED, SPIKE
from stand import Mark, Sculpted, Stand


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
