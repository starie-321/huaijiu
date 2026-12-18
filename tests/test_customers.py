import random
from engine.customers import Shop
from engine.menu import Drink, FOODS
from engine.customers import KINDS, WALK_MIN

ALL = lambda item: True


def run(shop, minutes, can_make=ALL, start=600.0, rep=3.0, arrivals=False):
    fx, t = [], 0.0
    while t < minutes:
        fx += shop.update(0.25, start + t if arrivals else 1070.0, rep, can_make)
        t += 0.25
    return fx


def types(fx):
    return [f["type"] for f in fx]


def make_shop(seed=1):
    return Shop(random.Random(seed))


def test_party_seats_orders_and_leaves_dirty():
    s = make_shop()
    pid = s.spawn_party("office")
    run(s, WALK_MIN + 1)
    (c,) = s.customers.values()
    assert c.state == "seated" and c.table is not None
    mine = [o for o in s.orders.values() if o.customer_id == c.id]
    assert len(mine) >= 1
    for o in mine:
        assert s.serve(o.id, o.item, 1.0)[0] == "ok"
    assert c.state == "served"
    table = s.tables[c.table]
    fx = run(s, 25)
    assert c.id not in s.customers
    assert table.dirty is True and table.party == []
    assert "customer_left_happy" in types(fx) and "table_dirty" in types(fx)


def test_wrong_drink_penalised():
    s = make_shop()
    s.spawn_party("uncle")
    run(s, WALK_MIN + 1)
    (c,) = s.customers.values()
    o = next(o for o in s.orders.values() if o.customer_id == c.id)
    wrong = Drink("milo") if o.item != Drink("milo") else Drink("teh")
    before = c.patience
    res, who = s.serve(o.id, wrong, 1.0)
    assert res == "wrong" and who is c
    assert abs(c.patience - (before - 0.2)) < 1e-9
    assert o.id in s.orders


def test_serve_unknown_order():
    assert make_shop().serve(999, Drink("kopi"), 1.0) == ("no_order", None)


def test_impatient_customer_leaves_angry():
    s = make_shop()
    s.spawn_party("office")
    fx = run(s, KINDS["office"]["patience_min"] + 2 * WALK_MIN + 2.5)
    assert s.customers == {} and s.orders == {}
    assert "customer_left_angry" in types(fx)
    assert not any(t.dirty for t in s.tables)  # never served -> no cups left


def test_full_shop_queues_then_gives_up():
    s = make_shop()
    for t in s.tables:
        t.dirty = True
    for _ in range(5):
        s.spawn_party("office")
    s.update(0.0, 1070.0, 3.0, ALL)
    assert len(s.queue) == 4
    assert all(c.state == "queued" for c in s.customers.values())
    fx = run(s, KINDS["office"]["patience_min"] + WALK_MIN + 2)
    assert s.queue == []
    assert types(fx).count("customer_left_angry") == 4


def test_sold_out_only_orders_makeable():
    s = make_shop(3)
    ok = lambda i: i == "kaya_toast" or (isinstance(i, Drink) and i.base == "teh")
    for _ in range(50):
        s.spawn_party("student")
        run(s, 1.5, ok)
        for o in list(s.orders.values()):
            assert o.item == "kaya_toast" or o.item.base == "teh"
            s.serve(o.id, o.item, 1.0)
        for t in s.tables:
            t.party and None
        run(s, 40, ok)
        for t in s.tables:
            s.clear(t.id)


def test_nothing_makeable_leaves():
    s = make_shop()
    s.spawn_party("uncle")
    fx = run(s, WALK_MIN + 3, lambda i: False)
    assert "sold_out" in types(fx) and "customer_left_angry" in types(fx)


def test_clear_makes_table_usable():
    s = make_shop()
    for t in s.tables:
        t.dirty = True
    s.spawn_party("uncle")
    s.update(0.0, 1070.0, 3.0, ALL)
    assert len(s.queue) == 1
    assert s.clear(2) is True
    assert s.clear(2) is False
    s.update(0.25, 1070.0, 3.0, ALL)
    assert s.queue == [] and next(iter(s.customers.values())).table == 2


def test_arrivals_happen_and_deterministic():
    a, b = make_shop(7), make_shop(7)
    fa = run(a, 90, start=420, arrivals=True)
    fb = run(b, 90, start=420, arrivals=True)
    assert fa == fb and types(fa).count("customer_arrived") > 5
    assert [vars(c) for c in a.customers.values()] == [vars(c) for c in b.customers.values()]
