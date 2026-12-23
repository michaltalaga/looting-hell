"""Iron for pixel art: great dented plates, with rust where they end."""
from clothes import trunk
from draped import ahead_of, within
from forms import ball, facing, limb, slab, unit
from paints import IRON, RUST, SPIKE, STRAP
from stand import Mark, Sculpted, Stand


def breastplate(stand: Stand) -> Sculpted:
    """A dented iron plate over the chest and the back, red with rust at its edges."""
    chest = within(trunk(stand, IRON, 0.032)[0], ahead_of(stand.at("spine_03", 0, 0.245), (0, -1, 0)), ahead_of(stand.at("spine_02", 0, -0.005), (0, 1, 0)))
    ridge = limb([stand.at("spine_03", 0, 0.22, 0.14), stand.at("spine_03", 0, 0.05, 0.185 + 0.04 * stand.stout)], stand.metres(0.02, 0.045), "spine_03", IRON, melt=0.05)
    edge = slab(stand.at("spine_02", 0, 0.0), stand.metres(0.5, 0.035, 0.5), "spine_03", RUST)
    rust = ball(stand.at("spine_03", -0.12, 0.17, 0.12), stand.metres(0.07, 0.05, 0.1), "spine_03", RUST)
    return Sculpted([chest.but(bones=("spine_03",)), ridge], [Mark(edge, (IRON,)), Mark(rust, (IRON,))])


def shoulder_plate(stand: Stand) -> Sculpted:
    """One great iron plate on the left shoulder, of three rusty lames one over the other, with spikes."""
    out = unit((0.62, 0.78, 0))
    bones = ("clavicle_l", "upperarm_l")
    lames = [ball(stand.at("upperarm_l", x, y), stand.metres(wide, 0.075, deep), bones, IRON, turn=facing(out)[:, [2, 1, 0]]) for x, y, wide, deep in ((0.085, -0.055, 0.125, 0.150), (0.060, 0.010, 0.140, 0.160), (0.015, 0.060, 0.150, 0.165))]
    spikes = [limb([stand.at("upperarm_l", 0.05, 0.11, z), stand.at("upperarm_l", 0.10, 0.25, 1.4 * z)], stand.metres(0.030, 0.008), bones, SPIKE) for z in (-0.06, 0.06)]
    seams = [slab(stand.at("upperarm_l", x, y), stand.metres(0.4, 0.016, 0.4), bones, paint, turn=facing(out)) for x, y, paint in ((0.085, 0.005, STRAP), (0.045, 0.065, STRAP), (0.105, -0.085, RUST))]
    return Sculpted([*lames, *spikes], [Mark(form, (IRON,)) for form in seams])
