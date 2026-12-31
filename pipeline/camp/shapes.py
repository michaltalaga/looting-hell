"""Every model of the camp, by its file's name. A building's has its level at its end."""
from collections.abc import Callable

import altarpiece
import anvil_work
import bridge
import cemetery
import customs
import forge
import gate
import gathering
import lodging
import loot
import measuring
import notice
import peel
import plots
import relics
import sick
import soldiers
import spoils
import stray
import tavern
import watch
from part import Prop

SHAPES: dict[str, Callable[[], Prop]] = {
    "gate-of-hell": gate.gate,
    "bridge": bridge.bridge,
    "bonesetters-tent-1": sick.bonesetter_1,
    "bonesetters-tent-2": sick.bonesetter_2,
    "bell-of-alarms-1": watch.bell_tower_1,
    "bell-of-alarms-2": watch.bell_tower_2,
    "gaping-jaw-1": tavern.gaping_jaw_1,
    "gaping-jaw-2": tavern.gaping_jaw_2,
    "gaping-jaw-3": tavern.gaping_jaw_3,
    "cauldron-forge-1": forge.forge_1,
    "cauldron-forge-2": forge.forge_2,
    "cauldron-forge-3": forge.forge_3,
    "fences-stall-1": loot.fence_1,
    "fences-stall-2": loot.fence_2,
    "reliquary-1": altarpiece.reliquary_1,
    "reliquary-2": altarpiece.reliquary_2,
    "sutlers-wagon-1": soldiers.sutler_1,
    "sutlers-wagon-2": soldiers.sutler_2,
    "tent-lines-1": soldiers.tents_1,
    "tent-lines-2": soldiers.tents_2,
    "drill-yard-1": soldiers.drill_1,
    "drill-yard-2": soldiers.drill_2,
    "empty-plot": plots.empty_plot,
    "building-site": plots.building_site,
    "tap-house": soldiers.tap_house,
    "plunder": loot.plunder,
    "long-table": gathering.long_table,
    "bench": gathering.seat,
    "dice-barrel": gathering.dice_barrel,
    "sickbed": gathering.sickbed,
    "bolster": gathering.bolster,
    "stretcher": sick.stretcher,
    "rope": sick.let_down_by,
    **peel.SHAPES,
    **measuring.SHAPES,
    "kegs": gathering.kegs,
    "whetstone": gathering.whetstone,
    "mission-board": gathering.mission_board,
    "permit-notice": notice.notice,
    "customs-desk": customs.customs_desk,
    "tally-board": gathering.tally_board,
    **cemetery.GRAVES,
    **anvil_work.HOT,
    **anvil_work.COLD,
    "tenants-cage": lodging.tenants_cage,
    "war-chest": spoils.war_chest,
    "toe-reliquary": relics.toe_reliquary,
    "arrow-reliquary": relics.arrow_reliquary,
    "bell-reliquary": relics.bell_reliquary,
    "candle-reliquary": relics.candle_reliquary,
    "tongs-reliquary": relics.tongs_reliquary,
    "arm-reliquary": relics.arm_reliquary,
    "feather-reliquary": relics.feather_reliquary,
    "coals-reliquary": relics.coals_reliquary,
    "lead-cloak": spoils.lead_cloak,
    "ledger-page": spoils.ledger_page,
    **stray.SHAPES,
}
