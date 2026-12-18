"""One-off shop upgrades bought after closing."""
from __future__ import annotations

UPGRADES = {
    "extra_table_1": {"name": "Extra table", "cost": 15000, "desc": "+1 table for more customers."},
    "extra_table_2": {"name": "Another table", "cost": 25000, "desc": "+1 more table.", "needs": "extra_table_1"},
    "second_kettle": {"name": "Second kettle", "cost": 20000, "desc": "Pour 30% faster."},
    "radio": {"name": "Rediffusion radio", "cost": 12500, "desc": "Customers +5% happier. Plays old songs."},
    "bird_cages": {"name": "Bird cages", "cost": 10000, "desc": "Uncles stay longer and are happier."},
    "fridge": {"name": "Ice fridge", "cost": 30000, "desc": "+40 ice now, and ice no longer melts overnight."},
    "stall_slot_4": {"name": "Fourth stall slot", "cost": 40000, "desc": "Rent a fourth hawker stall."},
    "signboard": {"name": "New signboard", "cost": 17500, "desc": "+0.2 reputation."},
    "tiles": {"name": "New floor tiles", "cost": 22500, "desc": "+0.1 reputation."},
}
REP_BONUS = {"signboard": 0.2, "tiles": 0.1}
FRIDGE_ICE = 40
POUR_SPEED = 1.3
RADIO_SAT = 0.05
CAGE_SAT = 0.05
CAGE_STAY = 1.2


def shop_mods(owned) -> dict:
    """Shop mods contributed by owned upgrades (applied every day)."""
    m = {}
    if "radio" in owned:
        m["sat_bonus"] = RADIO_SAT
    if "bird_cages" in owned:
        m["kind_sat"] = {"uncle": CAGE_SAT}
        m["kind_stay"] = {"uncle": CAGE_STAY}
    return m


def table_count(owned) -> int:
    return 6 + ("extra_table_1" in owned) + ("extra_table_2" in owned)
