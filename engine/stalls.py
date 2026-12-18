"""Hawker stalls renting space in the kopitiam: they pay rent and draw a crowd."""
from __future__ import annotations

STALLS = {
    "chicken_rice": {"name": "Chicken Rice", "rent": 800, "draw": 1.15, "color": "#d7322b"},
    "char_kway_teow": {"name": "Char Kway Teow", "rent": 700, "draw": 1.10, "color": "#1f6b4f"},
    "popiah": {"name": "Popiah", "rent": 500, "draw": 1.05, "color": "#2f6fb0"},
    "satay": {"name": "Satay", "rent": 1000, "draw": 1.20, "color": "#b5651d"},
}
START_STALLS = ("chicken_rice", "char_kway_teow", "popiah")
DISH_CHANCE = 0.45      # chance a seated customer also orders a dish from a hawker stall
COOK_MIN = (8.0, 14.0)  # game minutes for the hawker to cook and carry it over
DISH_CUT = 40           # cents the towkay keeps from each stall dish sold in the shop
SLOTS = 4


def _product(stalls) -> float:
    p = 1.0
    for s in stalls:
        if s:
            p *= STALLS[s]["draw"]
    return p


BASE_DRAW = _product(START_STALLS)


def draw(stalls) -> float:
    """Arrival multiplier relative to the starting line-up (which is the 1.0 baseline)."""
    return _product(stalls) / BASE_DRAW


def rent(stalls) -> int:
    return sum(STALLS[s]["rent"] for s in stalls if s)
