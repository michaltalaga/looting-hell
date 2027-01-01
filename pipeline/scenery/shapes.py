"""Every grim prop, by the name of its shape."""
from collections.abc import Callable

import camp_things
import carts
import fair
import farmhouse
import finds
import fire
import gate_doors
import goods
import graves
import homes
import papers
import relics
import springs
import tall_farmhouse
import wayhouses
import woods
import yard
from infernal import SHAPES as INFERNAL
from part import Prop
from planned import Plan

SHAPES: dict[str, Callable[[], Prop]] = {
    "grim_altarpiece": camp_things.altarpiece,
    "grim_arrow_on_cushion": relics.arrow_on_cushion,
    "grim_backpack": finds.backpack,
    "grim_arm_on_cushion": relics.arm_on_cushion,
    "grim_barrel": goods.barrel,
    "grim_bell_on_cushion": relics.bell_on_cushion,
    "grim_black_spring": springs.black_spring,
    "grim_blood_spring": springs.blood_spring,
    "grim_bread_oven": fire.bread_oven,
    "grim_broad_tree": woods.broad_tree,
    "grim_broken_cart": carts.broken_cart,
    "grim_broken_column": graves.broken_column,
    "grim_bush": woods.bush,
    "grim_candle_on_cushion": relics.candle_on_cushion,
    "grim_candlestick": finds.candlestick,
    "grim_cart": carts.cart,
    "grim_chair": goods.chair,
    "grim_chalice": finds.chalice,
    "grim_coffin": graves.coffin,
    "grim_coals_on_cushion": relics.coals_on_cushion,
    "grim_coin_chest": finds.coin_chest,
    "grim_cooks_cauldron": camp_things.cooks_cauldron,
    "grim_cottage": homes.cottage,
    "grim_crate": goods.crate,
    "grim_crooked_inn": wayhouses.crooked_inn,
    "grim_crooked_inn_top": wayhouses.crooked_inn_top,
    "grim_dead_tree": woods.dead_tree,
    "grim_door_leant": gate_doors.door_leant,
    "grim_door_lying": gate_doors.door_lying,
    "grim_farmhouse": farmhouse.farmhouse,
    "grim_farmhouse_door": farmhouse.farmhouse_door,
    "grim_farmhouse_top": farmhouse.farmhouse_top,
    "grim_ferrymans_bell": camp_things.ferrymans_bell,
    "grim_feather_on_cushion": relics.feather_on_cushion,
    "grim_fence": yard.fence,
    "grim_giants_jaw": camp_things.giants_jaw,
    "grim_haystack": yard.haystack,
    "grim_gate_leaf": gate_doors.gate_leaf,
    "grim_gate_leaf_wicket": gate_doors.gate_leaf_wicket,
    "grim_gate_of_hell": gate_doors.gate_of_hell,
    "grim_gate_wicket": gate_doors.gate_wicket,
    "grim_house": homes.house,
    "grim_iron_fence": yard.iron_fence,
    "grim_lamp_post": yard.lamp_post,
    "grim_laundry_line": fair.laundry_line,
    "grim_market_stall": carts.market_stall,
    "grim_mausoleum": graves.mausoleum,
    "grim_notarys_hand": papers.notarys_hand_on_cushion,
    "grim_notice_board": yard.notice_board,
    "grim_permit_form": papers.form_on_cushion,
    "grim_permit_seal": papers.seal_on_cushion,
    "grim_painting": finds.painting,
    "grim_pine": woods.pine,
    "grim_pitch_spring": springs.pitch_spring,
    "grim_puppet_booth": fair.puppet_booth,
    "grim_reliquary": goods.reliquary,
    "grim_rock": woods.rock,
    "grim_round_house": wayhouses.round_house,
    "grim_round_house_top": wayhouses.round_house_top,
    "grim_ruin": fire.ruin,
    "grim_stocks": yard.stocks,
    "grim_straw_dummy": yard.straw_dummy,
    "grim_strongbox": goods.strongbox,
    "grim_stump": woods.stump,
    "grim_table": goods.table,
    "grim_tall_farmhouse": tall_farmhouse.tall_farmhouse,
    "grim_tall_farmhouse_cellar": tall_farmhouse.tall_farmhouse_cellar,
    "grim_tall_farmhouse_top": tall_farmhouse.tall_farmhouse_top,
    "grim_tall_farmhouse_upper": tall_farmhouse.tall_farmhouse_upper,
    "grim_tall_house": homes.tall_house,
    "grim_tombstone": graves.tombstone,
    "grim_toe_on_cushion": relics.toe_on_cushion,
    "grim_tongs_on_cushion": relics.tongs_on_cushion,
    "grim_well": yard.well,
    **INFERNAL,
}

PLANS: dict[str, Plan] = {"grim_crooked_inn": wayhouses.INN, "grim_round_house": wayhouses.ROUND_HOUSE}
"""The houses built from a plan, which the rules' measures of them come from as well, by the shape of their lower half."""
