"""The paint of bare skin: pale so that any colour can be laid over it, dirty, thin over the bones."""
import numpy as np

from body import TOES, foot_plan
from build import Build
from noise import blotches, cloudy, strands
from paint import Coat, Paint, Spots, from_lines, mix, rgb, rise

PALE, FLUSH, VEIN, BRUISE = rgb("#f3e9e0"), rgb("#e2a494"), rgb("#a9b3ad"), rgb("#a08a98")
GRIME, MUD, NAIL = rgb("#6f5a48"), rgb("#4b392c"), rgb("#b39a78")


def flesh(at: np.ndarray) -> np.ndarray:
    """The skin's own colour, before any dirt: blotched, and mottled like a body that is always cold."""
    colour = mix(PALE, FLUSH, 0.42 * rise(cloudy(at, 0.060, 3), 0.42, 0.80))
    webbed = rise(np.abs(cloudy(at, 0.045, 11) - 0.5), 0.035, 0.0)
    colour = mix(colour, VEIN, 0.30 * webbed)
    colour = mix(colour, BRUISE, 0.40 * rise(cloudy(at, 0.120, 19), 0.66, 0.80))
    return colour * (0.90 + 0.16 * cloudy(at, 0.012, 5))[:, None]


def dirtied(colour: np.ndarray, at: np.ndarray, much: np.ndarray | float) -> np.ndarray:
    """Soot and dirt in smears; `much` from 0 to 1."""
    smears = 0.62 * cloudy(at * (1, 1, 0.55), 0.110, 23) + 0.38 * cloudy(at * (1, 1, 0.35), 0.022, 27)
    share = rise(smears + 0.50 * (np.asarray(much) - 0.5), 0.36, 0.80)
    return mix(colour, GRIME, 0.80 * share)


def body_skin(build: Build) -> Paint:
    shoulder, elbow, wrist = (build.at(bone) for bone in ("upperarm_l", "lowerarm_l", "hand_l"))
    knee, ankle = build.at("calf_l"), build.at("foot_l")
    waist, chest = build.at("spine_02")[2], build.between("spine_03", "neck_01", 0.42)[2]
    tips = np.array([build.tip(f"{finger}_03_l") for finger in ("thumb", "index", "middle", "ring", "pinky")])
    sharp = 1.0 if build.man else 0.85
    plan = foot_plan(build)
    plan_axes = np.stack([plan.side, plan.ahead, np.array((0, 0, 1.0))], -1)
    nails = [(plan.toe(across, length, 0.98, 2.05 * size * plan.thick), size / 0.0094 * plan.thick) for across, size, length in TOES]
    gaps = [[tuple(plan.toe((one[0] + other[0]) / 2, min(one[2], other[2]), share, high)) for share, high in ((0.05, 0.034), (0.6, 0.030), (1.1, 0.016))] for one, other in zip(TOES, TOES[1:])]

    def paint(spots: Spots) -> Coat:
        at = spots.at
        left = at * np.where(at[:, :1] < 0, (-1, 1, 1), 1)
        x, y, z = left.T

        def near(place: np.ndarray, size: float) -> np.ndarray:
            return rise(np.linalg.norm(left - place, axis=-1), size, size * 0.3)

        colour = flesh(at)
        red = np.maximum.reduce([near(knee + (0, -0.03, 0), 0.075), near(elbow, 0.060), near(shoulder, 0.060) * 0.6, near(np.mean(tips, 0), 0.085)])
        colour = mix(colour, FLUSH, 0.50 * red)
        hand = rise((left - wrist) @ (tips[2] - wrist) / np.linalg.norm(tips[2] - wrist), -0.02, 0.10) * (np.linalg.norm(left - wrist, axis=-1) < 0.30)
        foot = rise(z, ankle[2] + 0.16, 0.0)
        colour = dirtied(colour, at, np.clip(0.38 + 0.5 * hand + 0.55 * foot + 0.3 * near(knee, 0.09) + 0.25 * near(elbow, 0.07), 0, 1.3))
        colour = mix(colour, MUD, 0.80 * rise(z + 0.10 * (cloudy(at, 0.03, 8) - 0.5), ankle[2] + 0.030, 0.0))
        by_toes = left[:, 1] < plan.root[1] + 0.02
        between = rise(from_lines(left, gaps, (1, 1, 1)), 0.0060, 0.0020) * by_toes * (z < ankle[2])
        colour = mix(colour, MUD * 0.45, 0.85 * between)
        toenail = np.max([rise(np.linalg.norm((left - at_nail) @ plan_axes / (0.0052, 0.0062, 0.0050) / large, axis=-1), 1.05, 0.90) for at_nail, large in nails], 0)
        colour = mix(colour, mix(NAIL, MUD, 0.5 * cloudy(at, 0.008, 9)), 0.85 * toenail)
        nail = np.max([rise(np.linalg.norm(left - tip, axis=-1), 0.011, 0.006) for tip in tips], 0)
        colour = mix(colour, MUD * 0.7, 0.75 * nail)
        # Ribs, the spine's hollow and cords under thin skin: seen by light alone.
        side = rise(np.abs(x), 0.030, 0.075) * rise(np.abs(x), 0.16, 0.13)
        ribbed = rise(z, waist - 0.02, waist + 0.03) * rise(z, chest + 0.075, chest + 0.01) * side
        ribs = np.sin((z + 0.42 * np.abs(y) * np.sign(-y) + 0.10 * x) * 2 * np.pi / (0.030 * build.tall))
        spine = rise(np.abs(x), 0.016, 0.0) * (y > -0.02) * rise(z, waist - 0.10, waist)
        cords = strands(at, spots.grain, 0.012, 0.10, 31)
        relief = sharp * (0.0017 * ribbed * ribs - 0.0040 * spine + 0.0011 * cords) + 0.0003 * blotches(at, 0.004)
        colour = colour * (1 - 0.10 * ribbed * (ribs < 0))[:, None]
        return Coat(colour, 0.62 + 0.15 * foot, 0, relief)

    return paint
