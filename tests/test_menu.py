import random
import pytest
from engine.menu import (Drink, to_lingo, parse_lingo, score, ingredients,
                         price_of, DEFAULT_PRICES, random_drink)


@pytest.mark.parametrize("d,s", [
    (Drink("kopi"), "Kopi"),
    (Drink("kopi", "none", "none"), "Kopi-O kosong"),
    (Drink("kopi", "evaporated", "less", "iced"), "Kopi-C siew dai peng"),
    (Drink("teh", "condensed", "more"), "Teh ga dai"),
    (Drink("milo", temp="iced"), "Milo peng"),
    (Drink("yuanyang", sugar="less"), "Yuan Yang siew dai"),
])
def test_lingo_roundtrip(d, s):
    assert to_lingo(d) == s
    assert parse_lingo(s) == d


def test_si_synonym_and_case():
    assert parse_lingo("teh si kosong") == Drink("teh", "evaporated", "none")


def test_parse_rejects_garbage():
    with pytest.raises(ValueError):
        parse_lingo("bubble tea")
    with pytest.raises(ValueError):
        parse_lingo("Milo-O")


def test_all_random_drinks_roundtrip():
    r = random.Random(1)
    for _ in range(300):
        d = random_drink(r)
        assert parse_lingo(to_lingo(d)) == d


def test_score():
    o = Drink("kopi", "evaporated", "less", "iced")
    assert score(o, o, 0.9) == 0.9
    assert score(o, Drink("kopi"), 1.0) == 0.0
    assert score("kaya_toast", "kaya_toast", 1.4) == 1.0


def test_ingredients_and_price():
    assert ingredients(Drink("yuanyang", temp="iced")) == {"coffee": 1, "tea": 1, "condensed": 1, "sugar": 1, "ice": 1}
    assert ingredients(Drink("kopi", "none", "none")) == {"coffee": 1}
    assert ingredients("kaya_toast") == {"bread": 2, "kaya": 1}
    assert price_of(Drink("kopi", temp="iced"), DEFAULT_PRICES) == 70
    assert price_of("kaya_toast", DEFAULT_PRICES) == 120
