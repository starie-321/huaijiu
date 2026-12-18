import json
from engine.game import Game
from tests.helpers import bot_item


def _strip(s):
    s = dict(s)
    s.pop("fx", None)
    s.pop("paused", None)
    return s


def _midday(seed=4, event=None, minutes=420.0):
    g = Game(seed=seed, force_event=event)
    g.act({"type": "start_day"})
    served = 0
    while g.clock.minute < minutes or (minutes > 540 and not g.shop.customers):
        s = g.step(0.5)
        for o in s["orders"][:1]:
            if g.act({"type": "serve", "order_id": o["id"], **bot_item(o), "quality": 0.9})["ok"]:
                served += 1
    return g


def test_midday_save_roundtrip_is_exact_and_deterministic():
    g = _midday(minutes=560)
    assert g.shop.customers and g.phase == "open"
    d = json.loads(json.dumps(g.to_save()))
    g2 = Game.from_save(d)
    assert g2.phase == "open" and g2.paused
    assert _strip(g2.snapshot()) == _strip(g.snapshot())
    g2.act({"type": "pause", "value": False})
    for _ in range(200):
        a, b = g.step(0.5), g2.step(0.5)
    assert _strip(a) == _strip(b)


def test_midday_save_keeps_event_state():
    g = _midday(seed=2, event="reporter", minutes=630)
    g2 = Game.from_save(json.loads(json.dumps(g.to_save())))
    assert g2.events.id == "reporter" and g2.events.s == g.events.s


def test_ledger_save_resumes_at_ledger():
    g = Game(seed=1)
    g.act({"type": "start_day"})
    g.clock.minute = 1079.9
    g.step(1.0)
    g2 = Game.from_save(json.loads(json.dumps(g.to_save())))
    assert g2.phase == "ledger" and g2.ledger == g.ledger and g2.day == 1
    assert g2.snapshot()["clock_text"] == g.snapshot()["clock_text"]
    g2.act({"type": "next_day"})
    assert g2.day == 2 and g2.phase == "briefing"


def test_corrupt_day_state_falls_back_to_briefing():
    g = _midday(minutes=500)
    d = g.to_save()
    d["day_state"] = {"garbage": True}
    g2 = Game.from_save(d)
    assert g2.phase == "briefing" and g2.day == g.day
    assert g2.econ.day["served"] == 0 and not g2.shop.customers
