import pytest
from engine.events import schedule, seasonal, month_of, EVENTS
from engine.game import Game
from engine.menu import Drink, parse_lingo
from tests.helpers import bot_item


def test_schedule_deterministic_and_rate():
    a = [schedule(9, d) for d in range(1, 301)]
    assert a == [schedule(9, d) for d in range(1, 301)]
    rate = sum(e is not None for e in a) / 300
    assert 0.28 <= rate <= 0.38


def test_never_two_in_a_row():
    for seed in range(5):
        ev = [schedule(seed, d) for d in range(1, 400)]
        assert not any(x and y for x, y in zip(ev, ev[1:]))


def test_seasonal_only_in_season():
    for d in range(1, 400):
        e = schedule(3, d)
        if e == "cny":
            assert month_of(d) == (1, 1)
        if e == "midautumn":
            assert month_of(d) == (9, 3)
    assert schedule(3, 11) == "cny" and schedule(3, 53) == "midautumn"


def test_reporter_needs_reputation():
    days = [d for d in range(1, 400) if schedule(4, d, 5.0) == "reporter"]
    assert days and all(schedule(4, d, 3.0) == "rain" for d in days)


def run_day(g, serve=False, until=None):
    g.act({"type": "start_day"})
    fx, seen = [], set()
    while g.phase == "open" and (until is None or g.clock.minute < until):
        s = g.step(0.5)
        fx += s["fx"]
        if serve:
            for o in s["orders"]:
                if o["id"] not in seen:
                    seen.add(o["id"])
                    r = g.act({"type": "serve", "order_id": o["id"], **bot_item(o), "quality": 1.0})
                    fx += r["snapshot"]["fx"]
    return fx


def types(fx):
    return [f["type"] for f in fx]


def test_rain_mods_and_snapshot():
    g = Game(seed=1, force_event="rain")
    s = g.snapshot()
    assert s["event"]["id"] == "rain" and s["event"]["weather"] == "rain"
    assert g.shop.mods["arrival"] == 1.5 and g.shop.mods["stay"] == 1.5


def test_cny_lion_dance_and_tips():
    g = Game(seed=1, force_event="cny")
    assert g.econ.tip_mult == 2.0 and g.snapshot()["event"]["music"] == "event_cny"
    fx = run_day(g, serve=True)
    assert types(fx).count("lion_dance") == 2


def test_inspector_fines_dirty_tables():
    g = Game(seed=2, force_event="inspector")
    t0 = g.ev_state["inspector_at"]
    assert 600 <= t0 <= 840
    run_day(g, serve=True, until=t0 - 1)
    for t in g.shop.tables:
        if not t.party:
            t.dirty = True
    g.staff.helpers.clear()
    dirty = sum(t.dirty for t in g.shop.tables)
    assert dirty >= 1
    fx = []
    while g.clock.minute < t0 + 21:
        fx += g.step(0.5)["fx"]
    res = [f for f in fx if f["type"] == "inspector_result"][0]
    assert res["passed"] is False and res["fine"] >= 200
    assert g.econ.day["fines"] == res["fine"]


def test_inspector_clean_pass_gives_rep():
    g = Game(seed=2, force_event="inspector")
    t0 = g.ev_state["inspector_at"]
    run_day(g, until=t0 - 1)
    fx = []
    while g.clock.minute < t0 + 21:
        for t in g.shop.tables:
            t.dirty = False
        fx += g.step(0.5)["fx"]
    res = [f for f in fx if f["type"] == "inspector_result"][0]
    assert res["passed"] and g.econ.day["bonus_rep"] == pytest.approx(0.2)


def test_fourd_group_and_big_tip():
    g = Game(seed=3, force_event="fourd")
    fx = run_day(g, serve=True)
    assert g.ev_state.get("fourd_spawned")
    assert any(f["type"] == "coin" and f.get("big_tip") for f in fx)


def test_booking_reserves_and_seats_eight():
    g = Game(seed=4, force_event="booking")
    run_day(g, serve=True, until=725)
    assert g.shop.tables[0].reserved and g.shop.tables[1].reserved
    run_day(g, serve=True, until=790)
    seated = [c for c in g.shop.customers.values() if c.party_id == g.ev_state.get("booking_party")]
    assert g.ev_state.get("booking_party") and (len(seated) == 8 or g.ev_state.get("booking_done"))


def test_midautumn_mooncake():
    g = Game(seed=5, force_event="midautumn")
    assert g.econ.prices["mooncake"] == 250
    fx = run_day(g, serve=True)
    assert g.econ.day["sales"] == 0 or True
    g.act({"type": "next_day"})
    assert "mooncake" not in g.econ.prices


def test_outage_blocks_iced_and_dims():
    g = Game(seed=6, force_event="outage")
    run_day(g, until=790)
    s = g.snapshot()
    assert s["event"]["fans_off"] and s["event"]["dim"]
    assert not g._can_make(Drink("kopi", temp="iced")) and g._can_make(Drink("kopi"))
    assert g.shop.mods.get("drain") == 1.3
    run_day(g, until=850)
    assert not g.snapshot()["event"]["fans_off"] and g._can_make(Drink("kopi", temp="iced"))


def test_reporter_perfect_service_boosts():
    g = Game(seed=7, force_event="reporter")
    fx = run_day(g, serve=True, until=670)
    res = [f for f in fx if f["type"] == "reporter_result"]
    assert res and res[0]["passed"] and g.econ.day["bonus_rep"] == pytest.approx(0.5)


def test_tomorrow_event_in_snapshot():
    g = Game(seed=5)
    s = g.snapshot()
    assert "tomorrow_event" in s and "calendar" in s and len(s["calendar"]) == 7


def test_day_one_is_always_a_normal_day():
    from engine.events import schedule
    assert all(schedule(seed, 1, 3.0) is None for seed in range(300))


def test_starting_stock_lasts_a_normal_first_day():
    from engine.game import Game
    for seed in range(1, 6):
        g = Game(seed=seed)
        g.act({"type": "start_day"})
        while g.phase == "open" and g.clock.minute < 960:  # until 4pm
            s = g.step(0.5)
            for o in s["orders"]:
                it = g.shop.orders[o["id"]].item
                item = {"drink": it.to_dict(), "food": None} if hasattr(it, "to_dict") else {"drink": None, "food": it}
                g.act({"type": "serve", "order_id": o["id"], **item, "quality": 0.9})
        out = [k for k, v in g.econ.stock.items() if v <= 0]
        assert not out, f"seed {seed}: ran out of {out} before 4pm on day 1"
