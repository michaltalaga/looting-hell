"""Iron that is clear from near: plates with a rolled rim and rivets, dented, scratched and eaten by rust."""
from by_hand import anywhere, line, patches
from clear_body import trunk
from draped import within
from forms import ball, facing, limb, slab, unit
from paints import INSIDE, IRON, RUST, RUSTED, SPIKE
from stand import Mark, Sculpted, Stand

import numpy as np


def breastplate(stand: Stand) -> Sculpted:
    """An iron plate over the breast and the back."""
    size, fat = stand.size, stand.stout
    top, foot = stand.at("spine_03", 0, 0.205), stand.at("spine_02", 0, 0.000)
    neck, arm = ball(stand.at("neck_01", 0, -0.045, 0.10), stand.metres(0.105, 0.085, 0.16), "spine_03", IRON), size * (0.150 + 0.045 * fat)
    out = lambda points: np.maximum.reduce([foot[1] - points[:, 1], points[:, 1] - top[1], -neck.distance(points), np.abs(points[:, 0]) - arm - 0.55 * np.maximum(0, stand.at("spine_03", 0, 0.08)[1] - points[:, 1])])
    plates = [within(form, out).but(bones=("spine_03",)) for form in trunk(stand, IRON, 0.030)]
    rim = Mark(anywhere(lambda points: -0.018 * size - out(points)), (IRON,), tone=1)
    edge = Mark(anywhere(lambda points: np.abs(out(points) + 0.021 * size) - 0.0035), (IRON,), tone=-2)
    rivets = [Mark(ball(stand.at("spine_03", x, y, 0.18), stand.metres(0.0085, 0.0085, 0.12), "spine_03", INSIDE), (IRON,), (0, 0, 1), tone=2) for x, y in ((-0.12, 0.14), (0.12, 0.14), (-0.145, 0.03), (0.145, 0.03), (-0.09, -0.075), (0.0, -0.080), (0.09, -0.075))]
    rust = [patches(0.075, 0.44, 23, RUSTED, (IRON,)), patches(0.045, 0.40, 29, RUST, (RUSTED,))]
    scratches = [line([stand.at("spine_03", *start, 0.17), stand.at("spine_03", *end, 0.17)], 0.0075, "spine_03", 2, (IRON, RUSTED)) for start, end in (((-0.10, 0.10), (-0.03, 0.04)), ((0.05, 0.12), (0.09, 0.02)))]
    return Sculpted(plates, [*rust, rim, edge, *rivets, *scratches])


def shoulder_plate(stand: Stand, spiked: bool = False) -> Sculpted:
    """One great iron plate on the left shoulder, of four lames one over the other, riveted."""
    out, bones = unit((0.62, 0.78, 0)), ("clavicle_l", "upperarm_l")
    turn = facing(out)[:, [2, 1, 0]]
    lames = [ball(stand.at("upperarm_l", x, y), stand.metres(wide, 0.062, deep), bones, IRON, turn=turn) for x, y, wide, deep in ((0.112, -0.090, 0.108, 0.128), (0.088, -0.042, 0.122, 0.142), (0.060, 0.008, 0.134, 0.152), (0.018, 0.052, 0.142, 0.158))]
    seams = [Mark(slab(stand.at("upperarm_l", x, y), stand.metres(0.4, 0.0085, 0.4), bones, INSIDE, turn=facing(out)), (IRON, RUSTED, RUST), tone=-3) for x, y in ((0.118, -0.040), (0.092, 0.012), (0.056, 0.062))]
    rust = [patches(0.070, 0.50, 31, RUSTED, (IRON,)), patches(0.045, 0.42, 37, RUST, (RUSTED,))]
    rivets = [ball(stand.at("upperarm_l", 0.075 + 0.02 * side, 0.075, 0.075 * side), 0.011 * stand.size, bones, IRON) for side in (-1, 0, 1)]
    spikes = [limb([stand.at("upperarm_l", 0.05, 0.10, z), stand.at("upperarm_l", 0.10, 0.23, 1.4 * z)], stand.metres(0.028, 0.006), bones, SPIKE) for z in (-0.06, 0.06)]
    return Sculpted([*lames, *rivets, *(spikes if spiked else [])], [*rust, *seams])
