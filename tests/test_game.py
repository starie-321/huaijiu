import json
from engine.game import Game
from engine import api
from tests.helpers import bot_item, play_day


def test_full_day_bot_reaches_ledger():
    g = Game(seed=1)
    led = play_day(g, restock=False)
    assert g.phase == "ledger"
    assert led["sales"] > 0 and led["reputation"] >= 3.0, led


def test_snapshot_shape():
    g = Game(seed=2)
    g.act({"type": "start_day"})
    for _ in range(200):
        s = g.step(0.5)
    for key in ("phase", "day", "minute", "clock_text", "mood", "money", "reputation", "loan",
                "paused", "towkay_busy", "tables", "queue", "customers", "orders", "helpers",
                "stock", "prices", "ledger", "fx", "sold_out", "stock_cost", "price_defaults"):
        assert key in s, key
    json.dumps(s)


def test_idle_day_loses_reputation():
    g = Game(seed=1)
    g.act({"type": "start_day"})
    while g.phase == "open":
        g.step(1.0)
    assert g.ledger["rep_change"] < 0


def test_wrong_phase():
    g = Game()
    r = g.act({"type": "serve", "order_id": 1, "drink": {"base": "kopi"}, "food": None, "quality": 1})
    assert r["ok"] is False and r["error"] == "wrong_phase"
    assert g.act({"type": "nonsense"})["error"] == "unknown_action"


def first_order(g):
    g.act({"type": "start_day"})
    for _ in range(2000):
        s = g.step(0.5)
        if s["orders"]:
            return s["orders"][0]
    raise AssertionError("no order")


def test_out_of_stock_serve_rejected():
    g = Game(seed=4)
    o = first_order(g)
    for k in g.econ.stock:
        g.econ.stock[k] = 0
    r = g.act({"type": "serve", "order_id": o["id"], **bot_item(o), "quality": 1.0})
    assert r["error"] == "out_of_stock"
    assert any(o2["id"] == o["id"] for o2 in r["snapshot"]["orders"])


def test_bad_serve_payload():
    g = Game(seed=4)
    o = first_order(g)
    r = g.act({"type": "serve", "order_id": o["id"], "drink": {"base": "bubble"}, "food": None, "quality": 1})
    assert r["error"] == "bad_item"


def test_towkay_busy_blocks_serve():
    g = Game(seed=4)
    o = first_order(g)
    g.shop.tables[5].dirty = True
    assert g.act({"type": "clear_table", "table_id": 5})["ok"]
    r = g.act({"type": "serve", "order_id": o["id"], **bot_item(o), "quality": 1.0})
    assert r["error"] == "towkay_busy"
    for _ in range(9):
        s = g.step(0.5)
    assert not g.shop.tables[5].dirty
    assert any(f["type"] == "table_cleared" for f in s["fx"]) or g.towkay_busy == 0
    if any(x["id"] == o["id"] for x in s["orders"]):
        assert g.act({"type": "serve", "order_id": o["id"], **bot_item(o), "quality": 1.0})["ok"]


def test_clear_clean_table_rejected():
    g = Game(seed=4)
    g.act({"type": "start_day"})
    assert g.act({"type": "clear_table", "table_id": 0})["error"] == "not_dirty"


def test_save_roundtrip():
    g = Game(seed=5)
    play_day(g)
    g.act({"type": "next_day"})
    h = Game.from_save(json.loads(json.dumps(g.to_save())))
    a, b = g.snapshot(), h.snapshot()
    for k in ("money", "stock", "day", "reputation", "loan", "prices", "phase"):
        assert a[k] == b[k], k
    assert len(h.staff.helpers) == len(g.staff.helpers)


def test_bad_save_rejected():
    for bad in ('{"version":99}', "not json", '{"version":1}', "[]"):
        r = json.loads(api.load(bad))
        assert r["ok"] is False and r["error"] == "bad_save"


def test_api_json_strings():
    s = api.new_game(3)
    assert isinstance(s, str)
    assert json.loads(api.step(0.1))["phase"] == "briefing"
    r = json.loads(api.act(json.dumps({"type": "start_day"})))
    assert r["ok"] and r["snapshot"]["phase"] == "open"
    assert json.loads(api.load(api.save()))["ok"] is True
    assert json.loads(api.act("garbage"))["error"] == "bad_action"


def test_paused_freezes_clock():
    g = Game()
    g.act({"type": "start_day"})
    g.act({"type": "pause", "value": True})
    m = g.clock.minute
    g.step(1)
    g.step(1)
    assert g.clock.minute == m
    g.act({"type": "pause", "value": False})
    g.step(1)
    assert g.clock.minute > m


def test_borrow_and_buy_in_ledger():
    g = Game(seed=1)
    assert g.act({"type": "borrow", "cents": 1000})["ok"]
    assert g.act({"type": "buy_stock", "item": "coffee", "qty": 5})["ok"]
    assert g.act({"type": "set_price", "key": "kopi", "cents": 70})["ok"]
    assert g.act({"type": "buy_stock", "item": "coffee", "qty": 10**6})["error"] == "not_enough_money"


def test_unknown_forced_event_ignored():
    s = json.loads(api.new_game(1, "zombies"))
    assert s["event"] is None or s["event"]["id"] != "zombies"
    s = json.loads(api.new_game(1, "rain"))
    assert s["event"]["id"] == "rain"


def test_milestone_once_and_celebration():
    from engine.game import Game
    g = Game(seed=1)
    g.econ.reputation = 5.0
    g.act({"type": "start_day"})
    g.econ.day["bonus_rep"] = 1.0
    g.clock.minute = 1079.9
    s = g.step(1.0)
    assert s["milestone"] == "kopitiam_of_the_year"
    assert any(f["type"] == "milestone" for f in s["fx"])
    g.act({"type": "next_day"})
    s = g.snapshot()
    assert s["event"]["id"] == "celebration" and s["milestone"] is None
    g.econ.reputation = 5.0
    g.act({"type": "start_day"})
    g.econ.day["bonus_rep"] = 1.0
    g.clock.minute = 1079.9
    s = g.step(1.0)
    assert g.econ.reputation == 5.0 and s["milestone"] is None
    g2 = Game.from_save(g.to_save())
    assert g2.milestone_done


def test_celebration_survives_reload_and_shows_tomorrow():
    from engine.game import Game
    g = Game(seed=1)
    g.econ.reputation = 5.0
    g.act({"type": "start_day"})
    g.econ.day["bonus_rep"] = 1.0
    g.clock.minute = 1079.9
    s = g.step(1.0)
    assert s["tomorrow_event"]["id"] == "celebration"
    assert s["calendar"][1]["event"]["id"] == "celebration"
    g.act({"type": "next_day"})
    g2 = Game.from_save(g.to_save())  # saved on the celebration morning
    assert g2.snapshot()["event"]["id"] == "celebration"


def test_api_act_before_new_game():
    import importlib
    from engine import api as a
    a = importlib.reload(a)
    r = json.loads(a.act('{"type": "start_day"}'))
    assert r["ok"] is False and r["error"] == "no_game"


def test_drink_goes_to_a_matching_order_when_target_differs():
    from engine.game import Game
    from engine.customers import Order
    from engine.menu import parse_lingo
    g = Game(seed=1)
    g.act({"type": "start_day"})
    pa = g.shop.spawn_party("uncle", 1, ["A"], force=True)
    pb = g.shop.spawn_party("uncle", 1, ["B"], force=True)
    a = g.shop.customers[g.shop.parties[pa][0]]
    b = g.shop.customers[g.shop.parties[pb][0]]
    for i, c in enumerate((a, b)):
        g.shop.queue.remove(c.party_id)
        c.state, c.table, c.seat = "seated", i, 0
        g.shop.tables[i].party.append(c.id)
    g.shop.orders = {900: Order(900, a.id, parse_lingo("Teh"), 0), 901: Order(901, b.id, parse_lingo("Kopi-O"), 0)}
    r = g.act({"type": "serve", "order_id": 900, "drink": parse_lingo("Kopi-O").to_dict(), "quality": 1.0})
    assert r["ok"] and 901 not in g.shop.orders and 900 in g.shop.orders
    assert a.patience == 1.0  # the targeted customer was not penalised
    # no match anywhere: still a wrong serve
    r = g.act({"type": "serve", "order_id": 900, "drink": parse_lingo("Milo").to_dict(), "quality": 1.0})
    assert r["error"] == "wrong_item"


def test_served_ok_carries_delivery_details():
    # the 3D runner needs the table, item and score to carry the right thing and show a reaction
    g = Game(seed=3)
    g.act({"type": "start_day"})
    for _ in range(2000):
        s = g.step(0.5)
        if s["orders"]:
            break
    o = s["orders"][0]
    assert ("drink" in o and "food" in o) and (o["drink"] is not None) == (o["item"] == "drink")
    r = g.act({"type": "serve", "order_id": o["id"], **bot_item(o), "quality": 1.0})
    f = next(x for x in r["snapshot"]["fx"] if x["type"] == "served_ok")
    assert f["kind"] == o["item"] and f["table"] is not None and 0 <= f["score"] <= 1
    assert f["item"] == (o["drink"]["base"] if o["drink"] else o["food"])
    c = next(c for c in r["snapshot"]["customers"] if c["id"] == o["customer_id"])
    assert "dish" in c and "dish_pending" in c
