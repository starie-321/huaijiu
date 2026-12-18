import pytest
from engine.economy import Economy, START_MONEY, STOCK_COST
from engine.menu import Drink


def test_consume_and_can_make():
    e = Economy()
    e.stock["coffee"] = 0
    assert not e.can_make(Drink("kopi")) and e.can_make(Drink("teh"))
    assert e.consume(Drink("kopi")) is False
    before = dict(e.stock)
    assert e.consume(Drink("teh", temp="iced")) is True
    assert e.stock["tea"] == before["tea"] - 1 and e.stock["ice"] == before["ice"] - 1


def test_charge_and_tip():
    e = Economy()
    got = e.charge(Drink("kopi", temp="iced"), 0.9)
    assert 80 <= got <= 90 and e.money == START_MONEY + got
    assert e.day["sales"] == 70 and e.day["tips"] == got - 70
    assert e.charge("kaya_toast", 0.5) == 120


def test_waste_records_cost():
    e = Economy()
    e.waste(Drink("kopi", "none", "none"))
    assert e.day["wastage"] == STOCK_COST["coffee"]


def test_buy_insufficient_money():
    e = Economy()
    e.money = 5
    assert e.buy("milo", 1) == "not_enough_money"
    assert e.money == 5
    assert e.buy("caviar", 1) == "unknown_item"
    assert e.buy("coffee", 0) == "bad_qty"


def test_money_never_negative_from_buy():
    e = Economy()
    e.money = 100
    while e.buy("coffee", 1) is None:
        pass
    assert e.money >= 0 and e.money < STOCK_COST["coffee"]


def test_borrow_rules():
    e = Economy()
    assert e.borrow(1500) == "bad_amount"
    assert e.borrow(6000) == "loan_limit"
    assert e.borrow(1000) is None
    assert e.loan == 1100 and e.money == START_MONEY + 1000


def test_close_day_repays_and_rep():
    e = Economy()
    e.borrow(1000)
    e.charge(Drink("kopi"), 1.0)
    e.record_customer(1.0)
    e.record_customer(1.0)
    s = e.close_day(wages=0)
    assert s["rep_change"] == pytest.approx(0.3 - 0.1)  # satisfaction gain is capped at +0.3
    assert s["loan_repaid"] == min(1100, s["profit"] // 4)
    assert e.loan == 1100 - s["loan_repaid"]
    assert e.day["sales"] == 0  # reset


def test_idle_day_loses_rep_and_clamps():
    e = Economy()
    e.reputation = 1.0
    s = e.close_day(wages=300)
    assert s["rep_change"] < 0 and e.reputation == 1.0
    assert s["profit"] == -300


def test_price_bounds_and_factor():
    e = Economy()
    assert e.set_price("kopi", 20) == "out_of_range"
    assert e.set_price("kopi", 200) == "out_of_range"
    assert e.set_price("nope", 60) == "unknown_item"
    assert e.set_price("kopi", 90) is None
    assert e.price_factor(Drink("kopi")) == pytest.approx(0.8)
    e.set_price("kopi", 120)
    assert e.price_factor(Drink("kopi")) == pytest.approx(0.6)
    assert e.price_factor(Drink("teh")) == 1.0


def test_angry_share_penalty():
    e = Economy()
    for _ in range(7):
        e.record_customer(1.0)
    for _ in range(3):
        e.record_angry()
    s = e.close_day(wages=0)
    from engine.economy import ANGRY_PENALTY, SAT_BASELINE, SAT_WEIGHT
    assert s["rep_change"] == pytest.approx(min(0.3, (1.0 - SAT_BASELINE) * SAT_WEIGHT) - ANGRY_PENALTY * 0.3)
