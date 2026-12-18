from engine.game import Game
from engine.upgrades import UPGRADES
from engine.staff import MAX_HELPERS
from engine.menu import parse_lingo
from tests.helpers import play_day


def rich(seed=1):
    g = Game(seed=seed)
    g.econ.money = 10_000_00
    return g


def buy(g, uid):
    return g.act({"type": "buy_upgrade", "id": uid})


def test_catalogue_and_errors():
    assert set(UPGRADES) == {"extra_table_1", "extra_table_2", "second_kettle", "radio", "bird_cages",
                             "fridge", "stall_slot_4", "signboard", "tiles"}
    g = Game(seed=1)
    g.econ.money = 0
    assert buy(g, "radio")["error"] == "not_enough_money"
    assert buy(g, "nope")["error"] == "unknown"
    g.econ.money = 10_000_00
    m = g.econ.money
    r = buy(g, "radio")
    assert r["ok"] and "radio" in r["snapshot"]["upgrades"]
    assert g.econ.money == m - UPGRADES["radio"]["cost"]
    assert buy(g, "radio")["error"] == "owned"


def test_buy_upgrade_phases():
    g = rich()
    g.act({"type": "start_day"})
    assert buy(g, "radio")["error"] == "wrong_phase"


def test_extra_tables_in_order():
    g = rich()
    assert buy(g, "extra_table_2")["error"] == "needs_extra_table_1"
    buy(g, "extra_table_1")
    assert len(g.snapshot()["tables"]) == 7
    buy(g, "extra_table_2")
    assert len(g.snapshot()["tables"]) == 8
    g.act({"type": "start_day"})
    assert len(g.shop.tables) == 8


def test_signboard_and_tiles_rep_once():
    g = rich()
    r0 = g.econ.reputation
    buy(g, "signboard")
    assert abs(g.econ.reputation - (r0 + 0.2)) < 1e-9
    buy(g, "tiles")
    assert abs(g.econ.reputation - (r0 + 0.3)) < 1e-9
    buy(g, "tiles")
    assert abs(g.econ.reputation - (r0 + 0.3)) < 1e-9


def test_radio_and_cages_satisfaction_and_stay():
    g = rich()
    buy(g, "radio")
    buy(g, "bird_cages")
    g.act({"type": "start_day"})
    assert g.shop.mods["sat_bonus"] == 0.05
    pid = g.shop.spawn_party("uncle", 1, ["U"], force=True)
    c = g.shop.customers[g.shop.parties[pid][0]]
    assert 30 * 1.2 <= c.stay <= 60 * 1.2
    # score bonus: radio +0.05, uncle cages +0.05, capped at 1
    g.shop.queue.remove(pid)
    c.state, c.table, c.seat, c.patience = "seated", 0, 0, 1.0
    from engine.customers import Order
    d = parse_lingo("Kopi")
    g.shop.orders[999] = Order(999, c.id, d, 0)
    g.shop.serve(999, d, 0.5)
    assert abs(c.scores[-1] - 0.6) < 1e-9


def test_second_kettle_snapshot_pour_speed():
    g = rich()
    assert g.snapshot()["pour_speed"] == 1.0
    buy(g, "second_kettle")
    assert g.snapshot()["pour_speed"] == 1.3


def test_fridge_ice_and_overnight_spoilage():
    g = rich()
    g.econ.stock["bread"] = 40
    g.econ.stock["ice"] = 500
    play_day(g, restock=False)
    led = g.ledger
    assert g.econ.stock["ice"] == 0 and led["spoiled"]["ice"] > 0
    g2 = rich()
    ice0 = g2.econ.stock["ice"]
    buy(g2, "fridge")
    assert g2.econ.stock["ice"] == ice0 + 40
    play_day(g2, restock=False)
    assert g2.econ.stock["ice"] > 0 and g2.ledger["spoiled"].get("ice", 0) == 0


def test_bread_loses_quarter_overnight():
    g = rich()
    g.econ.stock["bread"] = 0
    g.act({"type": "start_day"})
    g.econ.stock["bread"] = 40
    g.clock.minute = 1079.9
    g.step(1.0)
    assert g.phase == "ledger"
    assert g.econ.stock["bread"] == 30 and g.ledger["spoiled"]["bread"] == 10


def test_hire_fire_limits():
    g = Game(seed=1)
    assert g.staff.count == 1
    for _ in range(MAX_HELPERS - 1):
        assert g.act({"type": "hire"})["ok"]
    assert g.act({"type": "hire"})["error"] == "max_helpers"
    for _ in range(MAX_HELPERS):
        assert g.act({"type": "fire"})["ok"]
    assert g.act({"type": "fire"})["error"] == "no_helpers"
    assert g.snapshot()["helper_count"] == 0


def test_upgrades_saved():
    g = rich()
    buy(g, "radio"); buy(g, "extra_table_1"); buy(g, "stall_slot_4")
    g.act({"type": "rent_stall", "slot": 3, "stall": "satay"})
    g2 = Game.from_save(g.to_save())
    assert set(g2.upgrades) == {"radio", "extra_table_1", "stall_slot_4"}
    assert len(g2.shop.tables) == 7
    assert g2.stalls == ["chicken_rice", "char_kway_teow", "popiah", "satay"]


def test_old_save_without_upgrades_loads():
    g = Game(seed=1)
    d = g.to_save()
    for k in ("upgrades", "stalls", "milestone"):
        d.pop(k, None)
    g2 = Game.from_save(d)
    assert g2.upgrades == [] and g2.stalls[:3] == ["chicken_rice", "char_kway_teow", "popiah"]
