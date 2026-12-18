from engine.game import Game
from engine.stalls import STALLS, START_STALLS


def test_start_and_rent_income():
    g = Game(seed=1)
    assert g.stalls == list(START_STALLS) + [None]
    assert g.snapshot()["stalls"]["slots"] == g.stalls
    g.act({"type": "start_day"})
    g.clock.minute = 1079.9
    g.step(1.0)
    rent = sum(STALLS[s]["rent"] for s in START_STALLS)
    assert g.ledger["income"] == rent


def test_draw_multiplies_arrivals():
    g = Game(seed=1)
    g.act({"type": "start_day"})
    assert abs(g.shop.mods.get("arrival", 1.0) - 1.0) < 1e-9  # starting stalls are the baseline
    g2 = Game(seed=1)
    g2.econ.money = 10_000_00
    g2.act({"type": "buy_upgrade", "id": "stall_slot_4"})
    assert g2.act({"type": "rent_stall", "slot": 3, "stall": "satay"})["ok"]
    g2.act({"type": "start_day"})
    assert abs(g2.shop.mods["arrival"] - STALLS["satay"]["draw"]) < 1e-9


def test_rent_stall_errors_and_swap():
    g = Game(seed=1)
    assert g.act({"type": "rent_stall", "slot": 3, "stall": "satay"})["error"] == "locked"
    assert g.act({"type": "rent_stall", "slot": 9, "stall": "satay"})["error"] == "bad_slot"
    assert g.act({"type": "rent_stall", "slot": 0, "stall": "laksa"})["error"] == "unknown_stall"
    assert g.act({"type": "rent_stall", "slot": 0, "stall": "popiah"})["error"] == "in_use"
    assert g.act({"type": "rent_stall", "slot": 2, "stall": "satay"})["ok"]
    assert g.stalls[2] == "satay"
    assert g.act({"type": "rent_stall", "slot": 2, "stall": None})["ok"]
    assert g.stalls[2] is None


def test_event_arrival_mod_combines_with_draw():
    g = Game(seed=1, force_event="rain")
    g.econ.money = 10_000_00
    g.act({"type": "rent_stall", "slot": 2, "stall": None})
    g.act({"type": "start_day"})
    assert abs(g.shop.mods["arrival"] - 1.5 * (1 / STALLS["popiah"]["draw"])) < 1e-9
