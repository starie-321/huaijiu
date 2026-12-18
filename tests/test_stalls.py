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


def _seat(g, kind="uncle"):
    pid = g.shop.spawn_party(kind, 1, ["X"], force=True)
    return g.shop.customers[g.shop.parties[pid][0]]


def test_customers_order_stall_dishes_which_are_delivered_and_paid():
    from engine.stalls import DISH_CUT, COOK_MIN
    g = Game(seed=3)
    g.act({"type": "start_day"})
    orders, delivered = 0, 0
    while g.phase == "open":
        s = g.step(0.5)
        for f in s["fx"]:
            if f["type"] == "dish_ordered":
                orders += 1
                assert f["stall"] in g.stalls
            if f["type"] == "dish_delivered":
                delivered += 1
        for o in s["orders"]:
            if o["id"] in g.shop.orders:
                it = g.shop.orders[o["id"]].item
                item = {"drink": it.to_dict(), "food": None} if hasattr(it, "to_dict") else {"drink": None, "food": it}
                g.act({"type": "serve", "order_id": o["id"], **item, "quality": 1.0})
    assert orders > 10 and delivered > 0
    assert g.ledger["dishes"] == delivered
    assert g.ledger["income"] == sum(STALLS[s]["rent"] for s in START_STALLS) + DISH_CUT * delivered


def test_no_stalls_no_dishes():
    g = Game(seed=3)
    for i in range(3):
        g.act({"type": "rent_stall", "slot": i, "stall": None})
    g.act({"type": "start_day"})
    while g.phase == "open":
        s = g.step(0.5)
        assert not any(f["type"] == "dish_ordered" for f in s["fx"])


def test_customer_stays_until_dish_arrives_and_waiting_for_dish_drains_no_patience():
    g = Game(seed=3)
    g.act({"type": "start_day"})
    c = _seat(g)
    g.shop.queue.remove(c.party_id)
    c.state, c.table, c.seat = "served", 0, 0
    g.shop.tables[0].party.append(c.id)
    c.timer, c.dish, c.dish_timer = 0.5, "popiah", 30.0
    p0 = c.patience
    for _ in range(10):
        g.step(1.0)
    assert c.state == "served" and c.patience == p0  # still eating-wait, not leaving
    c.dish_timer = 0.1
    g.step(1.0)
    assert c.dish_timer is None  # delivered
    for _ in range(60):
        g.step(1.0)
    assert c.id not in g.shop.customers or g.shop.customers[c.id].state == "leaving"
