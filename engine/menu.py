"""Drinks, food, kopitiam lingo, recipes and prices."""
from __future__ import annotations

from dataclasses import dataclass, asdict

BASES = ("kopi", "teh", "milo", "yuanyang")
MILKS = ("condensed", "none", "evaporated")
SUGARS = ("normal", "less", "more", "none")
TEMPS = ("hot", "iced")
NO_MILK_CHOICE = ("milo", "yuanyang")

BASE_NAMES = {"kopi": "Kopi", "teh": "Teh", "milo": "Milo", "yuanyang": "Yuan Yang"}
MILK_SUFFIX = {"condensed": "", "none": "-O", "evaporated": "-C"}
SUGAR_WORDS = {"normal": "", "less": "siew dai", "more": "ga dai", "none": "kosong"}

FOODS = ("kaya_toast", "soft_eggs")
FOOD_NAMES = {"kaya_toast": "Kaya toast set", "soft_eggs": "Soft-boiled eggs", "mooncake": "Mooncake"}

DEFAULT_PRICES = {"kopi": 60, "teh": 60, "milo": 80, "yuanyang": 70,
                  "iced_extra": 10, "kaya_toast": 120, "soft_eggs": 80}


@dataclass(frozen=True)
class Drink:
    base: str
    milk: str = "condensed"
    sugar: str = "normal"
    temp: str = "hot"

    def __post_init__(self):
        if (self.base not in BASES or self.milk not in MILKS
                or self.sugar not in SUGARS or self.temp not in TEMPS):
            raise ValueError(f"invalid drink {self!r}")
        if self.base in NO_MILK_CHOICE and self.milk != "condensed":
            raise ValueError(f"{self.base} has no milk choice")

    def to_dict(self) -> dict:
        return asdict(self)


Item = "Drink | str"


def to_lingo(d: Drink) -> str:
    parts = [BASE_NAMES[d.base] + MILK_SUFFIX[d.milk], SUGAR_WORDS[d.sugar],
             "peng" if d.temp == "iced" else ""]
    return " ".join(p for p in parts if p)


def parse_lingo(s: str) -> Drink:
    text = " ".join(s.strip().lower().replace("-", " - ").split())
    text = text.replace(" - ", "-").replace("- ", "-").replace(" -", "-")
    words = text.split()
    if not words:
        raise ValueError("empty order")
    base = None
    if words[:2] == ["yuan", "yang"]:
        base, words = "yuanyang", words[2:]
        head_suffix = ""
    else:
        head, _, head_suffix = words[0].partition("-")
        words = words[1:]
        for key, name in BASE_NAMES.items():
            if name.lower() == head:
                base = key
        if base is None:
            raise ValueError(f"unknown base in {s!r}")
    milk = "condensed"
    if head_suffix:
        milk = {"o": "none", "c": "evaporated"}.get(head_suffix)
        if milk is None:
            raise ValueError(f"unknown milk in {s!r}")
    if words and words[0] == "si":
        if milk != "condensed":
            raise ValueError(f"conflicting milk in {s!r}")
        milk, words = "evaporated", words[1:]
    sugar = "normal"
    rest = " ".join(words)
    for key, word in SUGAR_WORDS.items():
        if word and (rest == word or rest.startswith(word + " ")):
            sugar, rest = key, rest[len(word):].strip()
            break
    temp = "hot"
    if rest == "peng":
        temp, rest = "iced", ""
    if rest:
        raise ValueError(f"cannot understand {rest!r} in {s!r}")
    return Drink(base, milk, sugar, temp)


def item_text(item) -> str:
    return to_lingo(item) if isinstance(item, Drink) else FOOD_NAMES.get(item, item)


def price_of(item, prices: dict) -> int:
    if isinstance(item, Drink):
        return prices[item.base] + (prices["iced_extra"] if item.temp == "iced" else 0)
    return prices[item]


RECIPES = {"kopi": {"coffee": 1}, "teh": {"tea": 1}, "yuanyang": {"coffee": 1, "tea": 1},
           "milo": {"milo": 1}, "kaya_toast": {"bread": 2, "kaya": 1}, "soft_eggs": {"eggs": 2},
           "mooncake": {}}


def ingredients(item) -> dict:
    if not isinstance(item, Drink):
        return dict(RECIPES[item])
    need = dict(RECIPES[item.base])
    if item.milk != "none":
        need[item.milk] = 1
    if item.sugar in ("normal", "less"):
        need["sugar"] = 1
    elif item.sugar == "more":
        need["sugar"] = 2
    if item.temp == "iced":
        need["ice"] = 1
    return need


def score(order, made, quality: float) -> float:
    if order != made:
        return 0.0
    return max(0.0, min(1.0, float(quality)))


def random_drink(rng) -> Drink:
    base = rng.choices(BASES, weights=(5, 4, 1.5, 1))[0]
    milk = "condensed" if base in NO_MILK_CHOICE else rng.choices(MILKS, weights=(4, 3, 3))[0]
    sugar = rng.choices(SUGARS, weights=(4, 3, 1, 2))[0]
    temp = rng.choices(TEMPS, weights=(3, 2))[0]
    return Drink(base, milk, sugar, temp)


def drink_from_dict(d: dict) -> Drink:
    return Drink(d["base"], d.get("milk", "condensed"), d.get("sugar", "normal"), d.get("temp", "hot"))
