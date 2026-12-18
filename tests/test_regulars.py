import json
import random
from engine.regulars import RegularBook, REGULARS, BY_ID, USUAL_AFTER
from engine.menu import parse_lingo
from engine.game import Game
from tests.helpers import bot_item


def test_orders_are_valid_lingo():
    for r in REGULARS:
        parse_lingo(r["order"])
    assert len(REGULARS) == 8


def test_due_on_their_days_near_preferred_time():
    book = RegularBook()
    for day in range(1, 60):
        for minute, rid in book.due_today(day, random.Random(day)):
            r = BY_ID[rid]
            assert (day - 1) % 7 in r["days"]
            assert abs(minute - r["time"]) <= 30


def test_usual_after_three_correct():
    b = RegularBook()
    for _ in range(USUAL_AFTER - 1):
        b.record("uncle_lim", True)
    b.record("uncle_lim", False)
    assert b.order_text("uncle_lim") == "Kopi-O kosong"
    b.record("uncle_lim", True)
    assert b.order_text("uncle_lim") == "The usual"


def test_story_line_on_its_day():
    b = RegularBook()
    assert b.greeting("uncle_lim", 3, random.Random(1)).startswith("My grandson")


def regular_customer(g, rid="uncle_lim"):
    g.act({"type": "start_day"})
    g.reg_schedule = [(g.clock.minute, rid)]
    for _ in range(100):
        s = g.step(0.5)
        regs = [o for o in s["orders"] if g.shop.customers[o["customer_id"]].regular == rid]
        if regs:
            return s, regs[0]
    raise AssertionError("regular never ordered")


def test_regular_spawns_orders_and_greets():
    g = Game(seed=3)
    s, o = regular_customer(g)
    assert o["text"] == "Kopi-O kosong" and o["name"] == "Uncle Lim"


def test_usual_text_but_real_drink_required():
    g = Game(seed=3)
    for _ in range(USUAL_AFTER):
        g.regulars.record("uncle_lim", True)
    s, o = regular_customer(g)
    assert o["text"] == "The usual"
    wrong = g.act({"type": "serve", "order_id": o["id"], "drink": {"base": "teh"}, "food": None, "quality": 1})
    assert wrong["error"] == "wrong_item"
    ok = g.act({"type": "serve", "order_id": o["id"], "drink": parse_lingo("Kopi-O kosong").to_dict(), "food": None, "quality": 1})
    assert ok["ok"]
    assert g.regulars.correct["uncle_lim"] == USUAL_AFTER + 1
    assert any(f["type"] == "say" for f in ok["snapshot"]["fx"])


def test_book_survives_save():
    g = Game(seed=3)
    g.regulars.record("siti", True)
    h = Game.from_save(json.loads(json.dumps(g.to_save())))
    assert h.regulars.correct["siti"] == 1


def test_old_save_without_regulars_loads():
    g = Game(seed=3)
    d = g.to_save()
    d.pop("regulars")
    assert Game.from_save(d).regulars.correct["siti"] == 0
