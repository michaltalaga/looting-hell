"""A skeleton with a cracked skull and a cold light in its eyes, a round shield on its left arm."""
import numpy as np

from figure import Figure, Piece
from fist import bony_fist, grip_middle
from forms import Clay, Form, ball, both, facing, limb, shaped, trimmed
from noise import blotches, cloudy
from paint import Coat, Spots, mix, rgb, rise
from round_shield import boards, round_shield
from worn import brass, steel, strap

BONE, BONE_PALE, BONE_BROWN, BONE_DARK = rgb("#cdbb92"), rgb("#e8dcbd"), rgb("#94774d"), rgb("#4f3b25")
MOSS, HOLLOW, GLOW = rgb("#6d7a3c"), rgb("#1d130d"), rgb("#5cf5cf")

SOCKET = np.array([0.0330, -0.0620, 1.6430], np.float32)
"""Where the light in the left eye socket is."""
CRACK = np.array([(0.030, -0.080, 1.690), (0.038, -0.072, 1.708), (0.030, -0.060, 1.724), (0.044, -0.042, 1.738), (0.036, -0.020, 1.752), (0.050, 0.004, 1.752), (0.046, 0.030, 1.756)], np.float32)
FORKS = [np.array([(0.030, -0.060, 1.724), (0.012, -0.056, 1.738), (0.006, -0.038, 1.752)], np.float32), np.array([(0.036, -0.020, 1.752), (0.058, -0.020, 1.738), (0.070, -0.004, 1.722)], np.float32)]
"""The crack from its left brow over its skull, and where it forks."""
UNDER = 0.02
"""How deep under the surface, or how far over it, a crack's line may lie, in metres."""
STOUT = 0.0022
"""How much thicker than a man's its bones are all round, in metres, so that they are seen from across a battlefield."""
WRISTS = {"L": np.array([0.245, 0, 0.865], np.float32), "R": np.array([-0.245, 0, 0.865], np.float32)}
DOWN, FORWARD = np.array([0, 0, -1], np.float32), np.array([0, -1, 0], np.float32)
SHIELD_AT, SHIELD_WAY = np.array([0.335, 0, 0.965], np.float32), np.array([1, 0, 0], np.float32)

SPINE = np.array([(0.040, 0.955), (0.040, 1.040), (0.052, 1.130), (0.064, 1.250), (0.060, 1.350), (0.048, 1.430), (0.030, 1.500), (0.022, 1.560)])
"""How far back its spine is at these heights."""
RIBS = [(0.074, -0.055, 1.340), (0.102, -0.082, 1.312), (0.122, -0.098, 1.284), (0.136, -0.104, 1.254), (0.144, -0.106, 1.224), (0.147, -0.104, 1.200), (0.144, -0.090, None), (0.132, -0.066, None)]
"""Each pair of ribs from the top: half their width, how far forward they come, and where they meet the breastbone (none: they end short of it)."""


# Paint


def bone(spots: Spots, mossy: np.ndarray | float = 1.0) -> Coat:
    """Old bone: stained brown in blotches, cracked, a little mossy on top."""
    at = spots.at
    stains, fine = cloudy(at, 0.070, 3), cloudy(at, 0.012, 6)
    colour = mix(BONE, BONE_PALE, 0.8 * rise(stains, 0.50, 0.80))
    colour = mix(colour, BONE_BROWN, 0.85 * rise(stains, 0.48, 0.22))
    cracks = rise(np.abs(cloudy(at, 0.050, 31) - 0.5), 0.0085, 0.001) * rise(cloudy(at, 0.09, 33), 0.48, 0.60)
    pores = rise(blotches(at, 0.0045, 12), 0.80, 0.92)
    colour = mix(colour, BONE_DARK, np.maximum(0.75 * cracks, 0.40 * pores))
    moss = rise(cloudy(at, 0.055, 41), 0.60, 0.72) * rise(spots.out[:, 2], -0.1, 0.5) * mossy
    colour = mix(colour, MOSS * (0.7 + 0.6 * fine)[:, None], 0.75 * moss)
    return Coat(colour * (0.86 + 0.26 * fine)[:, None], 0.66 + 0.25 * moss, 0, 0.0012 * fine - 0.0016 * cracks - 0.0007 * pores + 0.0012 * moss)


def skull_bone(spots: Spots) -> Coat:
    coat = bone(spots, rise(spots.at[:, 1], -0.080, -0.040))
    away = np.min([from_line(spots, line) for line in (CRACK, *FORKS)], 0) + 0.0030 * (blotches(spots.at, 0.007, 8) - 0.5)
    crack = rise(away, 0.0026, 0.0010)
    around = np.linalg.norm((spots.at * np.where(spots.at[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]) - SOCKET) * (1, 0.4, 1), axis=-1)
    colour = mix(coat.colour, BONE_DARK, 0.55 * rise(around, 0.034, 0.018))
    return Coat(mix(colour, HOLLOW, crack), coat.rough, 0, coat.relief - 0.0035 * crack)


def from_line(spots: Spots, line: np.ndarray) -> np.ndarray:
    """How far along the surface each spot is from a line through these places, which may lie a little under it."""
    found = np.full(len(spots.at), 9.0, np.float32)
    for start, end in zip(line[:-1], line[1:]):
        along = end - start
        share = np.clip((spots.at - start) @ along / (along @ along), 0, 1)[:, None]
        off = spots.at - start - share * along
        beside = off - spots.out * np.clip((off * spots.out).sum(-1, keepdims=True), -UNDER, UNDER)
        found = np.minimum(found, np.linalg.norm(beside, axis=-1))
    return found


def socket(spots: Spots) -> Coat:
    """The dark of an eye socket, lit by what burns in it."""
    way = spots.at * np.where(spots.at[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]) - SOCKET
    near = np.linalg.norm(way, axis=-1)
    light = 0.75 * rise(near, 0.026, 0.008) ** 2
    return Coat(mix(HOLLOW, GLOW, light), 0.9, 0, 0, light)


def burning(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(GLOW, spots.at.shape), 0.5, 0, 0, 1.0)


def hollow(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(HOLLOW, spots.at.shape), 0.9)


TEETH = 9
"""How many teeth show in a row, over the front half of the jaw."""


def tooth_turn(points: np.ndarray) -> np.ndarray:
    """Where along the row of teeth each point is, counted in teeth."""
    return np.arctan2(points[:, 0], -(points[:, 1] + 0.052)) / np.pi * TEETH * 1.15 + 0.5


def teeth(spots: Spots) -> Coat:
    share = np.abs(tooth_turn(spots.at) % 1 - 0.5) * 2
    gap = rise(share, 0.80, 0.98)
    colour = mix(rgb("#ded0a8"), rgb("#a98a55"), 0.7 * cloudy(spots.at, 0.012, 4))
    return Coat(mix(colour, HOLLOW, 0.85 * gap), 0.40, 0, -0.0030 * gap)


# The skull


def tooth_row(up: float, half: float, bone_name: str, out: float) -> Form:
    turns = np.linspace(-1.35, 1.35, 9)
    row = limb([(0.0305 * out * np.sin(turn), -0.052 - 0.0370 * out * np.cos(turn), up) for turn in turns], [(half, 0.0052)] * 9, bone_name, "teeth", wide=(0, 0, 1), rounds=2)
    return shaped(row, lambda points: -0.0016 * rise(np.abs(tooth_turn(points) % 1 - 0.5) * 2, 0.70, 1.0), 0.0)


def skull() -> list[Form]:
    return [
        ball((0, 0.020, 1.678), (0.0780, 0.1000, 0.0820), "head", "skull"),
        ball((0, -0.030, 1.686), (0.0640, 0.0540, 0.0580), "head", "skull", melt=0.03),
        ball((0, 0.065, 1.632), (0.0560, 0.0520, 0.0420), "head", "skull", melt=0.03),
        limb([(0, -0.045, 1.650), (0, -0.056, 1.615), (0, -0.052, 1.588)], [(0.044, 0.036), (0.040, 0.034), (0.033, 0.034)], "head", "skull", melt=0.02),
        *both(
            limb([(0.006, -0.0880, 1.6680), (0.032, -0.0905, 1.6750), (0.061, -0.0640, 1.6620)], [0.0095, 0.0100, 0.0095], "head", "skull", melt=0.014),
            limb([(0.061, -0.0640, 1.6620), (0.061, -0.0610, 1.6400), (0.056, -0.0640, 1.6200)], [0.0085, 0.0070, 0.0095], "head", "skull", melt=0.008),
            limb([(0.030, -0.0800, 1.6120), (0.056, -0.0640, 1.6190), (0.0730, -0.0220, 1.6260), (0.0740, 0.0160, 1.6320)], [0.0100, 0.0115, (0.0060, 0.0080), (0.0070, 0.0080)], "head", "skull", melt=0.010),
            ball((0.0700, 0.0300, 1.6050), (0.0120, 0.0130, 0.0220), "head", "skull", melt=0.012),
            ball((0.0340, -0.0880, 1.6430), (0.0205, 0.0420, 0.0185), "head", "socket", facing((-0.22, 1, 0)), melt=0.004, cut=True),
            ball(SOCKET, 0.0092, "head", "burning"),
        ),
        limb([(0, -0.0920, 1.6640), (0, -0.0980, 1.6480), (0, -0.1050, 1.6330)], [0.0090, 0.0072, 0.0060], "head", "skull", melt=0.008),
        *both(ball((0.0068, -0.1000, 1.6120), (0.0066, 0.0300, 0.0140), "head", "hollow", facing((0, 1, 0.15), (0.30, 0, 1)), melt=0.002, cut=True)),
        tooth_row(1.5735, 0.0105, "head", 1.0),
    ]


def jaw() -> list[Form]:
    return [
        *both(
            limb([(0.0660, 0.0120, 1.6100), (0.0640, 0.0060, 1.5800), (0.0600, -0.0020, 1.5500), (0.0440, -0.0480, 1.5300), (0.0160, -0.0830, 1.5230), (0, -0.0860, 1.5220)], [(0.0060, 0.0100), (0.0060, 0.0125), (0.0070, 0.0140), (0.0080, 0.0120), (0.0090, 0.0125), (0.0090, 0.0130)], "jaw", "bone", wide=(1, 0.3, 0)),
        ),
        ball((0, -0.0900, 1.5190), (0.0190, 0.0100, 0.0110), "jaw", "bone", melt=0.012),
        tooth_row(1.5505, 0.0115, "jaw", 0.94),
    ]


# The trunk


def spine_at(up: float) -> np.ndarray:
    return np.array([0, np.interp(up, SPINE[:, 1], SPINE[:, 0]), up])


def spine_bone(up: float) -> str:
    return "spine" if up < 1.13 else "chest" if up < 1.42 else "neck"


def vertebrae() -> list[Form]:
    found = []
    for up in np.arange(0.962, 1.560, 0.0385):
        name, thick = spine_bone(up), float(np.interp(up, [0.95, 1.13, 1.45, 1.56], [1.20, 1.05, 0.85, 0.80]))
        middle = spine_at(up)
        found += [
            ball(middle, (0.0230 * thick, 0.0200 * thick, 0.0150), name, "bone"),
            limb([middle + (0, 0.014, 0), middle + (0, 0.036 * thick, -0.010), middle + (0, 0.048 * thick, -0.024)], [(0.0065, 0.0085), (0.0055, 0.0075), (0.0055, 0.0065)], name, "bone", rounds=2),
            limb([middle + (-0.034 * thick, 0.016, 0.002), middle + (0, 0.010, 0), middle + (0.034 * thick, 0.016, 0.002)], [0.0060, 0.0070, 0.0060], name, "bone", rounds=2),
        ]
    return found


def rib_cage() -> list[Form]:
    breastbone = limb([(0, -0.0870, 1.3650), (0, -0.1060, 1.3150), (0, -0.1130, 1.2400), (0, -0.1100, 1.1750)], [(0.0250, 0.0080), (0.0160, 0.0070), (0.0175, 0.0070), (0.0080, 0.0050)], "chest", "bone")
    ribs = []
    for number, (wide, ahead, meets) in enumerate(RIBS):
        up = 1.405 - 0.0345 * number
        back = float(spine_at(up)[1])
        line = [(0.012, back + 0.006, up), (0.55 * wide, back + 0.036, up - 0.004), (0.93 * wide, 0.052, up - 0.026), (wide, -0.004, up - 0.052), (0.84 * wide, 0.62 * ahead, up - 0.076)]
        line += [(0.045, ahead - 0.004, meets - 0.012), (0.012, ahead - 0.004, meets)] if meets else [(0.62 * wide, ahead, up - 0.092)]
        radii = [(0.0060, 0.0050)] + [(0.0088, 0.0044)] * (len(line) - 2) + [(0.0062, 0.0042)]
        ribs.append(limb(line, radii, "chest", "bone", wide=(0, 0, 1), rounds=4))
    return [breastbone, *both(*ribs)]


def shoulders() -> list[Form]:
    return both(
        limb([(0.0180, -0.0840, 1.3860), (0.0800, -0.0800, 1.4060), (0.1500, -0.0380, 1.4180), (0.2180, 0.0020, 1.4120)], [0.0110, 0.0068, 0.0074, 0.0105], "chest", "bone"),
        limb([(0.1420, 0.0880, 1.3860), (0.1200, 0.1040, 1.3000), (0.1020, 0.1060, 1.2150)], [(0.0560, 0.0050), (0.0380, 0.0050), (0.0110, 0.0055)], "chest", "bone", wide=(0.88, -0.45, 0.10)),
        limb([(0.0920, 0.1140, 1.3720), (0.1560, 0.1000, 1.4000), (0.2160, 0.0420, 1.4200), (0.2280, 0.0060, 1.4160)], [0.0060, 0.0085, 0.0095, 0.0085], "chest", "bone", melt=0.006),
        ball((0.2040, 0.0180, 1.3760), (0.0130, 0.0160, 0.0220), "chest", "bone", melt=0.012),
        limb([(0.1700, 0.0620, 1.3820), (0.2040, 0.0180, 1.3760)], [0.0100, 0.0120], "chest", "bone", melt=0.012),
    )


def pelvis() -> list[Form]:
    wing = ball((0.0900, 0.0280, 0.9380), (0.0640, 0.0090, 0.0620), "hips", "bone", facing((0.66, 0.66, -0.35)), melt=0.012)
    return [
        limb([(0, 0.0480, 0.9760), (0, 0.0720, 0.9200), (0, 0.0760, 0.8600), (0, 0.0600, 0.8360)], [(0.0440, 0.0170), (0.0360, 0.0140), (0.0150, 0.0090), (0.0060, 0.0060)], "hips", "bone"),
        *both(
            limb([(0.0380, 0.0700, 0.9560), (0.0800, 0.0640, 0.9920), (0.1300, 0.0160, 0.9960), (0.1440, -0.0360, 0.9620), (0.1320, -0.0480, 0.9340)], [0.0110, 0.0100, 0.0105, 0.0110, 0.0085], "hips", "bone", melt=0.010),
            wing,
            ball((0.0960, 0.0020, 0.8720), (0.0320, 0.0330, 0.0330), "hips", "bone", melt=0.016),
            limb([(0.0880, -0.0240, 0.8700), (0.0480, -0.0560, 0.8560), (0.0100, -0.0660, 0.8520)], [0.0130, 0.0095, 0.0130], "hips", "bone", melt=0.008),
            limb([(0.0880, 0.0220, 0.8520), (0.0740, 0.0320, 0.8080), (0.0480, 0.0040, 0.7980), (0.0160, -0.0560, 0.8380)], [0.0140, 0.0150, 0.0085, 0.0085], "hips", "bone", melt=0.008),
        ),
    ]


# Arms and legs


def upper_arms() -> list[Form]:
    return both(
        ball((0.2340, 0.0030, 1.3780), (0.0235, 0.0240, 0.0240), "upper_arm_L", "bone"),
        limb([(0.2460, 0, 1.3820), (0.2510, 0, 1.3400), (0.2480, -0.0030, 1.2400), (0.2460, 0, 1.1550), (0.2450, 0.0010, 1.1130)], [0.0190, 0.0150, 0.0118, (0.0150, 0.0115), (0.0290, 0.0110)], "upper_arm_L", "bone", melt=0.010),
        limb([(0.2220, 0, 1.1030), (0.2450, 0, 1.1070), (0.2670, 0, 1.1030)], [0.0130, 0.0105, 0.0125], "upper_arm_L", "bone", melt=0.006),
    )


def forearms() -> list[Form]:
    return both(
        limb([(0.2360, 0.0180, 1.1200), (0.2370, 0.0130, 1.0900), (0.2320, 0.0080, 0.9900), (0.2330, 0.0020, 0.8850)], [0.0120, 0.0130, 0.0078, 0.0088], "forearm_L", "bone"),
        limb([(0.2570, -0.0020, 1.0880), (0.2580, -0.0040, 1.0600), (0.2660, -0.0060, 0.9800), (0.2580, -0.0020, 0.9050), (0.2540, 0, 0.8820)], [0.0118, 0.0080, 0.0086, 0.0110, (0.0150, 0.0110)], "forearm_L", "bone"),
    )


def thighs() -> list[Form]:
    return both(
        ball((0.0980, 0, 0.8660), 0.0250, "thigh_L", "bone"),
        limb([(0.1020, 0, 0.8640), (0.1300, 0.0020, 0.8380)], [0.0150, 0.0170], "thigh_L", "bone", melt=0.008),
        ball((0.1380, 0.0060, 0.8460), (0.0160, 0.0190, 0.0240), "thigh_L", "bone", melt=0.010),
        limb([(0.1320, 0.0020, 0.8300), (0.1260, -0.0080, 0.7200), (0.1130, -0.0080, 0.5800), (0.1020, 0, 0.4920)], [0.0170, 0.0140, 0.0150, (0.0290, 0.0190)], "thigh_L", "bone", melt=0.012),
        ball((0.0800, 0.0080, 0.4760), (0.0165, 0.0270, 0.0190), "thigh_L", "bone", melt=0.008),
        ball((0.1220, 0.0080, 0.4760), (0.0165, 0.0260, 0.0190), "thigh_L", "bone", melt=0.008),
    )


def shins() -> list[Form]:
    return both(
        limb([(0.1000, 0.0040, 0.4420), (0.0970, 0, 0.4050), (0.0940, -0.0040, 0.2800), (0.0960, 0, 0.1300), (0.0970, 0.0020, 0.0900)], [(0.0360, 0.0250), (0.0200, 0.0210), (0.0135, 0.0150), (0.0140, 0.0140), (0.0200, 0.0180)], "shin_L", "bone"),
        limb([(0.1330, 0.0140, 0.4260), (0.1340, 0.0130, 0.3900), (0.1330, 0.0120, 0.2500), (0.1240, 0.0100, 0.1100), (0.1230, 0.0090, 0.0780)], [0.0105, 0.0070, 0.0064, 0.0080, 0.0110], "shin_L", "bone"),
        ball((0.1000, -0.0290, 0.4740), (0.0185, 0.0095, 0.0205), "shin_L", "bone"),
    )


def feet() -> list[Form]:
    forms = [
        ball((0.1000, 0, 0.0680), (0.0200, 0.0270, 0.0200), "foot_L", "bone"),
        limb([(0.1010, 0.0100, 0.0480), (0.1020, 0.0480, 0.0240)], [0.0200, 0.0220], "foot_L", "bone", melt=0.012),
        limb([(0.1000, -0.0100, 0.0580), (0.1000, -0.0560, 0.0440)], [(0.0220, 0.0170), (0.0290, 0.0130)], "foot_L", "bone", melt=0.014),
    ]
    for number, across in enumerate((-0.026, -0.011, 0.003, 0.016, 0.028)):
        thick = 1.35 if number == 0 else 1.0
        back = 0.010 * max(number - 1, 0)
        root, ball_of, tip = (0.1000 + 0.75 * across, -0.0560, 0.0420), (0.1000 + across, -0.1180 + back, 0.0170), (0.1000 + 1.08 * across, -0.1700 + 1.5 * back, 0.0090)
        forms += [
            limb([root, (0.1000 + 0.86 * across, -0.0870 + 0.5 * back, 0.0330), ball_of], [0.0072 * thick, 0.0054 * thick, 0.0088 * thick], "foot_L", "bone", rounds=3),
            limb([ball_of, (0.1000 + 1.04 * across, -0.1440 + 1.25 * back, 0.0170), tip], [0.0080 * thick, 0.0060 * thick, 0.0062 * thick], "foot_L", "bone", rounds=3),
        ]
    return [trimmed(form, (0, 0, 0.0005), (0, 0, -1)) for form in both(*forms)]


def attention(points: np.ndarray) -> np.ndarray:
    face = rise(np.linalg.norm((points - (0, -0.080, 1.605)) / (0.075, 0.060, 0.085), axis=-1), 1.25, 0.85)
    head = rise(points[:, 2], 1.50, 1.53)
    return 1 + 0.35 * head + 1.0 * face


def figure() -> Figure:
    paints = {"bone": bone, "skull": skull_bone, "socket": socket, "burning": burning, "hollow": hollow, "teeth": teeth, "steel": steel, "brass": brass, "strap": strap, "boards": boards(SHIELD_AT, SHIELD_WAY, 0.8)}
    body = "Skeleton_Body"

    def bones(forms: list[Form], step: float, triangles: int) -> Piece:
        """Bones that each move whole."""
        return Piece(Clay([shaped(form, lambda points: STOUT, STOUT) for form in forms]), body, step, triangles, stiff=True)

    pieces = [
        Piece(Clay(skull()), body, 0.0026, 1500, stiff=True),
        Piece(Clay(jaw()), body, 0.0024, 380, stiff=True),
        bones([*vertebrae(), *rib_cage(), *shoulders()], 0.0030, 2700),
        bones(pelvis(), 0.0034, 480),
        bones(upper_arms(), 0.0034, 200),
        bones(forearms(), 0.0030, 260),
        *[bones(bony_fist(wrist, DOWN, FORWARD, f"hand_{side}", "bone", side == "L"), 0.0024, 440) for side, wrist in WRISTS.items()],
        bones(thighs(), 0.0036, 280),
        bones(shins(), 0.0034, 320),
        bones(feet(), 0.0030, 520),
        Piece(Clay(round_shield(SHIELD_AT, SHIELD_WAY, grip_middle(WRISTS["L"], DOWN), "shield_L")), "Shield", 0.0045, 560),
    ]
    return Figure(pieces, paints, attention=attention)
