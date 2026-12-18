import random
from engine.customers import Shop
from engine.staff import Staff, HELPER_CLEAR_MIN, HELPER_WAGE


def dirty_shop(n):
    s = Shop(random.Random(1))
    for t in s.tables[:n]:
        t.dirty = True
    return s


def run(staff, shop, minutes):
    fx, t = [], 0.0
    while t < minutes - 1e-9:
        fx += staff.update(0.25, shop)
        t += 0.25
    return fx


def test_one_helper_clears_sequentially():
    shop, st = dirty_shop(2), Staff(helpers=1)
    fx = run(st, shop, HELPER_CLEAR_MIN)
    assert [f["table"] for f in fx if f["type"] == "table_cleared"] == [0]
    assert shop.tables[1].dirty
    run(st, shop, HELPER_CLEAR_MIN)
    assert not any(t.dirty for t in shop.tables)


def test_two_helpers_never_share():
    shop, st = dirty_shop(2), Staff(helpers=2)
    st.update(0.25, shop)
    claimed = [h["table"] for h in st.snapshot()]
    assert sorted(claimed) == [0, 1]
    run(st, shop, HELPER_CLEAR_MIN)
    assert not any(t.dirty for t in shop.tables)


def test_zero_helpers():
    shop, st = dirty_shop(1), Staff(helpers=0)
    run(st, shop, 30)
    assert shop.tables[0].dirty and st.wages() == 0
    assert Staff(helpers=2).wages() == 2 * HELPER_WAGE


def test_helper_skips_table_towkay_cleared():
    shop, st = dirty_shop(1), Staff(helpers=1)
    st.update(0.25, shop)
    shop.clear(0)
    fx = run(st, shop, HELPER_CLEAR_MIN)
    assert not [f for f in fx if f["type"] == "table_cleared"]
    assert st.snapshot()[0]["state"] == "idle"
