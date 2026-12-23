"""Clothes, each made for whoever wears it: solid lumps of cloth or leather grown off the skin, trimmed and torn, of which only the outside is kept.

Thin sheets of clay tear when their mesh is drawn; an outside alone doesn't, and is drawn from both of its sides."""
from dataclasses import replace

import numpy as np

import grim
from body import foot_plan
from build import Build
from cloth import Reach, Skirt, Wearer, above, below, either, neck_opening, on_left, tatters
from figure import CLEARANCE, Piece
from forms import Clay, Form, ball, both, facing, hoop, limb, shaped, slab, trimmed, unit
from model import Made
from noise import cloudy
from paint import rise

CLOTH_STEP = 0.0050
DEEP = 0.004
"""How far inside the skin a garment's inner side is never seen, in metres."""
TOP_THICK = 0.0155
"""How far off the skin a dress's or a tunic's top reaches, wrinkles and all, in metres."""
OVER_CLOTHES = 0.012
"""How far off the clothes' clay an apron lies, in metres: their light mesh cuts across the folds, and so comes out a little further."""
OVER_ALL = 0.0185
"""How far off it a belt lies, over an apron too, in metres."""
TAIL_OVER = 0.0085
"""How far off it a jerkin's tail lies, in metres."""
CLOAK_OVER = 0.030
"""How far off it a cloak hangs, in metres."""
POUCH = 0.020
"""How much further it hangs from the belt down, over what the belt is hung with, in metres."""
SKULL_LOW = 0.100
"""How far under a belt a skull hangs from it, in metres: further down it would sink into the fold that a raised thigh makes in the clothes."""
UNDER_TAIL = 0.050
"""How far up under a tunic's shortest place trousers go on: further up a leg swinging back would push them through it."""
SEAT_THICK = 0.018
"""How far off the skin the widest cloth over the hips lies, in metres."""


def waist_of(build: Build) -> float:
    return float(build.at("spine_02")[2]) + 0.030


def long_skirt(build: Build) -> Skirt:
    """The one skirt that dresses, skirts, aprons and what hangs off belts are all cut to."""
    hem = 0.215 * build.tall
    return Skirt(build, waist_of(build) + 0.012, hem, 0.075, torn=0.150, floor=hem)


def under_skin(wearer: Wearer, deep: float = DEEP):
    return lambda points: wearer.skin.distance(points) < -deep


def creased(points: np.ndarray, size: float = 0.055, seed: int = 0) -> np.ndarray:
    """Wrinkles in cloth, 0 to 1, slanting."""
    warped = points @ np.array([[1, 0.3, 0], [0, 1, 0.3], [0.8, 0, 0.55]], np.float32)
    return cloudy(warped, size, 90 + seed, 2)


def tunic_tail(build: Build) -> Skirt:
    """A tunic below its waist, hanging over the skirt it may be worn with."""
    return replace(long_skirt(build), hem=float(build.at("thigh_l")[2]) - 0.20 * build.tall, torn=0.075, loose=0.007, seed=11, deep=0.030)


def off_clothes(wearer: Wearer, points: np.ndarray) -> np.ndarray:
    """How far off the clothes places are: off whichever dress, tunic or skirt reaches out the furthest there. What is worn over any of them is laid on this."""
    skin, waist = wearer.skin.distance(points), waist_of(wearer.build)
    bells = [np.subtract(*bell.radius(points)) for bell in (long_skirt(wearer.build), tunic_tail(wearer.build))]
    share = rise(points[:, 2], waist - 0.03, waist + 0.03)
    return np.minimum.reduce([*bells, skin - SEAT_THICK]) * (1 - share) + (skin - TOP_THICK) * share


def furthest_back(wearer: Wearer, wide: float, low: float, high: float) -> Reach:
    """How far back clothes reach at each place across and up: evened out from fold to fold, as something heavy hangs over them."""
    across, up, back = np.linspace(-wide, wide, 41), np.linspace(low, high, 61), np.linspace(0.42, 0.0, 85)
    places = np.stack(np.meshgrid(across, up, back, indexing="ij"), -1).reshape(-1, 3)[:, (0, 2, 1)].astype(np.float32)
    inside = (off_clothes(wearer, places) <= 0).reshape(len(across), len(up), len(back))
    reach = np.where(inside.any(-1), back[inside.argmax(-1)], 0.0)
    spread = np.pad(reach, 2, mode="edge")
    around = [np.roll(spread, (right, over), (0, 1))[2:-2, 2:-2] for right in (-2, -1, 0, 1, 2) for over in (-2, -1, 0, 1, 2)]
    even = np.pad(np.max(around, 0), 2, mode="edge")
    even = np.mean([np.roll(even, (right, over), (0, 1))[2:-2, 2:-2] for right in (-2, -1, 0, 1, 2) for over in (-2, -1, 0, 1, 2)], 0)

    def reach_at(points: np.ndarray) -> np.ndarray:
        x = np.clip((points[:, 0] + wide) / (across[1] - across[0]), 0, len(across) - 1.001)
        z = np.clip((points[:, 2] - low) / (up[1] - up[0]), 0, len(up) - 1.001)
        column, row = x.astype(int), z.astype(int)
        right, over = x - column, z - row
        lower = even[column, row] * (1 - right) + even[column + 1, row] * right
        upper = even[column, row + 1] * (1 - right) + even[column + 1, row + 1] * right
        return (lower * (1 - over) + upper * over).astype(np.float32)

    return reach_at


def sleeved(wearer: Wearer, paint: str, share: float, off: float, torn: float, neck: tuple[float, float], loose: float = 0.014) -> Form:
    """The top of a dress or shirt, down to a little under the waist."""
    build = wearer.build
    reach = build.tip("middle_03_l")[0]
    waist = waist_of(build)

    def folds(points: np.ndarray) -> np.ndarray:
        along, away = wearer.down_arm(points)
        sleeve = rise(along, 0.03, 0.16) * (away < 0.09)
        gathered = 0.5 + 0.5 * np.sin(along * 2 * np.pi / 0.041 + 3 * points[:, 1] / 0.05)
        return 0.0085 * creased(points) + sleeve * (loose * (0.55 + 0.45 * rise(along, 0.1, 0.35)) + 0.0045 * gathered)

    ends = either(neck_opening(wearer.build, *neck), wearer.arm_end(share, torn), below(waist - 0.012))
    return wearer.over(off, paint, (-reach, -0.24, waist - 0.02), (reach, 0.24, build.at("neck_01")[2] + 0.05), folds, ends)


def seat(wearer: Wearer, paint: str, off: float = 0.012) -> Form:
    """Cloth pushed out by the hips and backside under a skirt, so that they never come through it."""
    waist, hips = waist_of(wearer.build), wearer.build.at("thigh_l")[2]
    swing = long_skirt(wearer.build).swing
    form = wearer.over(off, paint, (-0.26, -0.24, hips - 0.14), (0.26, 0.26, waist), ends=either(above(waist), below(hips - 0.12), lambda points: np.abs(points[:, 0]) - 0.24), melt=0.030)
    return form.but(bones=("pelvis", "thigh_l", "calf_l", "thigh_r", "calf_r"), follow=swing)


def dress(wearer: Wearer) -> Made:
    """A long wool dress, ragged at the hem and sleeves."""
    build = wearer.build
    skirt = long_skirt(build)
    forms = [skirt.form("cloth"), seat(wearer, "cloth"), sleeved(wearer, "cloth", 1.42, 0.007, 0.10, (0.026, 0.050)).but(melt=0.012)]
    hem = skirt.hem
    paints = {**grim.PAINTS, "cloth": grim.cloth(1.6, mud_from=hem + 0.36, mud_to=hem + 0.02)}
    return Made([Piece(Clay(forms), "dyed", CLOTH_STEP, 1350, unseen=lambda points: under_skin(wearer)(points) | skirt.within(points), over=wearer.skin.distance)], paints, side=1024)


def skirt(wearer: Wearer) -> Made:
    """A long wool skirt, to go with a tunic."""
    build = wearer.build
    bell = long_skirt(build)
    paints = {**grim.PAINTS, "cloth": grim.cloth(1.6, mud_from=bell.hem + 0.36, mud_to=bell.hem + 0.02, seed=3)}
    return Made([Piece(Clay([bell.form("cloth"), seat(wearer, "cloth")]), "dyed", CLOTH_STEP, 900, unseen=lambda points: under_skin(wearer)(points) | bell.within(points))], paints, side=768)


def tunic(wearer: Wearer) -> Made:
    """A peasant's tunic down to the middle of the thighs, its sleeves torn off at the elbow."""
    build = wearer.build
    tail = tunic_tail(build)
    forms = [tail.form("cloth"), seat(wearer, "cloth", SEAT_THICK), sleeved(wearer, "cloth", 1.12, 0.007, 0.075, (0.030, 0.075)).but(melt=0.012)]
    paints = {**grim.PAINTS, "cloth": grim.cloth(1.3, mud_from=tail.hem + 0.10, mud_to=tail.hem - 0.10, seed=6)}
    return Made([Piece(Clay(forms), "dyed", CLOTH_STEP, 1150, unseen=lambda points: under_skin(wearer)(points) | tail.within(points), over=wearer.skin.distance)], paints, side=1024)


def trousers(wearer: Wearer) -> Made:
    """Baggy, patched trousers, tied under the knee."""
    build = wearer.build
    waist, knee, ankle = waist_of(build), build.at("calf_l")[2], build.at("foot_l")[2]
    end = ankle + 0.10

    def folds(points: np.ndarray) -> np.ndarray:
        z = points[:, 2]
        baggy = 0.016 * rise(z, knee - 0.02, knee + 0.05) * rise(z, build.at("thigh_l")[2] + 0.02, knee + 0.16)
        sagging = 0.010 * rise(z, knee - 0.12, knee - 0.03) * (0.5 + 0.5 * np.sin(z * 2 * np.pi / 0.036 + 2.5 * points[:, 1] / 0.05))
        return baggy + sagging + 0.0075 * creased(points, 0.050, 3)

    def ends(points: np.ndarray) -> np.ndarray:
        turn = np.arctan2(points[:, 0], points[:, 1]) + on_left(points)[:, 0] * 18
        return np.maximum.reduce([points[:, 2] - waist, end + 0.055 * tatters(turn * 2.2, 5) - points[:, 2], np.abs(points[:, 0]) - 0.30])

    cloth = wearer.over(0.008, "cloth", (-0.30, -0.26, end - 0.01), (0.30, 0.26, waist + 0.01), folds, lambda points: np.maximum(ends(points), off_hands(wearer, points)))
    cord = wearer.over(0.0185, "rope", (-0.30, -0.26, knee - 0.10), (0.30, 0.26, knee), None, lambda points: np.maximum(np.abs(points[:, 2] - (knee - 0.060) - 0.15 * points[:, 1]) - 0.0055, off_hands(wearer, points)))
    paints = {**grim.PAINTS, "cloth": grim.cloth(1.6, mud_from=knee + 0.12, mud_to=ankle + 0.04, seed=8)}
    tail = tunic_tail(build)
    seat_from = tail.hem + tail.torn + UNDER_TAIL
    return Made([Piece(Clay([cloth, cord]), "dyed", CLOTH_STEP, 800, unseen=lambda points: under_skin(wearer)(points) | (points[:, 2] > seat_from))], paints, side=768)


def off_hands(wearer: Wearer, points: np.ndarray) -> np.ndarray:
    """More than 0 on the arms and hands, which hang beside the hips."""
    along, away = wearer.down_arm(points)
    return np.where((along > wearer.lengths[0] * 0.5) & (away < 0.12), 0.05, -9.0)


def jerkin(wearer: Wearer) -> Made:
    """A sleeveless leather jerkin, laced up the front, its tail slit into tabs."""
    build = wearer.build
    waist, shoulder = waist_of(build), build.at("upperarm_l")
    tail = replace(long_skirt(build), hem=float(build.at("thigh_l")[2]) - 0.035, torn=0.030, loose=0.013, seed=5, deep=0.024)

    def folds(points: np.ndarray) -> np.ndarray:
        return 0.0045 * creased(points, 0.070, 5)

    def slit(points: np.ndarray) -> np.ndarray:
        """Open down the front, wider at the collar."""
        wide = 0.004 + 0.045 * rise(points[:, 2], waist + 0.17, build.at("neck_01")[2])
        return np.where(points[:, 1] < 0, wide - np.abs(points[:, 0]), -9.0)

    armhole = lambda points: np.where(np.abs(points[:, 0]) > shoulder[0] - 0.06, np.abs(points[:, 0]) - shoulder[0] - 0.006 - 0.25 * (points[:, 2] - shoulder[2]), -9.0)
    body = wearer.over(0.0185, "hide", (-0.24, -0.26, waist - 0.02), (0.24, 0.24, build.at("neck_01")[2] + 0.05), folds, either(neck_opening(wearer.build, 0.032, 0.055), armhole, below(waist - 0.012), slit))
    slits = np.linspace(-np.pi, np.pi, 9)[:-1] + 0.39

    def tabs(points: np.ndarray) -> np.ndarray:
        turn = np.arctan2(points[:, 0], -points[:, 1])
        return 0.004 - np.min([np.abs(turn - at) for at in slits], 0) * 0.17 - 0.2 * np.maximum(points[:, 2] - waist + 0.045, 0)

    def hanging_down(points: np.ndarray) -> np.ndarray:
        """Its tail, over whatever the hips push out under it."""
        z = points[:, 2]
        out = np.minimum(0.92 * np.subtract(*tail.radius(points)), off_clothes(wearer, points) - TAIL_OVER)
        return np.maximum.reduce([out, tail.hem_at(points) - z, z - tail.top, tabs(points), slit(points)])

    lower = tail.form("hide").but(distance=hanging_down)
    lace_from, lace_to = waist + 0.02, waist + 0.19 * build.tall
    laces = []
    for step in range(5):
        low = lace_from + (lace_to - lace_from) * step / 5
        for side in (1, -1):
            ends = []
            for x, z in ((-0.024 * side, low), (0.024 * side, low + (lace_to - lace_from) / 5)):
                half, back, deep = build.ring(z)
                ends.append((x, back - deep - 0.030 - build.shape.chest * 0.6 * rise(np.array([z]), waist + 0.08, waist + 0.2)[0], z))
            laces.append(limb([ends[0], np.mean(ends, 0) - (0, 0.004, 0), ends[1]], [0.0034] * 3, wearer.bones, "rope", follow=wearer.follow, rounds=2))
    paints = {**grim.PAINTS}
    return Made([
        Piece(Clay([lower, body.but(melt=0.010)]), "plain", CLOTH_STEP, 720, unseen=lambda points: (wearer.skin.distance(points) < 0.009) | tail.within(points)),
        Piece(Clay(laces), "plain", 0.0030, 130),
    ], paints, side=768)


def boots(wearer: Wearer) -> Made:
    """Heavy boots, down at heel, their tops turned over."""
    build = wearer.build
    knee, ankle = build.at("calf_l")[2], build.at("foot_l")
    top = knee - 0.075

    def folds(points: np.ndarray) -> np.ndarray:
        z = points[:, 2]
        ankle_folds = 0.0045 * rise(np.abs(z - ankle[2] - 0.035), 0.050, 0.015) * (0.5 + 0.5 * np.sin(z * 2 * np.pi / 0.021 + 2 * points[:, 1] / 0.04))
        cuff = 0.0085 * rise(z, top - 0.052, top - 0.046)
        return ankle_folds + cuff + 0.0035 * creased(points, 0.045, 12)

    reach = float(ankle[0]) + 0.14
    leather = wearer.over(0.0080, "hide", (-reach, -0.28, -0.02), (reach, 0.14, top + 0.01), folds, either(above(top), below(0.0005)))
    lines = [ankle[2] + 0.050, ankle[2] + 0.010]
    # From the heel up over the instep, straight across its slope: along it, they would come out in shreds.
    strapped = wearer.over(0.0150, "strap", (-reach, -0.28, 0), (reach, 0.14, ankle[2] + 0.10), None, lambda points: np.min([np.abs(points[:, 2] - high + 0.30 * (points[:, 1] - ankle[1])) for high in lines], 0) - 0.0080)
    left = ankle + (0.052 if build.man else 0.044, 0, 0)
    buckles = both(*[ball((left[0], ankle[1] - 0.005, high + 0.002), (0.0060, 0.0100, 0.0110), ("foot_l", "calf_l"), "brass") for high in lines])
    paints = {**grim.PAINTS, "hide": muddied(grim.hide, ankle[2] + 0.10, 0.0)}
    return Made([Piece(Clay([leather, *both(*shoe(build)), strapped, *buckles]), "plain", 0.0046, 760, unseen=under_skin(wearer, 0.003))], paints, side=512)


def shoe(build: Build) -> list[Form]:
    """What a left boot has under and before the foot: a stout toe, a thick sole and a heel."""
    plan, ankle = foot_plan(build), build.at("foot_l")
    wide, heel = plan.thick, ankle * (1, 1, 0) + (0, 0.030, 0)
    toe = ball(plan.at(0.45 * plan.long, 0.003, 0.029 * wide), (0.0520 * wide, 0.62 * plan.long + 0.021, 0.0360 * wide), ("ball_l",), "hide", facing(plan.ahead), melt=0.022)
    sole = limb([heel + (0, 0, 0.010), 0.5 * (heel + plan.root) + (0, 0, 0.014), plan.at(0.0, 0.002, 0.009), plan.at(0.80 * plan.long, 0.002, 0.012)], [(0.0400 * wide, 0.0110), (0.0360 * wide, 0.0090), (0.0550 * wide, 0.0105), (0.0480 * wide, 0.0100)], ("foot_l", "ball_l"), "strap", wide=tuple(plan.side))
    block = limb([heel + (0, 0.010, 0.012), heel + (0, -0.022, 0.012)], [(0.0400 * wide, 0.0150)] * 2, ("foot_l",), "strap", wide=tuple(plan.side))
    return [trimmed(form, (0, 0, 0.0005), (0, 0, -1)) for form in (toe, sole, block)]


def muddied(under: grim.Paint, start: float, end: float) -> grim.Paint:
    def paint(spots: grim.Spots) -> grim.Coat:
        coat = under(spots)
        mud = rise(spots.at[:, 2] + 0.07 * (cloudy(spots.at, 0.030, 44) - 0.5), start, end)
        return grim.Coat(grim.mix(coat.colour, grim.EARTH, 0.85 * mud), coat.rough + 0.35 * mud, coat.metal, coat.relief + 0.0010 * mud)

    return paint


def scarf(wearer: Wearer) -> Made:
    """A thick, frayed cloth wound round the neck, one end hanging down the chest."""
    build = wearer.build
    foot = build.at("neck_01")
    wide, deep = build.shape.neck
    held = ("spine_03", "neck_01")

    def coil(high: float, off: float, thick: float, lean: float) -> Form:
        turns = np.linspace(0, 2 * np.pi, 9)
        line = [(np.sin(turn) * (wide + off), foot[1] + 0.006 - np.cos(turn) * (deep + off * 1.1) - 0.010 * np.cos(turn), foot[2] + high - lean * np.cos(turn) - 0.012 * np.abs(np.sin(turn))) for turn in turns]
        return shaped(limb(line, [(thick, thick * 0.80)] * 9, held, "cloth", wide=(0, 0, 1), grain=lambda points: np.stack([-(points[:, 1] - foot[1]), points[:, 0], 0 * points[:, 0]], -1) / np.maximum(np.hypot(points[:, 0], points[:, 1] - foot[1]), 1e-5)[:, None]), lambda points: 0.0055 * (creased(points, 0.030, 9) - 0.3), 0.006)

    chest = build.ring(foot[2] - 0.17)
    front = chest[1] - chest[2] - build.shape.chest
    end = limb([(-0.030, foot[1] - deep - 0.045, foot[2] - 0.030), (-0.045, front - 0.030, foot[2] - 0.110), (-0.050, front - 0.036, foot[2] - 0.210), (-0.040, front - 0.030, foot[2] - 0.300)], [(0.030, 0.012), (0.040, 0.010), (0.044, 0.008), (0.046, 0.006)], ("spine_03", "spine_02"), "cloth", wide=(1, 0.1, 0.1), melt=0.012)

    def frayed(points: np.ndarray) -> np.ndarray:
        return np.maximum(end.distance(points), foot[2] - 0.300 + 0.05 * tatters(points[:, 0] * 75 + 40, 2) - points[:, 2])

    forms = [coil(-0.016, 0.040, 0.030, 0.020), coil(0.020, 0.028, 0.026, 0.026).but(melt=0.006), end.but(distance=frayed)]
    return Made([Piece(Clay(forms), "dyed", 0.0048, 500, unseen=under_skin(wearer, 0.002))], {**grim.PAINTS, "cloth": grim.cloth(1.8, seed=12)}, side=512)


def cloak(wearer: Wearer) -> Made:
    """A torn cloak down the back, clasped over the breast."""
    build = wearer.build
    foot, shoulder, hips = build.at("neck_01"), build.at("upperarm_l"), build.at("thigh_l")[2]
    top, hem = float(shoulder[2]) - 0.055, 0.30 * build.tall
    across, waist = float(shoulder[0]) + 0.045, waist_of(build)
    clothes = furthest_back(wearer, across * 1.6, hem - 0.01, top + 0.03)

    def back_of(points: np.ndarray) -> np.ndarray:
        """How far back the cloth hangs at each point."""
        x, _, z = points.T
        low = np.clip((top - z) / (top - hem), 0, 1.1)
        rings = np.array(build.shape.trunk)
        deepest = float((rings[:, 2] + rings[:, 3]).max())
        behind = np.maximum(np.interp(z, rings[:, 0], rings[:, 2] + rings[:, 3]), deepest - 0.03 + 0.08 * low)
        wide = across * (1.0 + 0.45 * low)
        bow = np.sqrt(np.clip(1 - (x / (wide * 1.15)) ** 2, 0.02, 1))
        pleat = np.sin(x / wide * 13 + 1.5 * np.sin(z * 5) + 0.8) * (0.006 + 0.020 * low)
        hanging = behind * bow + 0.040 + 0.05 * low - 0.06 * (1 - bow)
        off = CLOAK_OVER + POUCH * rise(z, waist + 0.06, waist - 0.04) + 0.006 + 0.020 * low
        return np.maximum(hanging, clothes(points) + off) + pleat

    def hanging_down(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        low = np.clip((top - z) / (top - hem), 0, 1.1)
        wide = across * (1.0 + 0.45 * low) - 0.035 * tatters(z * 14, 21) * low
        behind = back_of(points)
        torn = hem + 0.22 * tatters(x * 26 + 0.4 * np.sin(z * 9), 15)
        return np.maximum.reduce([(y - behind) * 0.85, (behind - 0.030 - y) * 0.85, (np.abs(x) - wide) * 0.9, torn - z, z - top - 0.02])

    def swung(points: np.ndarray) -> np.ndarray:
        """It follows the chest at its top, and below goes along with the skirt it hangs over, so that no leg swinging back comes through it."""
        chest = rise(points[:, 2], hips + 0.05, build.at("spine_03")[2] + 0.05)[:, None]
        return np.concatenate([chest, (1 - chest) * long_skirt(build).swing(points)], -1)

    sheet = Form(hanging_down, np.array((-across * 1.6, 0.0, hem - 0.01), np.float32), np.array((across * 1.6, 0.42, top + 0.03), np.float32), ("spine_03", "pelvis", "thigh_l", "calf_l", "thigh_r", "calf_r"), "cloth", follow=swung)

    def yoke(points: np.ndarray) -> np.ndarray:
        """Over the shoulders, open in front."""
        x, y, z = points.T
        front = np.where(y < foot[1] - 0.02, np.maximum(0.055 + 0.55 * (foot[2] - 0.05 - z) - np.abs(x), foot[2] - 0.155 - z), -9.0)
        edge = np.abs(x) - across + 0.03 * tatters(y * 40 + 9, 8)
        return np.maximum.reduce([front, edge, top - 0.045 + np.where(y > 0, -0.02, 0.035) - z])

    over = wearer.over(0.0330, "cloth", (-across - 0.02, -0.26, top - 0.08), (across + 0.02, 0.26, foot[2] + 0.05), lambda points: 0.010 * creased(points, 0.05, 15), either(neck_opening(wearer.build, 0.030, 0.02), yoke), melt=0.030)
    chest = build.ring(foot[2] - 0.075)
    clasp_at = np.array((0, chest[1] - chest[2] - 0.045, foot[2] - 0.078))
    chain = [limb([clasp_at + (-0.062, 0.018, 0.010), clasp_at + (0, 0, -0.012), clasp_at + (0.062, 0.018, 0.010)], [0.0050] * 3, wearer.bones, "iron", follow=wearer.follow), *[ball(clasp_at + (side * 0.066, 0.014, 0.012), (0.0165, 0.0090, 0.0165), wearer.bones, "brass", follow=wearer.follow) for side in (1, -1)]]

    def inside(points: np.ndarray) -> np.ndarray:
        return (wearer.skin.distance(points) < 0.022) | ((points[:, 2] < top - 0.03) & (points[:, 1] < back_of(points) - 0.006))

    paints = {**grim.PAINTS, "cloth": grim.cloth(2.0, mud_from=hem + 0.40, mud_to=hem, seed=15)}
    return Made([Piece(Clay([sheet, over]), "dyed", 0.0056, 720, unseen=inside), Piece(Clay(chain), "plain", 0.0036, 120)], paints, side=768)


def apron(wearer: Wearer) -> Made:
    """A butcher's leather apron with a bib, stiff with old blood."""
    build = wearer.build
    skirt = long_skirt(build)
    waist, foot = waist_of(build), build.at("neck_01")[2]
    top, hem = foot - 0.135, skirt.hem + 0.085
    bib = 0.092 * build.shape.limbs ** 0.5

    def off(points: np.ndarray) -> np.ndarray:
        """How far each point is off the leather's face."""
        return off_clothes(wearer, points) - OVER_CLOTHES - 0.0022 * np.sin(points[:, 2] * 60 + points[:, 0] * 25)

    def distance(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        turn = np.abs(np.arctan2(x, -(y + 0.02)))
        low = np.clip((waist - z) / (waist - hem), 0, 1.2)
        wide = (0.98 + 0.10 * low - turn) * (0.12 + 0.10 * low)
        chest = bib - 0.30 * np.maximum(z - (waist + 0.06), 0) - np.abs(x)
        side = np.where(z > waist + 0.02, np.minimum(chest, 0.2 - y * 9), wide)
        ragged = 0.028 * tatters(x * 30 + 4, 7)
        foot_line = hem + ragged + 0.45 * np.maximum(np.abs(x) - 0.10, 0)
        return np.maximum.reduce([off(points), -0.030 - off(points), -side, foot_line - z, z - top - 0.10 * (x / bib) ** 2 * 0.2])

    wide = 0.32
    sheet = Form(distance, np.array((-wide, -0.42, hem - 0.01), np.float32), np.array((wide, 0.10, top + 0.02), np.float32), wearer.bones, "hide", follow=lambda points: hanging(wearer, skirt, points))
    high, half = build.at("clavicle_l")[2] + 0.05, build.shape.neck[0] + 0.034

    def strap(points: np.ndarray) -> np.ndarray:
        """From the bib over each shoulder, crossing behind the back."""
        x, y, z = points.T
        line = np.where(y < build.at("neck_01")[1], np.interp(z, (top, high), (bib - 0.30 * (top - waist - 0.06) - 0.012, half)), np.interp(z, (waist, high), (-0.055, half)))
        return np.maximum.reduce([np.minimum(np.abs(x - line), np.abs(x + line)) - 0.0110, waist - z, np.where(y < 0, top - 0.012 - z, -9)])

    straps = wearer.over(0.0205, "strap", (-0.16, -0.24, waist - 0.01), (0.16, 0.22, high + 0.09), ends=strap)
    front = (0.03, -0.20, (waist + hem) / 2 + 0.10)
    paints = {**grim.PAINTS, "hide": grim.bloodied(grim.hide, front, (0.17, 0.30, 0.30))}
    return Made([Piece(Clay([sheet]), "plain", 0.0044, 480, unseen=lambda points: off(points) < -0.0035, over=lambda points: off_clothes(wearer, points) + CLEARANCE - 0.8 * OVER_CLOTHES), Piece(Clay([straps]), "plain", 0.0040, 200, unseen=lambda points: wearer.skin.distance(points) < 0.0085)], paints, side=512)


def hanging(wearer: Wearer, skirt: Skirt, points: np.ndarray) -> np.ndarray:
    """What hangs from the waist goes with the skirt, and what lies above it with the skin: a share for each of the build's bones."""
    amounts = np.zeros((len(points), len(wearer.bones)), np.float32)
    for column, bone in enumerate(("pelvis", "thigh_l", "calf_l", "thigh_r", "calf_r")):
        amounts[:, wearer.bones.index(bone)] = skirt.swing(points)[:, column]
    share = rise(points[:, 2], skirt.top - 0.07, skirt.top + 0.02)[:, None]
    return amounts * (1 - share) + wearer.follow(points) * share


def belt(wearer: Wearer) -> Made:
    """A wide belt hung with what its wearer has picked up: pouches, keys, a skull. All of it hangs in front or behind, since the hands swing past the hips (turned 0.7 to 2 from the front)."""
    build = wearer.build
    skirt, waist = long_skirt(build), waist_of(build)
    _, back, _ = build.ring(waist)

    def line(points: np.ndarray) -> np.ndarray:
        return waist - 0.004 + 0.07 * points[:, 0] + 0.05 * points[:, 1]

    def round_waist(points: np.ndarray) -> np.ndarray:
        """More than 0 past the belt's edges, and out where the arms hang."""
        return np.maximum(np.abs(points[:, 2] - line(points)) - 0.0205, np.subtract(*skirt.radius(points)) - 0.050)

    def over_all(points: np.ndarray) -> np.ndarray:
        """How much further out than the skin the belt lies, over the clothes and an apron."""
        return wearer.skin.distance(points) - off_clothes(wearer, points) + OVER_ALL

    girth = wearer.over(0, "strap", (-0.26, -0.28, waist - 0.05), (0.26, 0.24, waist + 0.05), over_all, round_waist)

    def hung(turn: float, low: float, off: float) -> np.ndarray:
        """A place on the clothes this far round from the front and this far under the belt."""
        way = np.array((np.sin(turn), -np.cos(turn), 0))
        reach = np.array([[0, back, waist - low]]) + np.linspace(0.05, 0.4, 200)[:, None] * way
        return reach[int(np.argmax(off_clothes(wearer, reach.astype(np.float32)) > 0))] + off * way

    def loop(turn: float, low: float, off: float) -> Form:
        return limb([hung(turn, 0.0, 0.016), hung(turn, low * 0.6, 0.012), hung(turn, low, off)], [(0.0075, 0.0040)] * 3, skirt_bones, "strap", wide=(np.cos(turn), np.sin(turn), 0), follow=skirt.swing)

    skirt_bones = ("pelvis", "thigh_l", "calf_l", "thigh_r", "calf_r")

    def whole(at: np.ndarray) -> dict[str, object]:
        """A hard thing hung here swings as one, without bending."""
        share = skirt.swing(at[None].astype(np.float32))
        return {"follow": lambda points: np.repeat(share, len(points), 0)}

    front = hung(0.21, 0.002, 0.024)
    buckle = [hoop(front, (0, -1, 0.05), (0.025, 0.027), 0.0100, 0.011, wearer.bones, "brass", follow=wearer.follow), limb([front + (-0.026, -0.002, 0), front + (0.012, -0.006, 0)], [0.0035, 0.0030], wearer.bones, "brass", follow=wearer.follow)]
    pouches = []
    for turn, low, size in ((0.52, 0.075, 1.0), (2.45, 0.085, 0.82)):
        at, out = hung(turn, low, 0.020 * size), facing((np.sin(turn), -np.cos(turn), 0))
        swung = whole(at)
        pouches += [
            loop(turn, 0.05, 0.008),
            shaped(ball(at, np.array((0.041, 0.024, 0.046)) * size, skirt_bones, "hide", out, **swung), lambda points: 0.004 * creased(points, 0.02, 6), 0.004),
            slab(at + size * np.array((0, 0, 0.022)) + 0.007 * out[:, 1], np.array((0.040, 0.022, 0.018)) * size, skirt_bones, "strap", out, rounding=0.012, **swung),
            ball(at + size * np.array((0, 0, 0.008)) + (0.030 * size) * out[:, 1], 0.0070, skirt_bones, "brass", **swung),
        ]
    keys = []
    turn = -2.40
    ring, out = hung(turn, 0.075, 0.016), facing((np.sin(turn), -np.cos(turn), 0))
    swung = whole(ring)
    keys += [loop(turn, 0.045, 0.010), hoop(ring, out[:, 1], (0.026, 0.026), 0.0070, 0.0070, skirt_bones, "iron", **swung)]
    for lean, long in ((-0.30, 0.085), (0.05, 0.100), (0.42, 0.075)):
        way = np.sin(lean) * out[:, 0] - np.cos(lean) * np.array((0, 0, 1.0))
        start = ring + 0.024 * way + 0.006 * out[:, 1]
        end = start + long * way
        keys += [limb([start, end], [0.0046, 0.0042], skirt_bones, "iron", **swung), slab(end + 0.010 * np.cross(way, out[:, 1]) - 0.010 * way, (0.012, 0.0036, 0.010), skirt_bones, "iron", np.stack([np.cross(way, out[:, 1]), out[:, 1], way], -1), rounding=0.002, **swung)]
    at = hung(-0.56, SKULL_LOW, 0.026)
    charm = small_skull(at, -0.56, skirt_bones, whole(at)) + [loop(-0.56, SKULL_LOW - 0.028, 0.014)]
    forms = [*buckle, *pouches, *keys, *charm]
    return Made([
        Piece(Clay([girth]), "plain", 0.0042, 160, unseen=lambda points: off_clothes(wearer, points) < 0.003),
        Piece(Clay(forms), "plain", 0.0030, 520),
    ], grim.PAINTS, side=512)


def small_skull(at: np.ndarray, turn: float, bones: tuple[str, ...], swung: dict[str, object]) -> list[Form]:
    """Something's little skull, hung up by its crown."""
    out = facing((np.sin(turn), -np.cos(turn), 0))

    def there(x: float, y: float, z: float) -> np.ndarray:
        return at + out @ np.array((x, y, z))

    return [
        ball(there(0, -0.002, 0.012), (0.0270, 0.0310, 0.0260), bones, "bone", out, **swung),
        ball(there(0, 0.016, -0.018), (0.0170, 0.0170, 0.0190), bones, "bone", out, melt=0.012, **swung),
        *[ball(there(side * 0.0115, 0.0300, 0.0050), (0.0085, 0.0120, 0.0085), bones, "hollow", out, melt=0.002, cut=True, **swung) for side in (1, -1)],
        ball(there(0, 0.0340, -0.0105), (0.0040, 0.0090, 0.0060), bones, "hollow", out, cut=True, **swung),
    ]


def wound(points: np.ndarray, start: np.ndarray, way: np.ndarray, band: float) -> tuple[np.ndarray, np.ndarray]:
    """Strips wound round a limb that runs `way` from `start`: how far across its strip each point is, 0 to 1, and which strip it is on."""
    across = facing(way, (0, 1, 0.01))
    own = (points - start) @ across
    turn = np.arctan2(own[:, 2], own[:, 0]) / (2 * np.pi)
    place = own[:, 1] / band + turn + 0.18 * np.sin(own[:, 1] / band * 1.7)
    return place - np.floor(place), np.floor(place)


def strips(start: np.ndarray, way: np.ndarray, band: float, under: grim.Paint) -> grim.Paint:
    """Cloth wound in strips, dark where one goes under the next."""

    def paint(spots: grim.Spots) -> grim.Coat:
        coat = under(spots)
        left = on_left(spots.at)
        across, which = wound(left, start, way, band)
        edge = np.maximum(rise(across, 0.12, 0.0), rise(across, 0.97, 1.0))
        shade = 0.86 + 0.14 * np.sin(which * 12.9898)
        return grim.Coat(coat.colour * (shade * (1 - 0.55 * edge))[:, None], coat.rough, coat.metal, coat.relief + 0.0016 * rise(across, 1.0, 0.1))

    return paint


def arm_wraps(wearer: Wearer) -> Made:
    """Filthy bandages from the knuckles to above the elbow."""
    build = wearer.build
    elbow, wrist = build.at("lowerarm_l"), build.at("hand_l")
    way = unit(wrist - elbow)
    from_shoulder, whole = wearer.lengths[0], wearer.lengths[0] + wearer.lengths[1]

    def folds(points: np.ndarray) -> np.ndarray:
        across, which = wound(on_left(points), elbow, way, 0.030)
        return 0.0034 * rise(across, 1.0, 0.15) + 0.0012 * np.sin(which * 7.1)

    def ends(points: np.ndarray) -> np.ndarray:
        along, away = wearer.down_arm(points)
        return np.maximum.reduce([from_shoulder * 0.86 - along, along - whole - 0.012, away - 0.085])

    reach = float(wrist[0]) + 0.06
    form = wearer.over(0.0045, "cloth", (-reach, -0.30, wrist[2] - 0.08), (reach, 0.12, elbow[2] + 0.10), folds, ends)
    paint = grim.bloodied(strips(elbow, way, 0.030, grim.cloth(1.2, seed=5)), tuple(wrist), (0.10, 0.10, 0.12))
    return Made([Piece(Clay([form]), "dyed", 0.0040, 330, unseen=under_skin(wearer, 0.003))], {**grim.PAINTS, "cloth": paint}, side=512)


def foot_wraps(wearer: Wearer) -> Made:
    """Rags wound round the feet and shins, tied with cord."""
    build = wearer.build
    knee, ankle = build.at("calf_l"), build.at("foot_l")
    way = unit(ankle - knee)
    top = knee[2] - 0.055

    def folds(points: np.ndarray) -> np.ndarray:
        across, which = wound(on_left(points), knee, way, 0.042)
        shin = rise(points[:, 2], ankle[2] - 0.01, ankle[2] + 0.03)
        return 0.0045 * rise(across, 1.0, 0.15) * shin + 0.0015 * np.sin(which * 5.3) + 0.0045 * creased(points, 0.035, 8)

    reach = float(ankle[0]) + 0.14
    cloth_over = wearer.over(0.0065, "cloth", (-reach, -0.26, -0.02), (reach, 0.12, top + 0.03), folds, either(above(top), below(0.001)))
    cords = []
    for high, lean in ((0.78, 0.2), (0.52, -0.25), (0.26, 0.2)):
        at = ankle + high * (np.array((*knee[:2], top)) - ankle)
        cords.append((float(at[2]), lean))

    def tied(points: np.ndarray) -> np.ndarray:
        left = on_left(points)
        lines = [np.abs(points[:, 2] - high - lean * (left[:, 0] - ankle[0]) * 0.6) for high, lean in cords]
        return np.min(lines, 0) - 0.0050

    cord = wearer.over(0.0145, "rope", (-reach, -0.26, ankle[2]), (reach, 0.12, top + 0.02), None, tied)
    paint = strips(knee, way, 0.042, grim.cloth(1.4, mud_from=0.30, mud_to=0.02, seed=9))
    return Made([Piece(Clay([cloth_over, cord]), "dyed", 0.0050, 480, unseen=under_skin(wearer, 0.003))], {**grim.PAINTS, "cloth": paint}, side=512)
