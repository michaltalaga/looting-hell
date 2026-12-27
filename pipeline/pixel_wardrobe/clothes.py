"""Clothes that are clear from near: they part at the waist, fall in folds, are pushed together on the arms and torn at the hem."""
from dataclasses import replace

import numpy as np
from bare import TRUNK, along, forearms, neck, trunk, wound
from by_hand import Folds, anywhere, hollow, line, patches, ringed, tinted, torn
from draped import Limit, Ring, ahead_of, bell, hanging, stripe, within
from draped import torn as holed
from forms import Form, ball, both, facing, hoop, limb, slab, unit
from noise import blotches
from paint import rise
from paints import BLOOD, BONE, BRASS, CLOAK, CLOTH, FEATHER, FILTH, HIDE, INSIDE, IRON, LEATHER, LEGWEAR, RUSTED, SCARF, SKIN, STRAP, TIMBER, WRAPS
from stand import Mark, Sculpted, Stand
from weights import HANGS_FROM

APRON, DRESS, SKIRT, BREASTPLATE = "apron", "dress", "skirt", "breastplate"
"""Pieces that others lie over or under."""
APRON_THICK = 0.021
"""How far an apron lies off what is under it, in metres."""
FRONT, BACK = (0, 0, 1), (0, 0, -1)
LINING = FRONT
"""A cloak's lining looks ahead, at the back of whoever wears it."""
RENTS = 11
"""How many tongues the hem of a skirt is torn into."""
MUD = 0.075
"""How high mud reaches up a long hem, in metres, more here and less there."""


def sleeves(stand: Stand) -> list[Form]:
    """Sleeves pushed up over the elbows, in rings, each rolled at its end."""
    shoulder, elbow = stand.at("upperarm_l", 0.0, -0.01), stand.between("upperarm_l", "lowerarm_l", 0.95)
    fat = 0.014 * stand.stout + (0.0 if stand.woman else 0.008)
    way = [stand.at("clavicle_l", 0.09, -0.04, -0.01), shoulder, stand.between("upperarm_l", "lowerarm_l", 0.55), elbow]
    sleeve = limb(way, stand.metres(0.078 + fat, 0.094 + fat, 0.090 + fat, 0.080 + fat), ("clavicle_l", "upperarm_l"), CLOTH, melt=0.04)
    roll = ball(stand.between("upperarm_l", "lowerarm_l", 0.97), stand.metres(0.092 + fat, 0.036, 0.092 + fat), "upperarm_l", CLOTH, turn=along(stand, "upperarm_l"))
    return both(ringed(sleeve, stand.between("upperarm_l", "lowerarm_l", 0.35), elbow, 1.6, 0.010 * stand.size), roll)


def neckline(stand: Stand) -> list[Mark]:
    """Where a garment is cut out at the throat, with a hem round it and the collarbones showing."""
    cut = ball(stand.at("neck_01", 0, -0.070, 0.090), stand.metres(0.082, 0.072, 0.105), "spine_03", INSIDE if stand.fleshless else SKIN)
    hem = cut.but(distance=lambda points: cut.distance(points) - 0.013 * stand.size)
    bones = [Mark(form, (SKIN,), FRONT, tone=-1) for form in both(limb([stand.at("neck_01", 0.012, -0.060, 0.09), stand.at("neck_01", 0.070, -0.040, 0.07)], [(0.05, 0.005), (0.05, 0.004)], "spine_03", INSIDE, wide=(0, 0, 1)))]
    # The chin's own shadow falls there, so the skin is painted lighter for it.
    return [Mark(hem, (CLOTH,), FRONT, tone=-2), Mark(cut, (CLOTH,), FRONT), Mark(cut, (SKIN,), FRONT, tone=1), *bones]


def dressed(stand: Stand, skirt: Sculpted) -> Sculpted:
    """The top that a tunic and a dress share, over the skirt of one of them."""
    arms = forearms(stand)
    under_bust = [Mark(form, (CLOTH,), FRONT, tone=-1) for form in both(limb([stand.at("spine_03", 0.030, -0.030, 0.13), stand.at("spine_03", 0.090, -0.040, 0.13), stand.at("spine_03", 0.140, -0.005, 0.10)], [(0.09, 0.008)] * 3, "spine_03", INSIDE, wide=(0, 0, 1)))]
    pulled = [mark for x, low in ((0.045, -0.02), (0.095, 0.00)) for mark in (Mark(form, (CLOTH,), FRONT, tone=-1) for form in both(limb([stand.at("spine_02", x, 0.07, 0.14), stand.at("spine_01", 0.75 * x, low, 0.14)], [(0.10, 0.0045), (0.10, 0.0075)], TRUNK, INSIDE, wide=(0, 0, 1))))]
    return Sculpted([*trunk(stand, CLOTH), *skirt.forms, *sleeves(stand), *neck(stand), *arms.forms], [*skirt.marks, *(under_bust if stand.woman else []), *pulled, *neckline(stand), *arms.marks])


def skirt_rings(stand: Stand) -> list[Ring]:
    """A long skirt from the waist to the ankles, as `bell` takes it: in at a woman's waist, straighter down a man."""
    fat, waist, hips = stand.stout, *((0.138, 0.182) if stand.woman else (0.158, 0.176))
    return [
        (stand.at("spine_01", 0, 0.045)[1], *stand.metres(waist + 0.112 * fat, 0.112 + 0.118 * fat), 0.010 + 0.035 * fat),
        (stand.at("pelvis", 0, 0.010)[1], *stand.metres(hips + 0.080 * fat, 0.150 + 0.090 * fat), 0.006 + 0.020 * fat),
        (stand.at("pelvis", 0, -0.110)[1], *stand.metres(0.215 + 0.062 * fat, 0.185 + 0.075 * fat), 0.004),
        (stand.at("calf_l")[1], *stand.metres(0.268 + 0.050 * fat, 0.250 + 0.060 * fat), 0.0),
        (stand.at("foot_l", 0, 0.050)[1], *stand.metres(0.330 + 0.050 * fat, 0.322 + 0.060 * fat), 0.0),
    ]


def skirt_folds(stand: Stand) -> Folds:
    return Folds(13, 0.026 * stand.size, stand.at("pelvis", 0, 0.02)[1], stand.at("calf_l", 0, -0.20)[1], seed=0.8)


def long_skirt(stand: Stand, rings: list[Ring], paint: str) -> Sculpted:
    """A heavy skirt in folds, its hem torn and black with mud, the legs to be seen through its rents."""
    folds, hem = skirt_folds(stand), min(high for high, *_ in rings)
    outside, room = hollow(stand, rings, 0.040 * stand.size, stand.at("calf_l", 0, -0.10)[1])
    cloth = within(folds.on(bell(stand, rings, paint, melt=0.03)), torn(hem, 0.20 * stand.size, RENTS, seed=2), outside)
    mud = anywhere(lambda points: points[:, 1] - hem - stand.size * (MUD * 0.6 + 2.2 * MUD * blotches(points * (1, 0.35, 1), 0.10, 6)), FILTH)
    within_it = Mark(room.but(distance=lambda points: room.distance(points) - 0.006), (paint, FILTH))
    return Sculpted([cloth], [*folds.marks(paint), Mark(mud, (paint,)), *folds.marks(FILTH)[:1], within_it])


def dress(stand: Stand) -> Sculpted:
    """A heavy dress to the ankles."""
    return dressed(stand, long_skirt(stand, skirt_rings(stand), CLOTH))


def skirt(stand: Stand) -> Sculpted:
    """A heavy skirt to the ankles, coming out from under a tunic's hem."""
    waist, hips, *rest = skirt_rings(stand)
    return long_skirt(stand, [*wider(stand, [waist, hips], -0.020), *wider(stand, rest, -0.004)], LEGWEAR)


def tunic(stand: Stand) -> Sculpted:
    """A loose tunic, belted over the hips, its short skirt torn into flaps."""
    rings = tunic_rings(stand)
    folds, hem = tunic_folds(stand), rings[-1][0]
    cloth = within(folds.on(bell(stand, rings, CLOTH, melt=0.03)), torn(hem, 0.11 * stand.size, 9, seed=7))
    return dressed(stand, Sculpted([cloth], folds.marks(CLOTH)))


def tunic_rings(stand: Stand) -> list[Ring]:
    waist, hips, thighs, *_ = skirt_rings(stand)
    low = 0.05 if stand.worn & {SKIRT} else 0.03
    return [waist, *wider(stand, [hips, thighs], low * 0.6), (stand.at("thigh_l", 0, -0.215)[1], thighs[1] + low * stand.size, thighs[2] + low * stand.size, 0.0)]


def tunic_folds(stand: Stand) -> Folds:
    return Folds(11, 0.020 * stand.size, stand.at("pelvis", 0, 0.03)[1], stand.at("thigh_l", 0, -0.17)[1], seed=2.1)


def trousers(stand: Stand) -> Sculpted:
    """Thick trousers pushed together in rings above the boots, one knee patched."""
    hip, shin, fat = stand.at("thigh_l", 0.0, 0.03, 0), stand.between("calf_l", "foot_l", 0.52), 0.014 * stand.stout
    leg = limb([hip, stand.between("thigh_l", "calf_l", 0.5, 0.005), stand.at("calf_l"), shin], stand.metres(0.104 + fat, 0.096 + fat, 0.082, 0.078), ("thigh_l", "calf_l"), LEGWEAR, melt=0.03)
    seat = ball(stand.at("pelvis", 0, 0.0, 0), stand.metres(0.172 + 4 * fat, 0.12, 0.128 + 4 * fat), "pelvis", LEGWEAR)
    patch = slab(stand.at("calf_l", 0.0, 0.03, 0.10), stand.metres(0.046, 0.050, 0.080), "calf_l", HIDE, rounding=0.012)
    sewn = patch.but(distance=lambda points: np.abs(patch.distance(points)) - 0.004)
    return Sculpted([seat, *both(ringed(leg, stand.between("thigh_l", "calf_l", 0.55), shin, 4.6, 0.011 * stand.size))], [Mark(patch, (LEGWEAR,), FRONT), Mark(sewn, (LEGWEAR, HIDE), FRONT, tone=-2)])


def arm_wraps(stand: Stand) -> Sculpted:
    """Rags wound round the forearms, turn over turn, soaked red at the wrists of whoever butchers."""
    fat = 0.010 * stand.stout
    wrap = limb([stand.between("lowerarm_l", "hand_l", 0.20), stand.between("lowerarm_l", "hand_l", 0.55), stand.between("lowerarm_l", "hand_l", 0.93)], stand.metres(0.068 + fat, 0.069 + fat, 0.053 + fat), "lowerarm_l", WRAPS)
    turns = [Mark(form, (WRAPS,), tone=-2) for share, tilt in ((0.34, 0.45), (0.48, 0.40), (0.62, 0.45), (0.76, 0.35)) for form in both(wound(stand, share, tilt, "lowerarm_l", "hand_l"))]
    soaked = [ball(stand.at("hand_l", 0.02, 0.02, 0.0), stand.metres(0.085, 0.075, 0.085), "hand_l", BLOOD), ball(stand.at("hand_r", 0.02, 0.03, -0.02), stand.metres(0.110, 0.080, 0.100), "hand_r", BLOOD)]
    return Sculpted(both(wrap), [*(mark for form in soaked if APRON in stand.worn for mark in (Mark(form, (WRAPS,)), Mark(form, (BLOOD,), tone=-2))), *(replace(mark, on=(WRAPS, BLOOD)) for mark in turns)])


def apron(stand: Stand) -> Sculpted:
    """A butcher's leather apron, tied at the waist and falling in the folds of what is under it, stiff with old blood."""
    size, fat = stand.size, stand.stout
    over = [wider(stand, skirt_rings(stand), APRON_THICK) if stand.worn & {DRESS, SKIRT} else wider(stand, bare_rings(stand), APRON_THICK)][0]
    hem, front = stand.between("calf_l", "foot_l", 0.30)[1], ahead_of(stand.at("spine_01", 0, 0, 0.02), (0, 0, 1))
    folds = replace(skirt_folds(stand), count=9 if APRON in stand.worn and not stand.worn & {DRESS, SKIRT} else 13)
    fall = within(folds.on(bell(stand, over, LEATHER)), front, narrower(stand, 0.170 + 0.075 * fat), torn(hem, 0.060 * size, 15, seed=9))
    bib = [within(form, front, narrower(stand, 0.112 + 0.02 * fat), ahead_of(stand.at("spine_03", 0, 0.175), (0, -1, 0))) for form in trunk(stand, LEATHER, APRON_THICK)]
    tie = hoop(stand.at("spine_01", 0, 0.020, 0.012 + 0.045 * fat), (0, 1, 0), stand.metres(0.166 + 0.116 * fat, 0.140 + 0.122 * fat), 0.022 * size, 0.030 * size, ("pelvis", "spine_01"), STRAP)
    inside = slab(stand.at("pelvis", 0, -0.3, 0.02), stand.metres(0.4, 0.5, 0.03), "pelvis", INSIDE)
    grime = patches(0.110, 0.40, 13, INSIDE, (LEATHER,), tone=-1)
    marks = [grime, *(Mark(form, (LEATHER,), FRONT) for form in blood(stand)), patches(0.050, 0.42, 21, INSIDE, (BLOOD,), tone=-2), *folds.marks(LEATHER, BLOOD), Mark(inside, (LEATHER, BLOOD, FILTH), BACK), *straps(stand)]
    return Sculpted([*bib, fall, *([] if "belt" in stand.worn else [tie])], marks)


def straps(stand: Stand) -> list[Mark]:
    """Leather straps that hold the apron's bib: up over the shoulders and crossed on the back."""
    strap = lambda start, end, way: Mark(stripe(start, end, 0.030 * stand.size, "spine_03", HIDE), (CLOTH,), way)
    over = lambda side: stand.at("spine_03", 0.115 * side, 0.30)
    crossed = [strap(over(side), stand.at("spine_01", -0.15 * side, 0.02), BACK) for side in (-1, 1)]
    return crossed + ([] if BREASTPLATE in stand.worn else [strap(over(side), stand.at("spine_03", 0.098 * side, 0.165), FRONT) for side in (-1, 1)])


def bare_rings(stand: Stand) -> list[Ring]:
    """The way an apron falls that hangs over no skirt."""
    waist, hips, thighs, *_ = skirt_rings(stand)
    return [waist, *wider(stand, [hips, thighs], 0.03), (stand.at("foot_l", 0, 0.10)[1], thighs[1] + 0.05 * stand.size, thighs[2] + 0.07 * stand.size, 0.02)]


def blood(stand: Stand) -> list[Form]:
    """Where hands are wiped, and where it ran down from there, with drops beside it."""
    spot = lambda x, y, wide, high: ball(stand.at("pelvis", x, y, 0.25), stand.metres(wide, high, 0.3), "pelvis", BLOOD)
    run = lambda x, low, wide: [stripe(stand.at("pelvis", x, 0.02), stand.at("pelvis", 1.15 * x, low), wide * stand.size, "pelvis", BLOOD), spot(1.15 * x, low, 0.62 * wide, 0.030)]
    wiped = [spot(-0.02, 0.015, 0.105, 0.060), spot(0.045, -0.050, 0.060, 0.055), spot(-0.070, -0.055, 0.045, 0.065)]
    drops = [spot(x, y, r, 1.25 * r) for x, y, r in ((-0.130, -0.10, 0.012), (0.125, -0.16, 0.014), (0.105, -0.05, 0.010), (-0.115, -0.33, 0.013), (0.030, -0.47, 0.013), (0.130, -0.30, 0.010))]
    breast = [ball(stand.at("spine_03", x, y, 0.2), stand.metres(r, 1.3 * r, 0.2), "spine_03", BLOOD) for x, y, r in ((0.060, 0.080, 0.030), (0.075, 0.030, 0.016), (0.030, 0.050, 0.011), (-0.070, 0.110, 0.012))]
    return [*wiped, *run(-0.080, -0.27, 0.030), *run(-0.036, -0.42, 0.036), *run(0.010, -0.19, 0.026), *run(0.052, -0.36, 0.032), *run(0.088, -0.14, 0.022), *drops, *breast]


def belt(stand: Stand) -> Sculpted:
    """A belt with a brass buckle, a pouch, a small skull and a ring of keys hanging from it in front, clear of the hands."""
    high = stand.at("spine_01", 0, -0.020)[1]

    def at(turn: float, low: float, off: float = 0.0) -> np.ndarray:
        """A place this many degrees round from the front, this far under the belt and off what is worn there."""
        wide, deep, ahead = girth(stand, high - low * stand.size)
        side, front = np.sin(np.radians(turn)), np.cos(np.radians(turn))
        return np.array([(wide + off * stand.size) * side, high - low * stand.size, ahead + (deep + off * stand.size) * front])

    wide, deep, ahead = girth(stand, high)
    middle, radii = np.array([0, high, ahead]), ((wide / stand.size) + 0.006, (deep / stand.size) + 0.006)
    bones = ("pelvis", "spine_01")
    band = hoop(middle, (0, 1, 0), stand.metres(*radii), 0.030 * stand.size, 0.050 * stand.size, bones, STRAP)
    buckle = slab(at(0, 0, 0.018), stand.metres(0.036, 0.034, 0.016), bones, BRASS, rounding=0.006)
    hole = Mark(slab(at(0, 0, 0.02), stand.metres(0.018, 0.016, 0.05), bones, STRAP, rounding=0.003), (BRASS,))
    pouch, flap = ball(at(31, 0.080, 0.016), stand.metres(0.050, 0.052, 0.034), "pelvis", HIDE), ball(at(31, 0.052, 0.026), stand.metres(0.052, 0.030, 0.034), "pelvis", HIDE)
    button = ball(at(31, 0.076, 0.062), stand.metres(0.009, 0.009, 0.009), "pelvis", BRASS)
    skull = [ball(at(-27, 0.078, 0.022), stand.metres(0.034, 0.036, 0.036), "pelvis", BONE), ball(at(-27, 0.112, 0.034), stand.metres(0.021, 0.018, 0.022), "pelvis", BONE, melt=0.01)]
    sockets = [Mark(ball(at(turn, 0.082, 0.055), stand.metres(0.0095, 0.0105, 0.022), "pelvis", INSIDE), (BONE,)) for turn in (-32, -22)]
    cord = limb([at(-27, 0.0, 0.016), at(-27, 0.055, 0.022)], stand.metres(0.007, 0.007), "pelvis", STRAP)
    ring = hoop(at(-46, 0.065, 0.012), (0.75, 0, -0.65), stand.metres(0.026, 0.026), 0.009 * stand.size, 0.010 * stand.size, "pelvis", IRON)
    keys = [limb([at(turn, 0.088, 0.014), at(turn, low, 0.018)], stand.metres(0.007, 0.010), "pelvis", IRON) for turn, low in ((-50, 0.150), (-43, 0.135))]
    return Sculpted([band, buckle, pouch, flap, button, cord, *skull, ring, *keys], [hole, *sockets, tinted(flap, 1, (HIDE,))])


def girth(stand: Stand, high: float) -> tuple[float, float, float]:
    """How wide and deep a figure is at a height from the waist down, over all it wears there, and how far ahead its middle lies."""
    rings = tunic_rings(stand) if "tunic" in stand.worn else skirt_rings(stand)
    off = stand.size * (APRON_THICK * (APRON in stand.worn) + 0.016 * ("jerkin" in stand.worn))
    levels = np.array(sorted(rings)).T
    wide, deep, ahead = (float(np.interp(high, levels[0], values)) for values in levels[1:])
    return wide + off, deep + off, ahead


def jerkin(stand: Stand) -> Sculpted:
    """A thick hide jerkin without sleeves, cut low, laced crosswise down the front, its short skirt slit into tabs."""
    off, size = 0.016, stand.size
    throat = ball(stand.at("neck_01", 0, -0.105, 0.110), stand.metres(0.092, 0.105, 0.150), "spine_03", CLOTH)
    body = [form for form in trunk(stand, HIDE, off)[:4]]
    arms_out = lambda points: np.abs(points[:, 0]) - size * (0.150 + 0.05 * stand.stout) - 0.5 * np.maximum(0, stand.at("spine_03", 0, 0.10)[1] - points[:, 1])
    top = [holed(within(form, ahead_of(stand.at("spine_03", 0, 0.250), (0, -1, 0)), arms_out), throat) for form in body]
    waist, hips, *rest = skirt_rings(stand)
    rings = [*wider(stand, [waist, hips], off), (stand.at("thigh_l", 0, -0.085)[1], rest[0][1] + 0.035 * size, rest[0][2] + 0.035 * size, 0.0)]
    tabs = Folds(9, 0.014 * size, stand.at("pelvis", 0, 0.02)[1], rings[-1][0], seed=0.4)
    skirt = within(tabs.on(bell(stand, rings, HIDE, melt=0.02)), torn(rings[-1][0], 0.030 * size, 18, seed=3))
    slits = Mark(anywhere(lambda points: np.maximum(np.cos(tabs.phase(points)) + 0.965, points[:, 1] - stand.at("pelvis", 0, -0.02)[1])), (HIDE,))
    front = lambda x, up: stand.at("spine_02", x, up, 0.2)
    gap = Mark(stripe(front(0, -0.10), front(0, 0.20), 0.013 * size, "spine_02", CLOTH), (HIDE,), FRONT, tone=-3)
    laces = [Mark(stripe(front(-0.026 * side, up), front(0.026 * side, up + 0.040), 0.0095 * size, "spine_02", BONE), (HIDE,), FRONT) for up in (-0.09, -0.03, 0.03, 0.09, 0.15) for side in (-1, 1)]
    hem = Mark(anywhere(lambda points: np.abs(throat.distance(points) - 0.014 * size) - 0.004), (HIDE,), FRONT, tone=-2)
    worn = patches(0.090, 0.42, 17, INSIDE, (HIDE,), tone=-1)
    seams = [Mark(form, (HIDE,), FRONT, tone=-2) for form in both(limb([stand.at("spine_03", 0.085, 0.12, 0.15), stand.at("spine_03", 0.095, 0.0, 0.16), stand.at("spine_01", 0.075, 0.0, 0.14)], [(0.09, 0.0042)] * 3, TRUNK, INSIDE, wide=(0, 0, 1)))]
    return Sculpted([*top, skirt], [worn, slits, *seams, hem, gap, *laces, *tabs.marks(HIDE)[2:]])


def scarf(stand: Stand) -> Sculpted:
    """A thick scarf wound twice round the neck, one end hanging down the breast, frayed."""
    fat, over = stand.stout, 0.03 * (BREASTPLATE in stand.worn)
    loops = [hoop(stand.at("neck_01", 0, up, ahead), (tilt, 1, 0.24), stand.metres(wide, wide * 0.97), 0.050 * stand.size, 0.050 * stand.size, ("neck_01", "spine_03"), SCARF, melt=0.004) for up, ahead, tilt, wide in ((-0.030, 0.004, 0.14, 0.104), (0.018, 0.000, -0.12, 0.090))]
    soft = [replace(loop, distance=lambda points, loop=loop: loop.distance(points) - 0.012 * stand.size) for loop in loops]
    way = [stand.at("spine_03", 0.050, 0.262, 0.108 + over), stand.at("spine_03", 0.074, 0.130, 0.164 + 0.05 * fat + over), stand.at("spine_03", 0.082, -0.060, 0.158 + 0.075 * fat + over)]
    end = limb(way, [stand.metres(0.034, 0.028), stand.metres(0.046, 0.022), stand.metres(0.056, 0.016)], "spine_03", SCARF)
    fringe = [ball(stand.at("spine_03", 0.082 + x, -0.130, 0.15 + 0.075 * fat + over), stand.metres(0.007, high, 0.06), "spine_03", SCARF) for x, high in ((-0.034, 0.052), (-0.010, 0.040), (0.016, 0.058), (0.040, 0.044))]
    creases = [line([stand.at("spine_03", 0.050 + x, 0.23, 0.13 + over), stand.at("spine_03", 0.078 + 1.4 * x, -0.08, 0.175 + 0.075 * fat + over)], 0.010 * stand.size, "spine_03", -1, (SCARF,)) for x in (-0.012, 0.014)]
    return Sculpted([*soft, holed(end, *fringe)], [tinted(soft[0], -1, (SCARF,)), *creases])


def cloak(stand: Stand) -> Sculpted:
    """A long cloak down the back to the ankles, in folds, its foot in rags, with a short cape over the shoulders, clasped at the throat."""
    rings = [
        (stand.at("upperarm_l", 0, 0.05)[1], *stand.metres(0.19, 0.16), -0.02),
        (stand.at("spine_03", 0, 0.05)[1], *stand.metres(0.245, 0.215), -0.02),
        (stand.at("pelvis")[1], *stand.metres(0.265, 0.240), -0.02),
        (stand.at("foot_l", 0, 0.08)[1], *stand.metres(0.340, 0.345), -0.02),
    ]
    follow, chest, waist = hanging(stand), stand.at("spine_03")[1], stand.at("pelvis", 0, 0.05)[1]

    def down_the_back(points: np.ndarray) -> np.ndarray:
        upper = rise(points[:, 1], waist, chest)[:, None]
        return np.c_[follow(points) * (1 - upper), upper]

    folds = Folds(14, 0.026 * stand.size, stand.at("spine_03", 0, 0.10)[1], stand.at("calf_l")[1], seed=3.0)
    behind = within(folds.on(bell(stand, rings, CLOAK, bones=(*HANGS_FROM, "spine_03"), follow=down_the_back)), ahead_of(stand.at("pelvis", 0, 0, -0.075), (0, 0, -1)), torn(rings[-1][0], 0.26 * stand.size, 13, seed=11))
    lining = slab(stand.at("pelvis", 0, 0, -0.05), stand.metres(0.6, 1.2, 0.06), "pelvis", INSIDE)
    # A hood brings a mantle of its own.
    over = Sculpted([]) if "hood" in stand.worn else cape(stand)
    return Sculpted([behind, *over.forms], [*folds.marks(CLOAK), Mark(lining, (CLOAK,), LINING), *over.marks])


def cape(stand: Stand) -> Sculpted:
    """What of a cloak lies over the shoulders: open down the breast, held together under the throat by a chain between two brass pins."""
    size, fat = stand.size, 0.03 * stand.stout
    high, low = stand.at("neck_01", 0, -0.012)[1], stand.at("spine_03", 0, 0.050)[1]
    folds = Folds(9, 0.012 * size, high, low, seed=0.6)
    cloth = bell(stand, [(high, *stand.metres(0.098, 0.102), -0.012), (stand.at("upperarm_l", 0, 0.055)[1], *stand.metres(0.215, 0.146), -0.004), (stand.at("upperarm_l", 0, -0.045)[1], *stand.metres(0.292, 0.178 + fat), 0.0), (low, *stand.metres(0.304, 0.190 + fat), 0.0)], CLOAK, bones=("spine_03",), follow=None)

    def opening(points: np.ndarray) -> np.ndarray:
        """More than 0 between the two edges, which part on their way down."""
        half = size * (0.066 + 0.030 * np.sin(23 * points[:, 1])) + 0.42 * (high - points[:, 1])
        return np.where(points[:, 2] > 0, 0.8 * (half - np.abs(points[:, 0])), -1.0)

    pins = both(ball(stand.at("neck_01", 0.086, -0.062, 0.104 + fat), stand.metres(0.017, 0.017, 0.012), "spine_03", BRASS))
    chain = limb([stand.at("neck_01", x, -0.062 + drop, 0.106 + ahead + fat) for x, drop, ahead in ((-0.086, 0.0, 0.0), (0.0, -0.030, 0.020), (0.086, 0.0, 0.0))], stand.metres(0.0075, 0.0075, 0.0075), "spine_03", BRASS)
    return Sculpted([within(folds.on(cloth), opening, torn(low, 0.075 * size, 11, seed=8)), *pins, chain], folds.marks(CLOAK))


def narrower(stand: Stand, half: float) -> Limit:
    """A limit: only what lies this near the figure's middle, to both sides."""
    return lambda points: abs(points[:, 0]) - stand.size * half


def wider(stand: Stand, rings: list[Ring], off: float) -> list[Ring]:
    """Rings for cloth that lies this far off that of these."""
    return [(high, wide + off * stand.size, deep + off * stand.size, ahead) for high, wide, deep, ahead in rings]


def quiver(stand: Stand) -> Sculpted:
    """A quiver of hide across the back, rimmed with iron and bound with straps, pale feathers over the right shoulder, slung on a strap
    with a buckle."""
    fat, size = stand.stout, stand.size
    foot, mouth = stand.at("spine_01", 0.10, -0.02, -0.215 - 0.07 * fat), stand.at("spine_03", -0.125, 0.235, -0.205 - 0.03 * fat)
    way = unit(mouth - foot)
    turn, down = facing(way), lambda share: mouth + share * (foot - mouth)
    case = limb([foot, down(0.5), mouth], stand.metres(0.044, 0.053, 0.061), "spine_03", LEATHER)
    rim = hoop(mouth, way, stand.metres(0.062, 0.062), 0.010 * size, 0.024 * size, "spine_03", RUSTED)
    bands = [hoop(down(share), way, stand.metres(wide, wide), 0.009 * size, 0.022 * size, "spine_03", STRAP) for share, wide in ((0.40, 0.055), (0.88, 0.046))]
    hole = ball(mouth + 0.010 * size * way, stand.metres(0.052, 0.020, 0.052), "spine_03", INSIDE, turn=turn)
    arrows = []
    for x, z, far in ((-0.030, 0.006, 0.150), (0.028, 0.020, 0.168), (0.008, -0.030, 0.132)):
        root, end = (mouth + turn @ np.array([spread * x, up, spread * z]) * size for spread, up in ((1.0, 0.0), (1.5, far)))
        vanes = [slab(root + 0.62 * (end - root), stand.metres(*half), "spine_03", FEATHER, turn=turn, rounding=0.003) for half in ((0.027, 0.056, 0.0075), (0.0075, 0.056, 0.027))]
        arrows += [limb([root, end], stand.metres(0.0085, 0.0085), "spine_03", TIMBER), *vanes]
    dipped = Mark(slab(mouth + 0.092 * size * way, stand.metres(0.2, 0.013, 0.2), "spine_03", BLOOD, turn=turn), (FEATHER,))
    girth = stripe(stand.at("spine_03", -0.13, 0.26), stand.at("spine_01", 0.19, 0.0), 0.05 * size, "spine_03", STRAP)
    seam = line([down(0.05) - (0, 0, 0.08 * size), down(0.95) - (0, 0, 0.07 * size)], 0.006 * size, "spine_03", -2, (LEATHER,))
    return Sculpted([case, rim, *bands, hole, *arrows], [patches(0.045, 0.40, 19, INSIDE, (LEATHER,), tone=-1), seam, dipped, Mark(girth, (CLOTH, HIDE, IRON))])
